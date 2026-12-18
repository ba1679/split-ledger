import { usesClaudeMetadata, verifyClaudeMetadata } from './claude-client.js';
import { randomBytes, randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { HttpError, invalid, notFound } from '../../http.js';
import { requireUser, type Auth, type AuthConfig } from '../auth/index.js';
import { connectionState, revoke, activate, lockAccount, lookupAccess } from './grants.js';
import {
  consentPath,
  hash,
  issuerPath,
  provider,
  registerClient,
  scopes,
  transaction,
  type Client,
} from './provider.js';

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

function unique(params: URLSearchParams) {
  if (new Set(params.keys()).size !== params.size) throw invalid();

  return Object.fromEntries(params);
}

function browser(req: FastifyRequest, id: string) {
  return req.headers.cookie
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('mcp_' + id + '='))
    ?.split('=')[1];
}

function callback(url: string, client: Client, state: string) {
  const parsed = new URL(url);
  if (
    parsed.origin + parsed.pathname !== client.redirectUri ||
    parsed.hash ||
    parsed.searchParams.get('state') !== state
  )
    throw invalid();

  return parsed;
}

export function registerConnections(
  app: FastifyInstance,
  pool: pg.Pool,
  auth: Auth,
  config: AuthConfig,
  client: Client | undefined,
  now = Date.now,
) {
  const origin = config.appOrigin,
    issuer = origin + issuerPath,
    resource = origin + '/mcp';
  const authorizePath = issuerPath + '/oauth2/authorize',
    tokenPath = issuerPath + '/oauth2/token';
  if (client) app.addHook('onReady', () => registerClient(pool, origin, client));
  app.register(async (app) => {
    app.addContentTypeParser(
      'application/x-www-form-urlencoded',
      { parseAs: 'string', bodyLimit: 16384 },
      (_req, body, done) => done(null, body),
    );
    app.get('/.well-known/oauth-protected-resource/mcp', async () => ({
      resource,
      authorization_servers: [issuer],
      scopes_supported: scopes,
      bearer_methods_supported: ['header'],
    }));
    app.get('/.well-known/oauth-authorization-server' + issuerPath, async () => ({
      issuer,
      authorization_endpoint: origin + authorizePath,
      token_endpoint: origin + tokenPath,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none'],
      ...(usesClaudeMetadata(client) ? { client_id_metadata_document_supported: true } : {}),
      code_challenge_methods_supported: ['S256'],
      scopes_supported: scopes,
    }));
    app.get(authorizePath, async (req, reply) => {
      const params = new URL(req.url, origin).searchParams;
      const p = unique(params);
      if (
        !client ||
        p.client_id !== client.clientId ||
        p.redirect_uri !== client.redirectUri ||
        p.response_type !== 'code' ||
        p.resource !== resource ||
        !p.state ||
        p.code_challenge_method !== 'S256' ||
        !/^[-_a-zA-Z0-9]{43}$/.test(p.code_challenge ?? '')
      )
        throw invalid();
      const requested = [...new Set((p.scope ?? '').split(' '))];
      if (
        !requested.every((s) => scopes.includes(s)) ||
        !requested.includes('ledger.read') ||
        !requested.includes('ledger.write')
      )
        throw invalid();
      if (usesClaudeMetadata(client)) await verifyClaudeMetadata();
      const query = new URLSearchParams({
        client_id: client.clientId,
        redirect_uri: client.redirectUri,
        resource,
        response_type: 'code',
        state: p.state,
        scope: requested.join(' '),
        code_challenge_method: 'S256',
        code_challenge: p.code_challenge!,
        prompt: 'consent',
      });
      const id = randomUUID(),
        nonce = randomBytes(32).toString('base64url');
      await transaction(pool, async (db) => {
        const response = await provider(db, config).handler(
          new Request(origin + authorizePath + '?' + query, {
            headers: { accept: 'application/json' },
          }),
        );
        const url = response.headers.get('location') ?? (await response.json()).url;
        const signed = new URL(url, origin);
        if (
          signed.origin !== origin ||
          signed.pathname !== consentPath ||
          !signed.searchParams.has('sig')
        )
          throw invalid();
        await db.query(
          'DELETE FROM auth.mcp_request WHERE connection_id IS NULL AND expires_at < $1',
          [new Date(now() - 86400000)],
        );
        await db.query(
          `INSERT INTO auth.mcp_request(id,browser_hash,client_id,query,scopes,expires_at) VALUES($1,$2,$3,$4,$5,$6)`,
          [
            id,
            hash(nonce),
            client.clientId,
            signed.search.slice(1),
            requested.filter((s) => s !== 'offline_access'),
            new Date(now() + 600000),
          ],
        );
      });
      reply.header(
        'Set-Cookie',
        'mcp_' +
          id +
          '=' +
          nonce +
          '; Path=/api/mcp/consent/' +
          id +
          '; Max-Age=1200; HttpOnly; SameSite=Lax' +
          (origin.startsWith('https:') ? '; Secure' : ''),
      );

      return reply.redirect(origin + consentPath + '?requestId=' + id, 302);
    });
    app.route<{ Params: { id: string } }>({
      url: '/api/mcp/consent/:id',
      method: ['GET', 'POST'],
      async handler(req, reply) {
        const user = await requireUser(auth, req, reply);
        const { id } = req.params;
        const nonce = browser(req, id);
        if (!client || !uuid.test(id) || !nonce) throw notFound();
        const data = await transaction(pool, async (db) => {
          await lockAccount(db, user.id);
          const {
            rows: [flow],
          } = await db.query(
            'SELECT * FROM auth.mcp_request WHERE id=$1 AND browser_hash=$2 AND client_id=$3 FOR UPDATE',
            [id, hash(nonce), client.clientId],
          );
          if (!flow || (flow.user_id && flow.user_id !== user.id)) throw notFound();
          if (flow.decision || flow.expires_at.getTime() <= now()) return null;
          if (req.method === 'GET') {
            if (!flow.user_id)
              await db.query('UPDATE auth.mcp_request SET user_id=$2 WHERE id=$1', [id, user.id]);

            return { account: user, service: 'claude', scopes: flow.scopes };
          }
          if (flow.user_id !== user.id) throw notFound();
          if (typeof req.body !== 'string') throw invalid();
          const form = unique(new URLSearchParams(req.body));
          if (Object.keys(form).length !== 1 || !['approve', 'deny'].includes(form.decision ?? ''))
            throw invalid();
          const accept = form.decision === 'approve';
          const response = await provider(db, config).handler(
            new Request(issuer + '/oauth2/consent', {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                accept: 'application/json',
                cookie: req.headers.cookie ?? '',
                origin,
              },
              body: JSON.stringify({ accept, oauth_query: flow.query }),
            }),
          );
          const result = await response.json();
          if (!result.url) throw invalid();
          const redirect = callback(
            result.url,
            client,
            new URLSearchParams(flow.query).get('state')!,
          );
          const code = redirect.searchParams.get('code');
          if (accept ? !code : code || redirect.searchParams.get('error') !== 'access_denied')
            throw invalid();
          await db.query(
            'UPDATE auth.mcp_request SET decision=$2,code_hash=$3,query=NULL WHERE id=$1',
            [id, form.decision, code ? hash(code) : null],
          );

          return redirect;
        });
        if (data instanceof URL) return reply.redirect(data.href, 303);
        if (data) return data;
        if (req.method === 'POST' && req.headers.accept?.includes('text/html'))
          return reply
            .code(409)
            .type('text/html; charset=utf-8')
            .send(
              '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>授權已失效</title><h1>授權已失效</h1><p>請回 Claude 重新開始。</p><a href="/">回旅帳</a></html>',
            );
        throw new HttpError(409, 'MCP_CONSENT_INACTIVE', '授權已失效');
      },
    });
    app.post(tokenPath, async (req, reply) => {
      if (typeof req.body !== 'string') throw invalid();
      const form = unique(new URLSearchParams(req.body));
      const refresh = form.grant_type === 'refresh_token';
      const credential = refresh ? form.refresh_token : form.code;
      const deny = () => reply.code(400).send({ error: 'invalid_grant' });
      if (
        !client ||
        !credential ||
        form.client_id !== client.clientId ||
        form.resource !== resource ||
        form.scope !== undefined ||
        (!refresh &&
          (form.grant_type !== 'authorization_code' || form.redirect_uri !== client.redirectUri))
      )
        return deny();
      const raw = req.body;
      const response = await transaction(pool, async (db) => {
        const {
          rows: [ref],
        } = await db.query(
          refresh
            ? `SELECT r.id,r.user_id FROM auth.mcp_request r JOIN auth.oauth_refresh_token t ON t.authorization_code_id=r.code_hash WHERE t.token=$1 AND t.revoked IS NULL`
            : 'SELECT id,user_id FROM auth.mcp_request WHERE code_hash=$1',
          [hash(credential)],
        );
        if (!ref) return null;
        await lockAccount(db, ref.user_id);
        const {
          rows: [grant],
        } = await db.query(
          'SELECT * FROM auth.mcp_request WHERE id=$1 AND client_id=$2 AND revoked_at IS NULL FOR UPDATE',
          [ref.id, client.clientId],
        );
        if (
          !grant ||
          (refresh
            ? !(grant.active_until > new Date(now()))
            : grant.connection_id || grant.expires_at <= new Date(now()))
        )
          return null;
        const result = await provider(db, config).handler(
          new Request(origin + tokenPath, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: raw,
          }),
        );
        if (!result.ok) return null;
        const tokens = await result.json();
        if (!tokens.access_token) throw invalid();
        const access = await db.query(
          'SELECT 1 FROM auth.oauth_access_token WHERE token=$1 AND authorization_code_id=$2 AND user_id=$3 AND client_id=$4 AND resources=ARRAY[$5]::text[]',
          [hash(tokens.access_token), grant.code_hash, grant.user_id, client.clientId, resource],
        );
        if (!access.rowCount) throw invalid();
        await activate(
          db,
          ref.user_id,
          ref.id,
          new Date(now()),
          refresh,
          tokens.refresh_token ? undefined : tokens.expires_in,
        );

        return tokens;
      });

      return response ?? deny();
    });
    const connections = '/api/mcp/connections';
    app.get(connections, async (req, reply) => {
      const user = await requireUser(auth, req, reply);
      const { rows } = await pool.query(
        'SELECT connection_id AS id,scopes FROM auth.mcp_request WHERE user_id=$1 AND revoked_at IS NULL AND active_until>$2',
        [user.id, new Date(now())],
      );

      return { connections: rows.map((row) => ({ ...row, service: 'claude' })) };
    });
    app.delete<{ Params: { id: string } }>(connections + '/:id', async (req, reply) => {
      const user = await requireUser(auth, req, reply);
      const { id } = req.params;
      if (!uuid.test(id)) throw invalid();
      const state = await transaction(pool, (db) => revoke(db, user.id, id, new Date(now())));
      if (!state) throw notFound();

      return { id, state };
    });
    app.get<{ Params: { id: string } }>(connections + '/:id', async (req, reply) => {
      const user = await requireUser(auth, req, reply);
      if (!uuid.test(req.params.id)) throw invalid();
      const {
        rows: [row],
      } = await pool.query(
        'SELECT revoked_at,active_until FROM auth.mcp_request WHERE user_id=$1 AND connection_id=$2',
        [user.id, req.params.id],
      );
      if (!row) throw notFound();

      return {
        id: req.params.id,
        state: connectionState(row, new Date(now())),
      };
    });
  });

  return lookupAccess(pool, now, client?.clientId ?? '');
}

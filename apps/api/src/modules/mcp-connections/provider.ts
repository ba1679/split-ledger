import { createHash, randomUUID } from 'node:crypto';
import { oauthProvider } from '@better-auth/oauth-provider';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import type pg from 'pg';
import * as account from '../../db/auth-schema.js';
import * as oauth from '../../db/oauth-schema.js';
import type { AuthConfig } from '../auth/index.js';

export const scopes = ['ledger.read', 'ledger.write', 'offline_access'];

export const hash = (value: string) => createHash('sha256').update(value).digest('base64url');

export type Client = { clientId: string; redirectUri: string };

export const issuerPath = '/api/auth';

export const consentPath = '/connections/consent';

export const lifetime = 30 * 86400;

export async function registerClient(pool: pg.Pool, origin: string, client: Client) {
  const url = new URL(client.redirectUri);
  if (
    url.protocol !== 'https:' ||
    url.hash ||
    url.username ||
    url.password ||
    url.search ||
    url.href !== client.redirectUri
  )
    throw new Error('Invalid registered Claude callback');
  await pool.query(
    `INSERT INTO auth.oauth_client(id,client_id,name,redirect_uris,scopes,token_endpoint_auth_method,grant_types,response_types,require_pkce,application_type,disabled,created_at,updated_at)
 VALUES ($1,$2,'Claude',$3,$4,'none',ARRAY['authorization_code','refresh_token'],ARRAY['code'],true,'web',false,now(),now())
 ON CONFLICT(client_id) DO UPDATE SET redirect_uris=excluded.redirect_uris WHERE oauth_client.redirect_uris IS DISTINCT FROM excluded.redirect_uris`,
    [randomUUID(), client.clientId, [client.redirectUri], scopes],
  );
  const resource = origin + '/mcp';
  await pool.query(
    `INSERT INTO auth.oauth_resource(id,identifier,name,allowed_scopes,disabled,created_at,updated_at)
 VALUES($1,$2,'Split Ledger',$3,false,now(),now()) ON CONFLICT(identifier) DO NOTHING`,
    [randomUUID(), resource, scopes],
  );
  await pool.query(
    `INSERT INTO auth.oauth_client_resource(id,client_id,resource_id,created_at) VALUES($1,$2,$3,now()) ON CONFLICT DO NOTHING`,
    [randomUUID(), client.clientId, resource],
  );
}

// Only the constrained MCP routes invoke this handler. The public Better Auth
// wildcard must not expose provider admin, direct consent or token endpoints.
export function provider(db: pg.PoolClient, config: AuthConfig) {
  return betterAuth({
    baseURL: config.appOrigin,
    basePath: issuerPath,
    secret: config.secret,
    logger: { disabled: true },
    database: drizzleAdapter(drizzle(db), {
      provider: 'pg',
      schema: { ...account, ...oauth },
      schemaName: 'auth',
    }),
    advanced: {
      useSecureCookies: false,
      cookies: { session_token: { name: 'travelledger_session' } },
    },
    plugins: [
      oauthProvider({
        loginPage: consentPath,
        consentPage: consentPath,
        disableJwtPlugin: true,
        enforcePerClientResources: true,
        scopes,
        grantTypes: ['authorization_code', 'refresh_token'],
        refreshTokenExpiresIn: lifetime,
        storeTokens: { hash },
      }),
    ],
  });
}

export async function transaction<T>(pool: pg.Pool, fn: (db: pg.PoolClient) => Promise<T>) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const result = await fn(db);
    await db.query('COMMIT');

    return result;
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  } finally {
    db.release();
  }
}

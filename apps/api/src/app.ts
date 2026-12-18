import { registerConnections } from './modules/mcp-connections/index.js';
import type { Client } from './modules/mcp-connections/provider.js';
import { registerMcp } from './modules/mcp/index.js';
import type { GrantLookup } from './modules/mcp/dependencies.js';
import Fastify from 'fastify';
import statics from '@fastify/static';
import multipart from '@fastify/multipart';
import type { TripManagementHooks } from './modules/trips/management/dependencies.js';
import { MAX_IMAGE_BYTES } from './modules/trips/management/image-processor.js';
import pg from 'pg';
import { createDatabase, migrate } from './db/index.js';
import { listCurrencies, registerCurrencyRoutes } from './modules/currencies/index.js';
import { createAuth, registerAuthRoutes } from './modules/auth/index.js';
import { registerTripRoutes } from './modules/trips/index.js';
import { registerCategoryRoutes } from './modules/categories/index.js';
import { registerExpenseRoutes } from './modules/expenses/index.js';
import { registerSettlementReadRoutes } from './modules/settlement/read.js';
import { registerSettlementCreateRoute } from './modules/settlement/create.js';
import { registerSettlementRecordRoute } from './modules/settlement/record.js';
import { registerRepaymentCreateRoute } from './modules/repayments/create.js';
import { registerRepaymentReadRoutes } from './modules/repayments/read.js';
import { registerClaimRoutes } from './modules/sharing/claims.js';
import { registerShareRoutes } from './modules/sharing/shares.js';
import { registerInvitationRoutes } from './modules/sharing/invitations.js';
import { registerMemberRoutes } from './modules/members/index.js';
import { checkOrigin, HttpError, invalid, postgresError } from './http.js';
import type { SplittingHooks } from './modules/splitting/dependencies.js';

export interface AppOptions {
  mcpTestClient?: Client;
  mcpNow?: () => number;
  lookupMcpGrant?: GrantLookup;
  tripManagementHooks?: TripManagementHooks;
  splittingHooks?: SplittingHooks;
  staticRoot?: string;
  pool?: pg.Pool;
  appOrigin?: string;
  authSecret?: string;
  google?: { clientId: string; clientSecret: string };
}

export function buildApp(options: AppOptions = {}) {
  const pool =
    options.pool ??
    new pg.Pool({
      connectionString:
        process.env.DATABASE_URL ?? 'postgres://ledger:ledger_local@127.0.0.1:54329/ledger',
    });
  const db = createDatabase(pool);
  const appOrigin = options.appOrigin ?? process.env.APP_ORIGIN ?? 'http://127.0.0.1:5173';
  const publicUrl = new URL(appOrigin);

  if (!['http:', 'https:'].includes(publicUrl.protocol) || publicUrl.origin !== appOrigin)
    throw new Error('APP_ORIGIN must be an HTTP(S) origin without a path');

  const secret = options.authSecret ?? process.env.BETTER_AUTH_SECRET ?? '';

  if (secret.length < 32) throw new Error('BETTER_AUTH_SECRET must contain at least 32 characters');

  const clientId = options.google?.clientId ?? process.env.GOOGLE_CLIENT_ID ?? '';
  const clientSecret = options.google?.clientSecret ?? process.env.GOOGLE_CLIENT_SECRET ?? '';

  if (Boolean(clientId) !== Boolean(clientSecret))
    throw new Error('Configure both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET');

  const authConfig = {
    appOrigin,
    secret,
    ...(clientId && clientSecret ? { google: { clientId, clientSecret } } : {}),
  };
  const auth = createAuth(db, authConfig);
  const app = Fastify({
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
    logger: {
      redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
      serializers: {
        req: (request) => ({
          method: request.method,
          url: request.url?.split('?')[0]?.replace(/^(\/api\/mcp\/consent\/).*/, '$1[redacted]'),
          remoteAddress: request.ip,
        }),
      },
    },
  });

  app.setErrorHandler((error, request, reply) => {
    if (
      error instanceof HttpError &&
      request.url.startsWith('/api/mcp/consent/') &&
      request.headers['sec-fetch-mode'] === 'navigate'
    ) {
      return reply
        .code(error.statusCode)
        .type('text/html; charset=utf-8')
        .send(
          '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>授權未完成</title><h1>授權未完成</h1><p>請確認登入帳號並回 Claude 重新開始。</p><a href="/">回旅帳</a></html>',
        );
    }
    if (error instanceof HttpError)
      return reply.code(error.statusCode).send({
        code: error.code,
        message: error.message,
        ...(error.field ? { field: error.field } : {}),
      });

    const failure = error as { validation?: unknown; statusCode?: number; code?: string };
    const code = postgresError(error)?.code ?? failure.code;

    if (
      failure.validation ||
      failure.statusCode === 400 ||
      failure.statusCode === 415 ||
      code === '23514' ||
      code === '22007' ||
      code === '22008'
    ) {
      return reply.code(400).send({ code: 'VALIDATION_ERROR', message: '輸入資料格式不正確。' });
    }

    app.log.error({ requestId: request.id }, 'Unexpected request failure');

    return reply
      .code(500)
      .send({ code: 'INTERNAL_ERROR', message: '暫時無法完成操作，請稍後再試。' });
  });
  app.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0]!;

    if (path.startsWith('/api/mcp/consent/') || path.startsWith('/api/auth/oauth2/'))
      reply.header('Referrer-Policy', 'no-referrer');
    if (path.startsWith('/api/') && path !== '/api/currencies')
      reply.header('Cache-Control', 'private, no-store');

    if (
      !path.startsWith('/api/') ||
      path.startsWith('/api/auth/') ||
      !['POST', 'PATCH', 'DELETE'].includes(request.method)
    )
      return;
    // This runs before parsing/schema validation, including malformed JSON requests.
    checkOrigin(request, appOrigin);
    if (path.startsWith('/api/mcp/consent/') && request.method === 'POST') {
      if (request.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded')
        throw invalid();

      return;
    }
    const thumbnailUpload =
      request.method === 'POST' &&
      /^\/api\/trips\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\/thumbnail$/i.test(path) &&
      request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() ===
        'multipart/form-data';
    if (
      !thumbnailUpload &&
      ['POST', 'PATCH'].includes(request.method) &&
      request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json'
    )
      throw invalid('請以 JSON 格式送出資料。');
    if (
      request.method === 'DELETE' &&
      (request.headers['transfer-encoding'] !== undefined ||
        Number(request.headers['content-length'] ?? 0) !== 0)
    )
      throw invalid('刪除請求不得包含本文。');
  });
  app.register(multipart, {
    throwFileSizeLimit: true,
    limits: {
      files: 1,
      fields: 0,
      parts: 1,
      fileSize: MAX_IMAGE_BYTES,
      headerPairs: 100,
      fieldNameSize: 100,
    },
  });
  app.addHook('onReady', async () => {
    await migrate(pool);
    await listCurrencies(db);
  });
  if (!options.pool)
    app.addHook('onClose', async () => {
      await pool.end();
    });

  if (options.staticRoot) {
    app.register(statics, { root: options.staticRoot });
    app.setNotFoundHandler((request, reply) => {
      let path: string;

      try {
        path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      } catch {
        return reply.code(404).send({ message: 'Not Found' });
      }
      const consent = path === '/connections/consent';
      const page =
        consent ||
        path === '/settings/connections' ||
        /^(?:\/|\/(?:categories|invite)\/?|\/trips(?:\/[^/.]+(?:\/(?:expenses\/[^/.]+|members|sharing|settlement|settlements\/new|repayments\/new))?)?\/?)$/.test(
          path,
        );

      if (
        ['GET', 'HEAD'].includes(request.method) &&
        page &&
        request.headers.accept?.includes('text/html')
      ) {
        if (consent) reply.header('Referrer-Policy', 'no-referrer');

        return reply
          .header('Cache-Control', consent ? 'no-store' : 'no-cache')
          .sendFile('index.html', consent ? { cacheControl: false } : {});
      }

      return reply.code(404).send({ message: 'Not Found' });
    });
  }

  app.get('/healthz', async (_request, reply) => reply.code(204).send());

  registerCurrencyRoutes(app, db);
  const client =
    options.mcpTestClient ??
    (process.env.CLAUDE_CLIENT_ID && process.env.CLAUDE_REDIRECT_URI
      ? { clientId: process.env.CLAUDE_CLIENT_ID, redirectUri: process.env.CLAUDE_REDIRECT_URI }
      : undefined);
  const lookup = registerConnections(app, pool, auth, authConfig, client, options.mcpNow);
  registerMcp({
    secret,
    app,
    db,
    origin: appOrigin,
    lookup: async (token) => (await options.lookupMcpGrant?.(token)) ?? lookup(token),
  });
  registerAuthRoutes(app, auth, authConfig);
  registerTripRoutes(app, db, auth, authConfig, options.tripManagementHooks);
  registerMemberRoutes(app, db, auth);
  registerInvitationRoutes(app, db, auth);
  registerShareRoutes(app, db, auth);
  registerClaimRoutes(app, db, auth);
  registerSettlementReadRoutes({ app, db, auth, config: authConfig });
  registerSettlementRecordRoute({ app, db, auth, config: authConfig });
  registerSettlementCreateRoute({
    app,
    db,
    auth,
    config: authConfig,
    hooks: options.splittingHooks,
  });
  registerRepaymentReadRoutes({ app, db, auth, config: authConfig });
  registerRepaymentCreateRoute({
    app,
    db,
    auth,
    config: authConfig,
    hooks: options.splittingHooks,
  });
  registerCategoryRoutes(app, db, auth);
  registerExpenseRoutes(app, db, auth, authConfig);

  return app;
}

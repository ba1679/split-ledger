import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { tools } from './tools.js';
import type { GrantLookup, McpDependencies } from './dependencies.js';

type Context = Pick<McpDependencies, 'app' | 'db'> & {
  origin: string;
  secret: string;
  lookup: GrantLookup;
};

export function registerMcp(ctx: Context) {
  const { app, origin, lookup } = ctx;
  app.all('/mcp', async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    if (req.headers.origin && req.headers.origin !== origin) return reply.code(403).send();
    const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const grant = token ? await lookup(token) : undefined;
    if (
      !grant ||
      grant.revokedAt ||
      !(grant.expiresAt.getTime() > Date.now()) ||
      grant.audience !== origin + '/mcp'
    ) {
      return reply
        .header(
          'WWW-Authenticate',
          'Bearer resource_metadata="' + origin + '/.well-known/oauth-protected-resource/mcp"',
        )
        .code(401)
        .send();
    }
    const body = req.body as { method?: string; params?: { name?: string } } | undefined;
    const write = ['prepare_expense', 'submit_expense'].includes(body?.params?.name ?? '');
    if (
      body?.method === 'tools/call' &&
      !grant.scopes.includes(write ? 'ledger.write' : 'ledger.read')
    )
      return reply.code(403).send();
    const handler = toNodeHandler(
      createMcpHandler(() => tools(ctx, { ...grant, scopes: new Set(grant.scopes) })),
    );
    reply.raw.setHeader('Cache-Control', 'no-store');
    reply.hijack();
    await handler(req.raw, reply.raw, req.body);
  });
}

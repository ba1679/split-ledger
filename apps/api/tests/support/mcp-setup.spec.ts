import { test, expect } from '@playwright/test';
import { withMcpClient } from './mcp.js';
import { createMcpFastifyApp } from '@modelcontextprotocol/fastify';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { oauthProviderAuthServerMetadata } from '@better-auth/oauth-provider';
import { betterAuth } from 'better-auth';
import { oauthTestOptions } from './oauth-environment.js';

test('SDK negotiates Streamable HTTP with an empty Fastify host', async () => {
  const app = createMcpFastifyApp();
  const handler = toNodeHandler(
    createMcpHandler(
      () => new McpServer({ name: 'setup', version: '1' }, { capabilities: { tools: {} } }),
    ),
  );
  app.all('/mcp', async (request, reply) => {
    reply.hijack();
    await handler(request.raw, reply.raw, request.body);
  });
  try {
    const origin = await app.listen({ host: '127.0.0.1', port: 0 });
    await withMcpClient(origin, undefined, async (client, transport) => {
      expect(transport.protocolVersion).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      test
        .info()
        .annotations.push({ type: 'MCP protocol', description: transport.protocolVersion });
      expect(client.getServerVersion()?.name).toBe('setup');
      expect((await client.listTools()).tools).toEqual([]);
    });
  } finally {
    await app.close();
  }
});

test('provider publishes metadata and parses a form-encoded token request', async () => {
  const options = oauthTestOptions();
  const auth = betterAuth(options);
  const metadata = await oauthProviderAuthServerMetadata(auth)(
    new Request(new URL('/.well-known/oauth-authorization-server', options.baseURL)),
  );
  expect(metadata.status).toBe(200);
  const { token_endpoint: endpoint } = await metadata.json();
  expect(new URL(endpoint).origin).toBe(options.baseURL);
  const response = await auth.handler(
    new Request(endpoint, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'unsupported_setup_grant' }),
    }),
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: 'unsupported_grant_type' });
});

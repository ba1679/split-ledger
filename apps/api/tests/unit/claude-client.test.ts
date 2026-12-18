import { expect, it, vi } from 'vitest';
import {
  usesClaudeMetadata,
  verifyClaudeMetadata,
} from '../../src/modules/mcp-connections/claude-client.js';

const clientId = 'https://claude.ai/oauth/mcp-oauth-client-metadata';
const redirectUri = 'https://claude.ai/api/mcp/auth_callback';
const metadata = {
  client_id: clientId,
  redirect_uris: [redirectUri],
  token_endpoint_auth_method: 'none',
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
};

it('limits discovery to the registered Claude public client and verifies the fixed document', async () => {
  expect(usesClaudeMetadata({ clientId, redirectUri })).toBe(true);
  expect(usesClaudeMetadata({ clientId, redirectUri: redirectUri + '/' })).toBe(false);
  expect(usesClaudeMetadata({ clientId: clientId + 'x', redirectUri })).toBe(false);
  expect(usesClaudeMetadata()).toBe(false);
  const load = vi.fn(async () => Response.json(metadata));
  await verifyClaudeMetadata(load);
  expect(load).toHaveBeenCalledWith(
    clientId,
    expect.objectContaining({ redirect: 'error', credentials: 'omit' }),
  );
});
it.each([
  { client_id: clientId + 'x' },
  { redirect_uris: [redirectUri + '/'] },
  { token_endpoint_auth_method: 'client_secret_post' },
  { grant_types: ['authorization_code'] },
  { response_types: ['token'] },
])('rejects incompatible metadata %j', async (change) => {
  await expect(
    verifyClaudeMetadata(async () => Response.json({ ...metadata, ...change })),
  ).rejects.toMatchObject({ statusCode: 503 });
});
it('fails closed on metadata transport errors', async () => {
  await expect(
    verifyClaudeMetadata(async () => {
      throw new Error('timeout');
    }),
  ).rejects.toMatchObject({ statusCode: 503 });
});

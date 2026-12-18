import { z } from 'zod';
import { HttpError } from '../../http.js';
import type { Client } from './provider.js';

const metadataUrl = 'https://claude.ai/oauth/mcp-oauth-client-metadata';
const callback = 'https://claude.ai/api/mcp/auth_callback';

const document = z.object({
  client_id: z.literal(metadataUrl),
  redirect_uris: z.array(z.string()).refine((uris) => uris.includes(callback)),
  token_endpoint_auth_method: z.literal('none'),
  grant_types: z
    .array(z.string())
    .refine((grants) => grants.includes('authorization_code') && grants.includes('refresh_token')),
  response_types: z.array(z.string()).refine((types) => types.includes('code')),
});

export function usesClaudeMetadata(client?: Client) {
  return client?.clientId === metadataUrl && client.redirectUri === callback;
}

// Only the pinned Claude web client is eligible. Never fetch a URL from the request.
export async function verifyClaudeMetadata(load = fetch) {
  try {
    const response = await load(metadataUrl, {
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
      credentials: 'omit',
    });
    if (response.ok && document.safeParse(await response.json()).success) return;
  } catch {
    // Fail closed without exposing the upstream response.
  }
  throw new HttpError(503, 'CLIENT_METADATA_UNAVAILABLE', '暫時無法確認 Claude 連線資訊。');
}

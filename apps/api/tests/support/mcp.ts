import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { LedgerWorld } from './world.js';
import { seedIdentity } from './seed.js';

export async function withMcpClient<T>(
  origin: string,
  bearer: string | undefined,
  action: (client: Client, transport: StreamableHTTPClientTransport) => Promise<T>,
  observeCall?: (response: Response) => void,
) {
  const client = new Client({ name: 'ledger-test', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL('/mcp', origin), {
    ...(observeCall
      ? {
          fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
            const result = await fetch(input, init);
            if (typeof init?.body === 'string' && JSON.parse(init.body).method === 'tools/call')
              observeCall(result.clone());

            return result;
          },
        }
      : {}),
    requestInit: { headers: bearer ? { Authorization: `Bearer ${bearer}` } : {} },
  });
  try {
    await client.connect(transport);

    return await action(client, transport);
  } finally {
    await client.close();
  }
}

export async function connectionAccounts(world: LedgerWorld) {
  const alice = await seedIdentity(world, 'Alice');
  const bob = await seedIdentity(world, 'Bob');

  return { alice, bob };
}

export const testCallback = 'https://127.0.0.1/claude/callback';

export function callbackParameters(location: string) {
  const url = new URL(location);
  if (url.origin + url.pathname !== testCallback || url.hash || url.username || url.password)
    throw new Error('Unexpected OAuth redirect');

  return url.searchParams;
}

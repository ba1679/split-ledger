import { expect } from '@playwright/test';
import { withMcpClient } from './mcp.js';
import type { LedgerWorld } from './world.js';

export interface ToolResult {
  status: 'success' | 'pending' | 'rejected';
  code?: string;
  data?: Record<string, unknown>;
}

export async function callTool(
  world: LedgerWorld,
  label: string,
  name: string,
  args: Record<string, unknown>,
) {
  expect(world.users.get(label)?.id).toBe(world.get('mcp:actor'));
  const result = await withMcpClient(world.origin, world.get<string>('mcp:token'), async (client) =>
    client.callTool({ name, arguments: args }),
  );
  const payload =
    result.structuredContent ??
    JSON.parse(result.content.find((part) => part.type === 'text')?.text ?? 'null');
  expect(payload).toHaveProperty('status');
  world.set('mcp:result', payload);

  return payload as ToolResult;
}

export function success(world: LedgerWorld) {
  const result = world.get<ToolResult>('mcp:result');
  expect(result.status).toBe('success');
  expect(result.data).toBeDefined();

  return result.data!;
}

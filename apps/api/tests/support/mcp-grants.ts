import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { LedgerWorld } from './world.js';
import type { LedgerScope } from '../../src/modules/mcp/dependencies.js';

function digest(token: string) {
  return createHash('sha256').update(token).digest();
}

// Substitute only the issuer's opaque token lookup. The API must still check
// audience, expiry, revocation, scope and current trip access for every call.
export async function lookupTestGrant(world: LedgerWorld, token: string) {
  if (!world.state.has('mcp:actor')) return undefined;
  const { rows } = await world.db.query(
    `SELECT actor_id AS "actorId", id AS "connectionId", scopes, audience,
            expires_at AS "expiresAt", revoked_at AS "revokedAt"
     FROM test_mcp_grants WHERE token_digest=$1 AND actor_id=$2`,
    [digest(token), world.get('mcp:actor')],
  );

  return rows[0];
}

export async function seedGrant(world: LedgerWorld, label: string, scopes: LedgerScope[]) {
  const actor = world.users.get(label)!;
  const token = randomBytes(32).toString('base64url');
  const connectionId = randomUUID();
  const audience = world.get<string>('webOrigin') + '/mcp';
  await world.db.query(`CREATE TABLE IF NOT EXISTS test_mcp_grants (
    id uuid PRIMARY KEY, actor_id text REFERENCES auth."user"(id) ON DELETE CASCADE,
    token_digest bytea UNIQUE NOT NULL, scopes text[] NOT NULL, audience text NOT NULL,
    expires_at timestamptz NOT NULL, revoked_at timestamptz)`);
  await world.db.query(
    `INSERT INTO test_mcp_grants(id,actor_id,token_digest,scopes,audience,expires_at)
     VALUES ($1,$2,$3,$4,$5,now()+interval '1 hour')`,
    [connectionId, actor.id, digest(token), scopes, audience],
  );
  world.set('mcp:actor', actor.id);
  world.set('mcp:token', token);
  world.set('mcp:connection', connectionId);
  const grant = await lookupTestGrant(world, token);
  expect(grant).toMatchObject({
    actorId: actor.id,
    connectionId,
    scopes,
    audience,
    revokedAt: null,
  });
  expect(grant.expiresAt.getTime()).toBeGreaterThan(Date.now());
}

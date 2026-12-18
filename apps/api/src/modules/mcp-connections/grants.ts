import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { GrantLookup } from '../mcp/dependencies.js';
import { hash, lifetime } from './provider.js';

export function lookupAccess(pool: pg.Pool, now: () => number, clientId: string): GrantLookup {
  return async (token) => {
    const { rows } = await pool.query(
      `SELECT r.user_id AS "actorId",r.connection_id AS "connectionId", a.scopes,
 a.resources[1] AS audience,a.expires_at AS "expiresAt",r.revoked_at AS "revokedAt"
 FROM auth.oauth_access_token a JOIN auth.mcp_request r ON r.code_hash=a.authorization_code_id AND r.user_id=a.user_id AND r.client_id=a.client_id
 JOIN auth.oauth_client c ON c.client_id=a.client_id
 WHERE a.token=$1 AND a.client_id=$2 AND a.revoked IS NULL AND c.disabled IS NOT TRUE AND r.connection_id IS NOT NULL
 AND r.active_until>$3 AND a.expires_at>$3 AND cardinality(a.resources)=1`,
      [hash(token), clientId, new Date(now())],
    );

    return rows[0];
  };
}

export async function lockAccount(db: pg.PoolClient, userId: string) {
  await db.query('SELECT id FROM auth."user" WHERE id=$1 FOR UPDATE', [userId]);
}

export async function activate(
  db: pg.PoolClient,
  userId: string,
  id: string,
  now: Date,
  refresh: boolean,
  seconds = lifetime,
) {
  if (!refresh) {
    await endPrevious(db, userId, now, id);
  }
  await db.query(
    'UPDATE auth.mcp_request SET connection_id=coalesce(connection_id,$2),active_until=$3 WHERE id=$1',
    [id, randomUUID(), new Date(now.getTime() + seconds * 1000)],
  );
}

// Serialize code exchange, refresh and revocation on the same account.
// A stale DELETE must never target a replacement connection.
export async function revoke(db: pg.PoolClient, userId: string, id: string, now: Date) {
  await lockAccount(db, userId);
  const {
    rows: [grant],
  } = await db.query(
    'SELECT revoked_at,active_until FROM auth.mcp_request WHERE user_id=$1 AND connection_id=$2 FOR UPDATE',
    [userId, id],
  );
  if (!grant) return undefined;
  const state = connectionState(grant, now);
  if (state !== 'active') return state;
  await endPrevious(db, userId, now);

  return 'revoked';
}

// An already expired connection remains expired even after a later authorization.
export function connectionState(row: { revoked_at: Date | null; active_until: Date }, now: Date) {
  if (row.revoked_at && row.revoked_at < row.active_until) return 'revoked';

  return row.active_until > now ? 'active' : 'expired';
}

// Under the account lock there is at most one live generation. Invalidate its
// issuer tokens and every outstanding approved code except the one activating.
async function endPrevious(db: pg.PoolClient, userId: string, now: Date, except?: string) {
  const { rows } = await db.query(
    `UPDATE auth.mcp_request SET revoked_at=$2
 WHERE user_id=$1 AND id IS DISTINCT FROM $3::uuid AND decision='approve' AND revoked_at IS NULL
 RETURNING code_hash`,
    [userId, now, except ?? null],
  );
  if (!rows.length) return;
  const codes = rows.map((row) => row.code_hash);
  await db.query(
    'UPDATE auth.oauth_access_token SET revoked=$2 WHERE authorization_code_id=ANY($1::text[]) AND revoked IS NULL',
    [codes, now],
  );
  await db.query(
    'UPDATE auth.oauth_refresh_token SET revoked=$2 WHERE authorization_code_id=ANY($1::text[]) AND revoked IS NULL',
    [codes, now],
  );
  await db.query('DELETE FROM auth.verification WHERE identifier=ANY($1::text[])', [codes]);
}

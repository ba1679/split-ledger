import { eq } from 'drizzle-orm';
import type { Database } from '../../db/index.js';
import { tripMembers, user } from '../../db/schema.js';

export function emailHint(email: string) {
  const at = email.lastIndexOf('@');
  const local = [...email.slice(0, at)];
  const visible =
    local.length > 4 ? `${local.slice(0, 2).join('')}…${local.at(-1)}` : `${local[0]}…`;

  return `${visible}@${email.slice(at + 1)}`;
}

export async function memberDisplayNames(
  db: Pick<Database, 'select'>,
  rows: readonly (typeof tripMembers.$inferSelect)[],
) {
  const groups = new Map<string, (typeof tripMembers.$inferSelect)[]>();
  for (const row of rows) {
    const group = groups.get(row.nameKey);
    if (group) group.push(row);
    else groups.set(row.nameKey, [row]);
  }

  const labels = new Map<string, string>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const owner = group.find((row) => row.role === 'owner');
    const [ownerAccount] = owner
      ? await db.select({ email: user.email }).from(user).where(eq(user.id, owner.ownerId))
      : [];
    const hints = group.map((row) =>
      row.role === 'owner' && ownerAccount ? emailHint(ownerAccount.email) : row.googleEmailHint,
    );
    group.forEach((row, index) => {
      const hint = hints[index];
      const repeated = !hint || hints.indexOf(hint) !== hints.lastIndexOf(hint);
      const suffix = repeated ? [hint, row.id.slice(0, 8)].filter(Boolean).join(' · ') : hint;
      labels.set(row.id, `${row.name} (${suffix})`);
    });
  }

  return labels;
}

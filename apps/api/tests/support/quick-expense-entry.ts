import { seedIdentity, seedTrip } from './seed.js';
import { seedShare } from './sharing/share-fixture.js';
import type { LedgerWorld } from './world.js';

export async function seedQuickExpenseTrip(
  world: LedgerWorld,
  { owner = '甲', collaborator = '乙', shareState = 'active' as 'active' | 'ended' } = {},
) {
  const trip = await seedTrip(world, '日本旅行', owner);
  const identity = await seedIdentity(world, collaborator);
  const share = await seedShare(world, trip, identity, shareState);

  return { trip, owner, collaborator, shareId: share.shareId };
}

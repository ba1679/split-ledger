import { randomUUID } from 'node:crypto';
import { body, status } from '../../support/backend.js';
import { expect, Given, Then, When } from '../../support/fixtures.js';
import { callApi, requireProductTable, seedIdentity, type SeedTrip } from '../../support/seed.js';
import {
  seedSharedLedgerRecords,
  type SharedLedgerRecords,
} from '../../support/sharing/accounting-fixture.js';
import {
  seedApprovedClaim,
  seedShare,
  seedUnlinkedClaim,
} from '../../support/sharing/share-fixture.js';
import {
  independentSplittingOracle,
  snapshotSplittingSources,
} from '../../support/splitting/expense-fixture.js';
import type { LedgerWorld } from '../../support/world.js';

async function seedCompanion(world: LedgerWorld, trip: SeedTrip, name: string, isActive: boolean) {
  const id = randomUUID();
  await world.db.query(
    `INSERT INTO trip_members (id, owner_id, trip_id, role, name, is_active)
     VALUES ($1,$2,$3,'companion',$4,$5)`,
    [id, trip.owner_id, trip.id, name, isActive],
  );

  return id;
}

Given('乙已加入日本旅行但未連結同行者，原同行者小美有歷史帳務', async ({ world }) => {
  const ledger = await seedSharedLedgerRecords(world, '日本旅行', '4', '#6d8fac', '600', [
    { item: '日本旅行景點門票', currencyCode: 'JPY', amount: '400' },
    { item: '日本旅行導覽', currencyCode: 'USD', amount: '40' },
  ]);
  const invitee = await seedIdentity(world, '乙');
  const { source, trip, ownerMemberId, companionId } = ledger;
  expect(source.members).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: ownerMemberId, role: 'owner', is_active: true }),
      expect.objectContaining({
        id: companionId,
        role: 'companion',
        name: '小美',
        is_active: true,
      }),
    ]),
  );
  expect(
    source.expenses
      .map(({ currency_code, amount_minor }) => `${currency_code} ${amount_minor}`)
      .sort(),
  ).toEqual(['JPY 400', 'JPY 600', 'TWD 20000', 'USD 4000']);
  for (const expense of source.expenses) {
    expect(expense.payer_member_id).toBe(ownerMemberId);
    expect(
      source.shares
        .filter(({ expense_id }) => expense_id === expense.id)
        .map(({ member_id }) => member_id)
        .sort(),
    ).toEqual([ownerMemberId, companionId].sort());
  }
  expect(source.repayments).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: ledger.repaymentId,
        currency_code: 'JPY',
        amount_minor: '100',
      }),
      expect.objectContaining({
        id: ledger.settlementRepaymentId,
        currency_code: 'TWD',
        amount_minor: '10000',
      }),
    ]),
  );
  expect(source.settlements).toEqual([
    expect.objectContaining({ id: ledger.settlementId, currency_code: 'TWD' }),
  ]);

  const { shareId } = await seedShare(world, trip, invitee);
  const { rows } = await world.db.query(
    `SELECT s.account_id, s.linked_member_id, s.ended_at, t.deleted_at
     FROM trip_shares s JOIN trips t ON t.id=s.trip_id WHERE s.id=$1 AND t.id=$2`,
    [shareId, trip.id],
  );
  expect(rows).toEqual([
    {
      account_id: invitee.id,
      linked_member_id: null,
      ended_at: null,
      deleted_at: null,
    },
  ]);
  world.set('claims:ledger', ledger);
  world.set('claims:乙-share', shareId);
});

async function arrangePendingClaim({ world }: { world: LedgerWorld }) {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  const shareId = world.get<string>('claims:乙-share');
  const id = await seedUnlinkedClaim(world, trip, shareId, companionId, 'pending');
  world.set('claims:pending-id', id);
}

Given('乙的原同行者認領尚待審核', arrangePendingClaim);
Given('選定乙對原小美 ID 的待審核申請', arrangePendingClaim);

When('乙查閱未連結時的日本旅行個人總額', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  await callApi(world, 'GET', `/api/trips/${trip.id}/totals?scope=personal`, undefined, '乙');
});

Then('未連結的個人總額回傳空陣列', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  status(world, 200);
  expect(await body(world)).toEqual({ totals: [] });

  const { rows } = await world.db.query(
    `SELECT s.linked_member_id, s.ended_at, c.state, c.decided_at
     FROM trip_shares s JOIN trip_member_claims c ON s.id=c.share_id
     WHERE s.trip_id=$1 AND s.id=$2 AND c.id=$3`,
    [trip.id, world.get('claims:乙-share'), world.get('claims:pending-id')],
  );
  expect(rows).toEqual([
    {
      linked_member_id: null,
      ended_at: null,
      state: 'pending',
      decided_at: null,
    },
  ]);
});

When('乙查閱未連結時的日本旅行分類分析', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  await callApi(world, 'GET', `/api/trips/${trip.id}/expense-analysis`, undefined, '乙');
});

Then('未連結時個人分析為零且仍有團體花費', async ({ world }) => {
  const { trip, category, ownerMemberId } = world.get<SharedLedgerRecords>('claims:ledger');
  const totals = [
    { currencyCode: 'JPY', minorUnit: 0, numerator: '1000' },
    { currencyCode: 'TWD', minorUnit: 2, numerator: '20000' },
    { currencyCode: 'USD', minorUnit: 2, numerator: '4000' },
  ];
  status(world, 200);
  expect(await body(world)).toEqual({
    tripId: trip.id,
    ownerMemberId,
    personalMemberId: null,
    hasSharedExpenses: true,
    currencies: totals.map(({ currencyCode, minorUnit, numerator }) => {
      const amount = { numerator, denominator: '1', minorUnit };

      return {
        currencyCode,
        minorUnit,
        personal: { total: { ...amount, numerator: '0' }, categories: [] },
        group: {
          total: amount,
          categories: [{ category: { id: category.id, name: category.name }, amount }],
        },
      };
    }),
  });
});

Given('日本旅行另有一位停用及一位已被其他成員連結的同行者', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  await seedCompanion(world, trip, '已停用同行者', false);
  const linkedMemberId = await seedCompanion(world, trip, '丙的原同行者', true);
  const other = await seedIdentity(world, '丙');
  const { shareId } = await seedShare(world, trip, other);
  await seedApprovedClaim(world, trip, shareId, linkedMemberId);
});

When('乙查閱日本旅行可認領同行者名單', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  await callApi(world, 'GET', `/api/trips/${trip.id}/claimable-members`, undefined, '乙');
});

Then('名單只有啟用且未連結的原同行者小美', async ({ world }) => {
  const { companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  status(world, 200);
  expect(await body(world)).toEqual({ items: [{ id: companionId, name: '小美' }] });
});

async function decideClaim(world: LedgerWorld, action: 'approve' | 'reject') {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  const claimId = world.get<string>('claims:pending-id');
  const operationId = randomUUID();
  world.set('claims:decision-operation', operationId);
  world.set('claims:decision-before', await snapshotSplittingSources(world, trip.id));

  await callApi(world, 'POST', `/api/trips/${trip.id}/claims/${claimId}/${action}`, {
    operationId,
  });
}

When('甲嘗試核准指定的認領申請', async ({ world }) => {
  await decideClaim(world, 'approve');
});

When('甲拒絕指定的日本旅行認領申請', async ({ world }) => {
  await decideClaim(world, 'reject');
});

Then('認領已拒絕且乙仍未連結', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  const claimId = world.get<string>('claims:pending-id');
  const shareId = world.get<string>('claims:乙-share');
  const operationId = world.get<string>('claims:decision-operation');
  status(world, 200);
  expect(await body(world)).toEqual({
    operationId,
    kind: 'reject_claim',
    committedAt: expect.any(String),
    resourceId: claimId,
  });
  const { rows } = await world.db.query(
    `SELECT c.state, c.decided_at, s.linked_member_id, s.ended_at
     FROM trip_member_claims c JOIN trip_shares s ON s.id=c.share_id
     WHERE c.trip_id=$1 AND c.id=$2 AND s.id=$3`,
    [trip.id, claimId, shareId],
  );
  expect(rows).toEqual([
    {
      state: 'rejected',
      decided_at: expect.any(Date),
      linked_member_id: null,
      ended_at: null,
    },
  ]);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(
    world.get('claims:decision-before'),
  );
});

Given('乙的原申請已拒絕而其他成員另有申請', async ({ world }) => {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  const shareId = world.get<string>('claims:乙-share');
  const rejectedId = await seedUnlinkedClaim(world, trip, shareId, companionId, 'rejected');
  world.set('claims:rejected-id', rejectedId);
  const other = await seedIdentity(world, '丙');
  const { shareId: otherShareId } = await seedShare(world, trip, other);
  await seedUnlinkedClaim(world, trip, otherShareId, companionId, 'pending');
});

When('乙查閱日本旅行的本人認領申請', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  await callApi(world, 'GET', `/api/trips/${trip.id}/claims`, undefined, '乙');
});

Then('乙看到自己的被拒申請', async ({ world }) => {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  status(world, 200);
  expect(await body(world)).toEqual({
    items: [
      {
        id: world.get('claims:rejected-id'),
        tripId: trip.id,
        shareId: world.get('claims:乙-share'),
        claimantAccountId: world.users.get('乙')!.id,
        memberId: companionId,
        state: 'rejected',
        createdAt: expect.any(String),
        decidedAt: expect.any(String),
      },
    ],
  });
});

Given('乙已有被拒申請並有另一位可認領同行者', async ({ world }) => {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  const shareId = world.get<string>('claims:乙-share');
  const rejectedId = await seedUnlinkedClaim(world, trip, shareId, companionId, 'rejected');
  const otherMemberId = await seedCompanion(world, trip, '另一位可認領同行者', true);
  world.set('claims:rejected-id', rejectedId);
  world.set('claims:other-member-id', otherMemberId);
  world.set('claims:links-before', await snapshotClaimLinks(world, trip.id));
});

async function expectApprovedClaim({ world }: { world: LedgerWorld }) {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  const claimId = world.get<string>('claims:pending-id');
  const shareId = world.get<string>('claims:乙-share');
  const operationId = world.get<string>('claims:decision-operation');
  status(world, 200);
  expect(await body(world)).toEqual({
    operationId,
    kind: 'approve_claim',
    committedAt: expect.any(String),
    resourceId: claimId,
  });

  const { rows } = await world.db.query(
    `SELECT c.member_id, c.state, c.decided_at, s.linked_member_id, s.ended_at
     FROM trip_member_claims c JOIN trip_shares s ON s.id=c.share_id
     WHERE c.trip_id=$1 AND c.id=$2 AND s.id=$3`,
    [trip.id, claimId, shareId],
  );
  expect(rows).toEqual([
    {
      member_id: companionId,
      state: 'approved',
      decided_at: expect.any(Date),
      linked_member_id: companionId,
      ended_at: null,
    },
  ]);

  await requireProductTable(world, 'shared_operation_receipts');
  const { rows: receipts } = await world.db.query(
    `SELECT trip_id, kind, result_id FROM shared_operation_receipts
     WHERE actor_account_id=$1 AND operation_id=$2`,
    [trip.owner_id, operationId],
  );
  expect(receipts).toEqual([{ trip_id: trip.id, kind: 'approve_claim', result_id: claimId }]);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(
    world.get('claims:decision-before'),
  );
}

Then('核准將乙連至原小美且完整保存帳務', expectApprovedClaim);

Given('乙的舊共享已結束，重加後以新共享提出對原小美的申請', async ({ world }) => {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  const endedShareId = world.get<string>('claims:乙-share');
  const endedClaimId = await seedApprovedClaim(world, trip, endedShareId, companionId);
  const ended = await world.db.query(
    `UPDATE trip_shares SET ended_at=now(), linked_member_id=NULL
     WHERE id=$1 AND trip_id=$2 AND ended_at IS NULL RETURNING invitation_id`,
    [endedShareId, trip.id],
  );
  expect(ended.rowCount).toBe(1);

  const { invitation, shareId } = await seedShare(world, trip, world.users.get('乙')!);
  expect(shareId).not.toBe(endedShareId);
  expect(invitation.id).not.toBe(ended.rows[0]!.invitation_id);
  world.set('claims:乙-ended-share', endedShareId);
  world.set('claims:乙-ended-claim', endedClaimId);
  world.set('claims:乙-share', shareId);
  await arrangePendingClaim({ world });
});

Then('新共享沿用原小美而舊共享維持結束', async ({ world }) => {
  await expectApprovedClaim({ world });
  const endedShareId = world.get<string>('claims:乙-ended-share');
  const endedClaimId = world.get<string>('claims:乙-ended-claim');
  expect(world.get('claims:乙-share')).not.toBe(endedShareId);
  expect(world.get('claims:pending-id')).not.toBe(endedClaimId);
  const { rows } = await world.db.query(
    `SELECT s.linked_member_id, s.ended_at, c.state, c.member_id
     FROM trip_shares s JOIN trip_member_claims c ON s.id=c.share_id
     WHERE s.id=$1 AND c.id=$2`,
    [endedShareId, endedClaimId],
  );
  expect(rows).toEqual([
    {
      linked_member_id: null,
      ended_at: expect.any(Date),
      state: 'approved',
      member_id: world.get<SharedLedgerRecords>('claims:ledger').companionId,
    },
  ]);
});

Given('乙已經核准連結歷史帳務中的原小美 ID', async ({ world }) => {
  const { trip, companionId, source } = world.get<SharedLedgerRecords>('claims:ledger');
  const shareId = world.get<string>('claims:乙-share');
  await seedApprovedClaim(world, trip, shareId, companionId);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(source);

  const balances = ['JPY', 'TWD', 'USD'].map((currency) =>
    independentSplittingOracle.balance(source, companionId, currency),
  );
  expect(balances).toEqual([
    { numerator: '-400', denominator: '1', minorUnit: 0 },
    { numerator: '0', denominator: '1', minorUnit: 2 },
    { numerator: '-2000', denominator: '1', minorUnit: 2 },
  ]);
});

When('乙查閱認領後的{string}', async ({ world }, resource: string) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  const paths: Record<string, string> = {
    個人總額: '/totals?scope=personal',
    分類分析: '/expense-analysis',
    應付安排: '/settlement',
  };
  expect(Object.hasOwn(paths, resource)).toBe(true);
  await callApi(world, 'GET', `/api/trips/${trip.id}${paths[resource]}`, undefined, '乙');
});

Then('讀取{string}取得原小美帳務', async ({ world }, resource: string) => {
  const { trip, ownerMemberId, companionId, source } =
    world.get<SharedLedgerRecords>('claims:ledger');
  const totals = [
    { currencyCode: 'JPY', amount: { numerator: '500', denominator: '1', minorUnit: 0 } },
    { currencyCode: 'TWD', amount: { numerator: '10000', denominator: '1', minorUnit: 2 } },
    { currencyCode: 'USD', amount: { numerator: '2000', denominator: '1', minorUnit: 2 } },
  ];
  status(world, 200);
  const result = await body(world);
  switch (resource) {
    case '個人總額':
      expect(result).toEqual({ totals });
      break;
    case '分類分析':
      expect(result).toMatchObject({
        tripId: trip.id,
        ownerMemberId,
        personalMemberId: companionId,
        currencies: totals.map(({ currencyCode, amount }) => ({
          currencyCode,
          personal: { total: amount },
        })),
      });
      break;
    case '應付安排': {
      const arrangements = ['JPY', 'USD'].map((currencyCode) => {
        const balance = independentSplittingOracle.balance(source, companionId, currencyCode);

        return expect.objectContaining({
          currencyCode,
          debtorMemberId: companionId,
          creditorMemberId: ownerMemberId,
          amount: { ...balance, numerator: (-BigInt(balance.numerator)).toString() },
        });
      });
      expect(result.arrangements).toHaveLength(arrangements.length);
      expect(result.arrangements).toEqual(expect.arrayContaining(arrangements));
      break;
    }
    default:
      throw new Error(`Unknown claimed-account resource: ${resource}`);
  }
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(source);
});

async function snapshotClaimLinks(world: LedgerWorld, tripId: string) {
  const { rows: shares } = await world.db.query(
    'SELECT * FROM trip_shares WHERE trip_id=$1 ORDER BY id',
    [tripId],
  );
  const { rows: claims } = await world.db.query(
    'SELECT * FROM trip_member_claims WHERE trip_id=$1 ORDER BY id',
    [tripId],
  );

  return { shares, claims };
}

Given('指定認領已遇到{string}', async ({ world }, change: string) => {
  await arrangePendingClaim({ world });
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  switch (change) {
    case '已被認領': {
      const other = await seedIdentity(world, '丙');
      const { shareId } = await seedShare(world, trip, other);
      await seedApprovedClaim(world, trip, shareId, companionId);
      break;
    }
    case '同行者停用': {
      const result = await world.db.query(
        'UPDATE trip_members SET is_active=false WHERE id=$1 AND trip_id=$2',
        [companionId, trip.id],
      );
      expect(result.rowCount).toBe(1);
      break;
    }
    case '申請人撤權': {
      const result = await world.db.query(
        `WITH ended AS (
           UPDATE trip_shares SET ended_at=now(), linked_member_id=NULL
           WHERE id=$1 AND trip_id=$2 AND ended_at IS NULL RETURNING id
         )
         UPDATE trip_member_claims SET state='cancelled', decided_at=now()
         WHERE id=$3 AND state='pending' AND share_id IN (SELECT id FROM ended)`,
        [world.get('claims:乙-share'), trip.id, world.get('claims:pending-id')],
      );
      expect(result.rowCount).toBe(1);
      break;
    }
    default:
      throw new Error(`Unknown pending-claim change: ${change}`);
  }
  world.set('claims:links-before', await snapshotClaimLinks(world, trip.id));
});

Then('認領未核准且既有連結沒有變更', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  const shareId = world.get<string>('claims:乙-share');
  status(world, 409);
  const after = await snapshotClaimLinks(world, trip.id);
  expect(after.shares.find(({ id }) => id === shareId)?.linked_member_id).toBeNull();
  expect(after).toEqual(world.get('claims:links-before'));
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(
    world.get('claims:decision-before'),
  );

  await requireProductTable(world, 'shared_operation_receipts');
  const { rows } = await world.db.query(
    `SELECT operation_id FROM shared_operation_receipts WHERE actor_account_id=$1 AND operation_id=$2`,
    [trip.owner_id, world.get('claims:decision-operation')],
  );
  expect(rows).toEqual([]);
});

Given('乙已連結小美而另有啟用未連結的同行者', async ({ world }) => {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  const shareId = world.get<string>('claims:乙-share');
  await seedApprovedClaim(world, trip, shareId, companionId);
  const otherMemberId = await seedCompanion(world, trip, '另一位可認領同行者', true);
  world.set('claims:other-member-id', otherMemberId);
});

async function submitClaim(world: LedgerWorld, trip: SeedTrip, memberId: string) {
  const request = { id: randomUUID(), memberId, operationId: randomUUID() };
  world.set('claims:request', request);

  await callApi(world, 'POST', `/api/trips/${trip.id}/claims`, request, '乙');
}

When('乙申請認領原同行者小美', async ({ world }) => {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  await submitClaim(world, trip, companionId);
});

async function submitClaimForOtherMember({ world }: { world: LedgerWorld }) {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  const memberId = world.get<string>('claims:other-member-id');
  world.set('claims:links-before', await snapshotClaimLinks(world, trip.id));
  await submitClaim(world, trip, memberId);
}

When('乙嘗試另認領日本旅行的另一位同行者', submitClaimForOtherMember);
When('乙重新申請認領另一位可用同行者', submitClaimForOtherMember);

Then('再認領遭拒且原連結維持', async ({ world }) => {
  const { trip, companionId } = world.get<SharedLedgerRecords>('claims:ledger');
  const shareId = world.get<string>('claims:乙-share');
  status(world, 409);
  const after = await snapshotClaimLinks(world, trip.id);
  expect(after.shares.find(({ id }) => id === shareId)?.linked_member_id).toBe(companionId);
  expect(after).toEqual(world.get('claims:links-before'));
});

Then('認領待審核且乙的共享連結仍為空', async ({ world }) => {
  const { trip, companionId, source } = world.get<SharedLedgerRecords>('claims:ledger');
  const { id } = world.get<{ id: string }>('claims:request');
  const shareId = world.get<string>('claims:乙-share');
  const claimantAccountId = world.users.get('乙')!.id;
  status(world, 201);
  expect(await body(world)).toEqual({
    id,
    tripId: trip.id,
    shareId,
    claimantAccountId,
    memberId: companionId,
    state: 'pending',
    createdAt: expect.any(String),
    decidedAt: null,
  });

  await requireProductTable(world, 'trip_member_claims');
  const { rows: claims } = await world.db.query(
    `SELECT id, owner_id, trip_id, share_id, member_id, state, decided_at
     FROM trip_member_claims WHERE share_id=$1`,
    [shareId],
  );
  expect(claims).toEqual([
    {
      id,
      owner_id: trip.owner_id,
      trip_id: trip.id,
      share_id: shareId,
      member_id: companionId,
      state: 'pending',
      decided_at: null,
    },
  ]);
  const { rows: shares } = await world.db.query(
    'SELECT account_id, linked_member_id, ended_at FROM trip_shares WHERE id=$1 AND trip_id=$2',
    [shareId, trip.id],
  );
  expect(shares).toEqual([
    { account_id: claimantAccountId, linked_member_id: null, ended_at: null },
  ]);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(source);
});

Then('新申請待審核且舊拒絕仍可查證', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('claims:ledger');
  const { id, memberId } = world.get<{ id: string; memberId: string }>('claims:request');
  const shareId = world.get<string>('claims:乙-share');
  const rejectedId = world.get<string>('claims:rejected-id');
  status(world, 201);
  expect(await body(world)).toEqual({
    id,
    tripId: trip.id,
    shareId,
    claimantAccountId: world.users.get('乙')!.id,
    memberId,
    state: 'pending',
    createdAt: expect.any(String),
    decidedAt: null,
  });

  const before = world.get<Awaited<ReturnType<typeof snapshotClaimLinks>>>('claims:links-before');
  const after = await snapshotClaimLinks(world, trip.id);
  expect(after.claims).toHaveLength(before.claims.length + 1);
  expect(after.claims.find((claim) => claim.id === rejectedId)).toEqual(
    before.claims.find((claim) => claim.id === rejectedId),
  );
  expect(after.claims.find((claim) => claim.id === id)).toMatchObject({
    share_id: shareId,
    member_id: memberId,
    state: 'pending',
    decided_at: null,
  });
  expect(after.shares).toEqual(before.shares);
  expect(after.shares.find((share) => share.id === shareId)?.linked_member_id).toBeNull();
});

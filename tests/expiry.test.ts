import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expireNow, shouldRestore, RESTORE_CUTOFF } from '../backend/handlers/cron';
import { DAY_MS } from '../shared/plans';

const NOW = Date.parse('2026-12-19T18:00:00Z'); // 19/12, 15h em Brasília
const H = 3_600_000;

/** Firestore de mentira: guarda os documentos e registra o que a rotina grava/apaga. */
function fakeDb(profiles: Record<string, any>) {
  const docs = new Map(Object.entries(profiles).map(([id, d]) => [id, { ...d }]));
  const log = { updates: [] as Array<[string, any]>, deletes: [] as string[] };
  const ref = (col: string, id: string) => ({ col, id });
  const db = {
    collection: (col: string) => ({
      get: async () => ({ docs: col === 'profiles' ? [...docs].map(([id, d]) => ({ id, ref: ref(col, id), data: () => d })) : [] }),
      doc: (id: string) => ref(col, id),
      where: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [] }) }) }),
    }),
    batch: () => ({
      update: (r: any, v: any) => { log.updates.push([r.id, v]); if (r.col === 'profiles') Object.assign(docs.get(r.id)!, v); },
      set: () => undefined,
      delete: (r: any) => { log.deletes.push(`${r.col}/${r.id}`); },
      commit: async () => undefined,
    }),
  };
  return { db, docs, log };
}

test('anúncio vencido NUNCA é apagado sozinho, nem dias depois (fotos ficam guardadas)', async () => {
  const after = RESTORE_CUTOFF + 10 * DAY_MS; // depois da devolução única
  const { db, docs, log } = fakeDb({
    vencida: { migratedV2: true, status: 'expired', expiresAt: after - 9 * DAY_MS, expiredAt: after - 9 * DAY_MS, images: ['https://res.cloudinary.com/x/image/upload/a.jpg'] },
    aguardando: { migratedV2: true, status: 'pending_payment', expiresAt: after - 9 * DAY_MS, createdAt: after - 9 * DAY_MS },
  });
  const out = await expireNow(after, db);
  assert.equal(log.deletes.length, 0);
  assert.equal(out.deleted, 0);
  assert.equal(out.pendingDeleted, 0);
  assert.equal(docs.get('vencida')!.status, 'expired'); // continua escondida, mas existe
  assert.equal(docs.get('aguardando')!.status, 'pending_payment');
});

test('devolução única: escondidas pela regra antiga voltam ao ar com +45 dias', async () => {
  const { db, docs, log } = fakeDb({
    antiga: { migratedV2: true, status: 'expired', expiresAt: NOW - 3 * DAY_MS, expiredAt: NOW - 3 * DAY_MS },
    semTeste: { migratedV2: true, status: 'pending_payment', expiresAt: NOW - 2 * DAY_MS, createdAt: NOW - 2 * DAY_MS },
    ativa: { migratedV2: true, status: 'active', expiresAt: NOW + 20 * DAY_MS },
    suspensa: { migratedV2: true, status: 'suspended', expiresAt: NOW - 5 * DAY_MS },
  });
  const out = await expireNow(NOW, db);
  assert.equal(out.restored, 2);
  for (const id of ['antiga', 'semTeste']) {
    assert.equal(docs.get(id)!.status, 'active', id);
    assert.equal(docs.get(id)!.restoredV3, true, id);
  }
  assert.equal(docs.get('ativa')!.status, 'active');
  assert.equal(docs.get('suspensa')!.status, 'suspended'); // moderação continua valendo
  assert.equal(log.deletes.length, 0);
  // Rodar de novo não devolve outra vez nem mexe nas devolvidas
  const again = await expireNow(NOW + H, db);
  assert.equal(again.restored, 0);
});

test('depois da data de corte, vencimento novo só esconde (não volta sozinho)', async () => {
  const later = RESTORE_CUTOFF + 50 * DAY_MS;
  const { db, docs } = fakeDb({ nova: { migratedV2: true, status: 'active', expiresAt: later - H } });
  const out = await expireNow(later, db);
  assert.equal(out.expired, 1);
  assert.equal(docs.get('nova')!.status, 'expired');
  assert.equal(shouldRestore({ ...docs.get('nova'), expiredAt: later }), false);
  assert.equal((await expireNow(later + 5 * DAY_MS, db)).restored, 0);
});

test('regra da devolução', () => {
  assert.equal(shouldRestore({ status: 'expired', expiredAt: NOW }), true);
  assert.equal(shouldRestore({ status: 'expired', expiredAt: NOW, restoredV3: true }), false);
  assert.equal(shouldRestore({ status: 'active', expiresAt: NOW }), false);
  assert.equal(shouldRestore({ status: 'suspended', expiresAt: NOW }), false);
  assert.equal(shouldRestore({ status: 'pending_payment', createdAt: RESTORE_CUTOFF + 1 }), false);
});

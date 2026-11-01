import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, extendExpiry, isProfilePublic, normalizePlanId, toMillis, DAY_MS, TRIAL_DAYS, splitDuration, msRemaining, slugify } from '../shared/plans';

const NOW = Date.parse('2026-10-31T21:44:00-03:00');

test('teste grátis = 45 dias', () => {
  assert.equal(TRIAL_DAYS, 45);
  assert.equal(PLANS.free.days, 45);
  assert.equal(PLANS.free.price, 0);
});

test('4 planos com prioridade Elite > VIP > Turbo > Free', () => {
  assert.deepEqual(Object.values(PLANS).sort((a, b) => a.priority - b.priority).map((p) => p.id), ['elite_seo', 'vip', 'turbo', 'free']);
});

test('dias do plano são SOMADOS ao prazo que ainda resta', () => {
  const current = NOW + 10 * DAY_MS;
  assert.equal(extendExpiry(current, NOW, 30), NOW + 40 * DAY_MS);
});

test('prazo vencido: conta a partir de agora', () => {
  assert.equal(extendExpiry(NOW - 5 * DAY_MS, NOW, 30), NOW + 30 * DAY_MS);
  assert.equal(extendExpiry(null, NOW, 30), NOW + 30 * DAY_MS);
});

test('migração: existentes ganham 45 dias a partir de hoje (31/10/2026) → 15/12/2026', () => {
  const exp = new Date(NOW + TRIAL_DAYS * DAY_MS);
  assert.equal(exp.toISOString().slice(0, 10), '2026-12-16'); // 21:44 BRT = 00:44 UTC do dia seguinte
  assert.equal(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(exp), '15/12/2026');
});

test('visibilidade pública', () => {
  const base = { name: 'Ana', status: 'active', expiresAt: NOW + DAY_MS };
  assert.equal(isProfilePublic(base, NOW), true);
  assert.equal(isProfilePublic({ ...base, expiresAt: NOW - 1 }, NOW), false);
  assert.equal(isProfilePublic({ ...base, status: 'expired' }, NOW), false);
  assert.equal(isProfilePublic({ ...base, status: 'suspended' }, NOW), false);
  assert.equal(isProfilePublic({ ...base, status: 'pending_payment' }, NOW), false);
  assert.equal(isProfilePublic({ ...base, online: false }, NOW), false);
  assert.equal(isProfilePublic({ name: 'Legado' }, NOW), true); // ainda não migrado
});

test('planos legados são convertidos', () => {
  assert.equal(normalizePlanId('VIP DIAMANTE PLUS'), 'elite_seo');
  assert.equal(normalizePlanId('PLANO ELITE SEO'), 'elite_seo');
  assert.equal(normalizePlanId('VIP DIAMANTE'), 'vip');
  assert.equal(normalizePlanId('PLANO TURBO'), 'turbo');
  assert.equal(normalizePlanId(undefined), 'free');
  assert.equal(normalizePlanId('vip'), 'vip');
});

test('toMillis aceita Timestamp do Firestore, Date, número e string', () => {
  assert.equal(toMillis({ seconds: 10, nanoseconds: 0 }), 10000);
  assert.equal(toMillis({ toMillis: () => 5 }), 5);
  assert.equal(toMillis(new Date(7)), 7);
  assert.equal(toMillis('2026-01-01T00:00:00Z'), Date.parse('2026-01-01T00:00:00Z'));
  assert.equal(toMillis(null), null);
});

test('contagem regressiva', () => {
  const left = msRemaining(NOW + 2 * DAY_MS + 3 * 3600000 + 4 * 60000 + 5000, NOW);
  assert.deepEqual(splitDuration(left), { days: 2, hours: 3, minutes: 4, seconds: 5 });
  assert.equal(msRemaining(NOW - 1, NOW), 0);
});

test('slug amigável', () => {
  assert.equal(slugify('Lívia Açaí  São Paulo!'), 'livia-acai-sao-paulo');
});

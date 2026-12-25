import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisoOnline, avisoNovas } from '../shared/avisos';

const now = Date.parse('2026-12-25T18:00:00Z');
const H = 3_600_000;
const campinas = { slug: 'campinas-sp', name: 'Campinas' };

test('vitrine vazia: nenhum aviso de musas', () => {
  assert.equal(avisoOnline([]), null);
  assert.equal(avisoNovas([], now, campinas), null);
});

test('com musas: a conta é a real', () => {
  assert.equal(avisoOnline([{ online: true }]), '1 musa online agora');
  assert.equal(avisoOnline([{ online: true }, {}, { online: false }]), '2 musas online agora');
  assert.equal(avisoOnline([{ online: false }]), null);
});

test('musas novas: hoje, na semana, na cidade certa, ou nada', () => {
  assert.equal(avisoNovas([{ createdAt: now - 2 * H }], now), 'Novas musas chegaram hoje');
  assert.equal(avisoNovas([{ createdAt: now - 48 * H }], now), 'Novas musas nesta semana');
  assert.equal(avisoNovas([{ createdAt: now - 10 * 24 * H }], now), null);
  assert.equal(avisoNovas([{ createdAt: now - 48 * H, citySlug: 'campinas-sp' }], now, campinas), 'Novas musas em Campinas');
  assert.equal(avisoNovas([{ createdAt: now - 48 * H, citySlug: 'recife-pe' }], now, campinas), 'Novas musas nesta semana');
});

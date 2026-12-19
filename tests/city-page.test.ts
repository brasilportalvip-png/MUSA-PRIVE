import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { cityProfiles, cityCardsHtml, injectCityProfiles } from '../backend/handlers/city';
import { CITIES } from '../shared/cities';

const NOW = Date.parse('2026-12-19T18:00:00Z');
const prof = (o: any) => ({ id: 'id' + Math.random().toString(36).slice(2, 8), name: 'Musa', age: 25, status: 'active', online: true, expiresAt: NOW + 86_400_000, citySlug: 'sao-paulo-sp', planId: 'free', image: 'https://firebasestorage.googleapis.com/x.webp', ...o });

test('perfis da cidade: só ativas da cidade (ou em turnê hoje), Elite primeiro', () => {
  const list = cityProfiles([
    prof({ name: 'Free SP' }),
    prof({ name: 'Elite SP', planId: 'elite_seo' }),
    prof({ name: 'Vencida', expiresAt: NOW - 1 }),
    prof({ name: 'Escondida', status: 'expired' }),
    prof({ name: 'Offline', online: false }),
    prof({ name: 'Rio', citySlug: 'rio-de-janeiro-rj' }),
    prof({ name: 'Turnê', citySlug: 'rio-de-janeiro-rj', tour: [{ citySlug: 'sao-paulo-sp', from: '2026-12-18', to: '2026-12-20' }] }),
  ], 'sao-paulo-sp', NOW);
  assert.deepEqual(list.map((p) => p.name), ['Elite SP', 'Free SP', 'Turnê']);
  const html = cityCardsHtml(list, 'sao-paulo-sp', 'São Paulo', NOW);
  assert.match(html, /<a class="card" href="\/perfil\/[^"]+"><img loading="lazy" src="https:\/\/firebasestorage[^"]+" alt="Elite SP, acompanhante em São Paulo">/);
  assert.match(html, /Em turnê/);
  assert.match(cityCardsHtml([], 'x', 'Palmas', NOW), /Novas musas chegando em Palmas/);
  assert.match(cityCardsHtml([prof({ name: '<b>x</b>' })], 'sao-paulo-sp', 'SP', NOW), /&lt;b&gt;x&lt;\/b&gt;/);
});

test('todo modelo de cidade tem o bloco da lista e recebe os cartões', () => {
  const dir = 'public/seo/cidades';
  const files = readdirSync(dir);
  assert.equal(files.length, CITIES.length);
  for (const c of CITIES) {
    const tpl = readFileSync(`${dir}/${c.slug}.html`, 'utf8');
    assert.match(tpl, /<link rel="canonical" href="https:\/\/www\.musaprive\.net\/acompanhantes\//, c.slug);
    const out = injectCityProfiles(tpl, '<a class="card" href="/perfil/x">X</a>');
    assert.ok(out.includes('<a class="card" href="/perfil/x">X</a>'), c.slug);
    assert.ok(!/<div id="perfis-cidade"[^>]*><p class="empty">Carregando/.test(out), c.slug);
  }
  assert.match(readFileSync('public/robots.txt', 'utf8'), /Disallow: \/seo\/cidades\//);
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.ok(vercel.rewrites.some((r: any) => r.source === '/acompanhantes/:cidade' && r.destination === '/api/router?__path=acompanhantes/:cidade'));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { ALL_PAGE_DEFS, yoastCheck } from '../scripts/generate-seo';

test('todas as páginas passam na checagem Yoast (título, description, palavra-chave, links)', () => {
  for (const p of ALL_PAGE_DEFS()) {
    assert.deepEqual(yoastCheck(p), [], p.path);
  }
});

test('páginas obrigatórias existem', () => {
  for (const f of ['termos-de-uso', 'politica-de-privacidade', 'politica-de-cookies', 'aviso-legal', 'contato', 'sobre', 'mapa-do-site', 'perguntas-frequentes']) {
    assert.ok(fs.existsSync(`public/${f}.html`), f);
  }
});

test('sitemaps e robots', () => {
  const robots = fs.readFileSync('public/robots.txt', 'utf8');
  assert.match(robots, /Sitemap: https:\/\/www\.musaprive\.net\/sitemap\.xml/);
  assert.match(robots, /Disallow: \/api\//);
  const xml = fs.readFileSync('public/sitemap-paginas.xml', 'utf8');
  assert.ok((xml.match(/<url>/g) || []).length >= 50);
  assert.match(fs.readFileSync('public/sitemap.xml', 'utf8'), /sitemap-perfis\.xml/);
  assert.ok(fs.readFileSync('public/sitemap.txt', 'utf8').split('\n').length >= 50);
});

test('chave IndexNow publicada', () => {
  const files = fs.readdirSync('public').filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  assert.equal(files.length, 1);
  assert.equal(fs.readFileSync(`public/${files[0]}`, 'utf8'), files[0].replace('.txt', ''));
});

test('títulos únicos (sem conteúdo duplicado)', () => {
  const titles = ALL_PAGE_DEFS().map((p) => p.title);
  assert.equal(new Set(titles).size, titles.length);
});

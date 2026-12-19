import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverQueries, findPexelsCover, siteCover } from '../backend/postImage';
import { renderPostHtml } from '../backend/handlers/growth';

const photo = (id: number, extra: any = {}) => ({
  id, alt: 'Vista noturna da cidade', photographer: 'Ana Foto', photographer_url: 'https://www.pexels.com/@ana', url: `https://www.pexels.com/photo/${id}/`,
  src: { landscape: `https://images.pexels.com/photos/${id}/a.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200` }, ...extra,
});
function fakeFetch(byQuery: Record<string, any[]>, seen: string[] = []) {
  return (async (url: string, init: any) => {
    const q = new URL(url).searchParams.get('query') || '';
    seen.push(`${init?.headers?.Authorization} ${q}`);
    return new Response(JSON.stringify({ photos: byQuery[q] || [] }), { status: 200 });
  }) as unknown as typeof fetch;
}

test('buscas da capa: cidade do post primeiro, nunca pessoas', () => {
  assert.deepEqual(coverQueries({ angle: 'cidade', focus: 'Acompanhantes em Palmas', cityName: 'Palmas' }).slice(0, 2), ['Palmas noite', 'Palmas cidade']);
  assert.equal(coverQueries({ angle: 'anunciantes', focus: 'x' })[0], 'hotel de luxo');
  for (const q of coverQueries({ angle: 'guia', focus: 'x', cityName: 'Recife' })) assert.doesNotMatch(q, /mulher|garota|modelo|pessoa/i);
});

test('capa do Pexels: usa a chave, evita foto repetida e guarda o crédito', async () => {
  const seen: string[] = [];
  const cover = await findPexelsCover({ angle: 'cidade', focus: 'Acompanhantes em Palmas', cityName: 'Palmas' }, new Set([1]),
    { key: 'k-teste', fetcher: fakeFetch({ 'Palmas noite': [photo(1), photo(2)] }, seen) });
  assert.equal(cover?.id, 2);
  assert.equal(cover?.provider, 'pexels');
  assert.match(cover!.url, /^https:\/\/images\.pexels\.com\//);
  assert.equal(cover?.credit, 'Ana Foto');
  assert.match(cover!.alt, /^Acompanhantes em Palmas — Vista noturna/);
  assert.ok(seen.every((s) => s.startsWith('k-teste ')));
});

test('sem resultado na cidade, tenta buscas mais gerais; sem chave, não busca', async () => {
  const cover = await findPexelsCover({ angle: 'cidade', focus: 'f', cityName: 'Cidadezinha' }, new Set(), { key: 'k', fetcher: fakeFetch({ 'cidade noite luzes': [photo(9)] }) });
  assert.equal(cover?.id, 9);
  const seen: string[] = [];
  assert.equal(await findPexelsCover({ angle: 'cidade', focus: 'f' }, new Set(), { key: '', fetcher: fakeFetch({}, seen) }), null);
  assert.equal(seen.length, 0);
  // link fora do Pexels é ignorado
  assert.equal(await findPexelsCover({ angle: 'anunciantes', focus: 'f' }, new Set(), { key: 'k', fetcher: fakeFetch({ 'hotel de luxo': [photo(3, { src: { landscape: 'https://evil.example/x.jpg' } })] }) }), null);
});

const basePost: any = {
  id: '2026-12-19', slug: 'acompanhantes-em-palmas-2026-12-19', date: '2026-12-19', angle: 'cidade', focus: 'Acompanhantes em Palmas', citySlug: 'palmas-to',
  title: 'Acompanhantes em Palmas', h1: 'Acompanhantes em Palmas', description: 'd', intro: 'i', sections: [], faq: [], cta: 'c', hashtags: [], featured: [], touring: [], keywords: [], source: 'modelo', createdAt: 0,
};

test('todo post tem imagem: capa do Pexels com crédito, ou a imagem padrão do site', () => {
  const withCover = renderPostHtml({ ...basePost, cover: { url: 'https://images.pexels.com/photos/2/a.jpeg', width: 1200, height: 627, alt: 'Acompanhantes em Palmas — noite', provider: 'pexels', id: 2, credit: 'Ana Foto', creditUrl: 'https://www.pexels.com/@ana', sourceUrl: 'https://www.pexels.com/photo/2/' } });
  assert.match(withCover, /<figure class="cover"><img src="https:\/\/images\.pexels\.com\/photos\/2\/a\.jpeg" alt="Acompanhantes em Palmas — noite" width="1200" height="627"/);
  assert.match(withCover, /<meta property="og:image" content="https:\/\/images\.pexels\.com\/photos\/2\/a\.jpeg">/);
  assert.match(withCover, /Foto: <a href="https:\/\/www\.pexels\.com\/@ana"[^>]*>Ana Foto<\/a> no <a/);
  assert.match(withCover, /"image":\{"@type":"ImageObject","url":"https:\/\/images\.pexels\.com\/photos\/2\/a\.jpeg"/);
  const without = renderPostHtml(basePost);
  assert.match(without, /<figure class="cover"><img src="[^"]*\/og-image\.jpg" alt="Acompanhantes em Palmas — Musa Privé" width="1200" height="630"/);
  assert.doesNotMatch(without, /Pexels/);
  assert.equal(siteCover('https://x', 'f').provider, 'site');
});

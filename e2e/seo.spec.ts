import { test, expect } from '@playwright/test';
import { STATIC_PAGES, CITY_PAGES, INDEXNOW_KEY } from '../shared/site';

/** @seo — tudo que o Google Search Console e o Bing verificam */

const metaOf = (html: string, name: string) =>
  (html.match(new RegExp(`<meta[^>]+(?:name|property)="${name}"[^>]+content="([^"]*)"`, 'i')) || [])[1];

test('@seo página inicial: título, description, canonical, verificação do Google e JSON-LD', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  expect(title.length).toBeGreaterThan(20);
  expect(title.length).toBeLessThanOrEqual(60);
  expect(title.toLowerCase()).toContain('acompanhantes');
  const desc = metaOf(html, 'description') || '';
  expect(desc.length).toBeGreaterThanOrEqual(120);
  expect(desc.length).toBeLessThanOrEqual(156);
  expect(html).toContain('rel="canonical" href="https://www.musaprive.net/"');
  expect(metaOf(html, 'google-site-verification')).toBe('WgcZ29owPWh-IYCntXdzzCadEoHsfk7NA7rx65_NRE4');
  expect(metaOf(html, 'og:image')).toContain('og-image.jpg');
  for (const block of html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || []) {
    JSON.parse(block.replace(/<\/?script[^>]*>/g, ''));
  }
  expect(html).toContain('FAQPage');
});

const pages = [...STATIC_PAGES.filter((p) => p.path !== '/'), ...CITY_PAGES.slice(0, 8)];
for (const p of pages) {
  test(`@seo ${p.path} — 200, título ≤60, description 120–156, 1 H1, canonical`, async ({ request }) => {
    const r = await request.get(p.path);
    expect(r.status()).toBe(200);
    const html = await r.text();
    const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    expect(title.length).toBeLessThanOrEqual(60);
    const desc = metaOf(html, 'description') || '';
    expect(desc.length).toBeGreaterThanOrEqual(120);
    expect(desc.length).toBeLessThanOrEqual(156);
    expect((html.match(/<h1[\s>]/g) || []).length).toBe(1);
    expect(html).toContain(`rel="canonical" href="https://www.musaprive.net${p.path}"`);
    expect(html).toContain('BreadcrumbList');
  });
}

test('@seo robots.txt aponta os sitemaps e protege a API', async ({ request }) => {
  const t = await (await request.get('/robots.txt')).text();
  expect(t).toContain('Sitemap: https://www.musaprive.net/sitemap.xml');
  expect(t).toContain('Disallow: /api/');
});

test('@seo sitemaps XML e TXT válidos', async ({ request }) => {
  const idx = await (await request.get('/sitemap.xml')).text();
  expect(idx).toContain('<sitemapindex');
  const pg = await (await request.get('/sitemap-paginas.xml')).text();
  expect((pg.match(/<loc>/g) || []).length).toBeGreaterThanOrEqual(50);
  const txt = await (await request.get('/sitemap.txt')).text();
  expect(txt.trim().split('\n').length).toBeGreaterThanOrEqual(50);
});

test('@seo chave do IndexNow (Bing) publicada', async ({ request }) => {
  const r = await request.get(`/${INDEXNOW_KEY}.txt`);
  expect(r.status()).toBe(200);
  expect((await r.text()).trim()).toBe(INDEXNOW_KEY);
});

test('@seo manifest, favicon e imagem de compartilhamento', async ({ request }) => {
  for (const f of ['/manifest.webmanifest', '/favicon.ico', '/og-image.jpg', '/brand/logo.webp', '/brand/hero.webp']) {
    expect((await request.get(f)).status(), f).toBe(200);
  }
});

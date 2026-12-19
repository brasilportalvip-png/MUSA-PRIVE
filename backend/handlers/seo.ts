import fs from 'fs';
import path from 'path';
import { getDb } from '../firebase.js';
import { Req, Res, getHeader, siteUrl } from '../http.js';
import { isProfilePublic, toMillis, PLANS, normalizePlanId } from '../../shared/plans.js';
import { ALL_STATIC_PATHS, INDEXNOW_KEY, SITE_NAME } from '../../shared/site.js';
import { upcomingStops, formatStop } from '../../shared/tour.js';
import { fallbackProfileAi } from '../aiText.js';

export function profileUrl(p: { id: string; slug?: string }) {
  const slug = p.slug ? `${p.slug}-` : '';
  return `${siteUrl()}/perfil/${slug}${p.id}`;
}

function esc(s: string) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

// ---------------------------------------------------------------------------
// IndexNow — avisa Bing/Yandex/Seznam/Naver na hora que um anúncio é publicado/renovado
// ---------------------------------------------------------------------------
export async function pingIndexNow(urls: string[], wait = false) {
  if (!urls.length || process.env.INDEXNOW_DISABLED === 'true') return;
  const host = new URL(siteUrl()).host;
  const p = fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${siteUrl()}/${INDEXNOW_KEY}.txt`, urlList: urls.slice(0, 10000) }),
  }).catch((e) => console.warn('[indexnow]', e?.message));
  if (wait) await p;
}

async function publicProfiles() {
  const snap = await getDb().collection('profiles').where('status', '==', 'active').get();
  const now = Date.now();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })).filter((p) => isProfilePublic(p, now));
}

export async function allPublicUrls(): Promise<string[]> {
  const base = siteUrl();
  const profiles = await publicProfiles();
  let posts: string[] = [];
  try {
    const { postUrls } = await import('./growth.js');
    posts = (await postUrls()).map((u) => u.loc);
  } catch { /* sem posts ainda */ }
  return [...ALL_STATIC_PATHS.map((p) => base + (p.path === '/' ? '/' : p.path)), ...profiles.map((p) => profileUrl(p)), ...posts];
}

// ---------------------------------------------------------------------------
// Sitemap dinâmico dos perfis (com imagens)
// ---------------------------------------------------------------------------
export async function sitemapProfiles(_req: Req, res: Res) {
  let profiles: any[] = [];
  try { profiles = await publicProfiles(); } catch (e) { console.warn('[sitemap]', e); }
  profiles.sort((a, b) => normalizePlanId(a.planId) === normalizePlanId(b.planId) ? 0 : PLANS[normalizePlanId(a.planId)].priority - PLANS[normalizePlanId(b.planId)].priority);
  const items = profiles.map((p) => {
    const lm = toMillis(p.updatedAt) || toMillis(p.createdAt) || Date.now();
    const imgs = (p.images || []).slice(0, 5).map((u: string) =>
      `<image:image><image:loc>${esc(u)}</image:loc><image:title>${esc(`${p.name} - acompanhante em ${p.city || p.location}`)}</image:title></image:image>`).join('');
    const prio = { elite_seo: '0.9', vip: '0.8', turbo: '0.7', free: '0.6' }[normalizePlanId(p.planId)];
    return `<url><loc>${esc(profileUrl(p))}</loc><lastmod>${new Date(lm).toISOString()}</lastmod><changefreq>daily</changefreq><priority>${prio}</priority>${imgs}</url>`;
  }).join('');
  // Posts diários do blog "Novidades da Musa"
  let posts = '';
  try {
    const { postUrls } = await import('./growth.js');
    posts = (await postUrls()).map((u) => `<url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority>${u.image ? `<image:image><image:loc>${esc(u.image.url)}</image:loc><image:title>${esc(u.image.title)}</image:title></image:image>` : ''}</url>`).join('');
  } catch (e) { console.warn('[sitemap posts]', e); }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
  return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${items}${posts}</urlset>`);
}

export async function sitemapProfilesTxt(_req: Req, res: Res) {
  let urls: string[] = [];
  try { urls = await allPublicUrls(); } catch { urls = ALL_STATIC_PATHS.map((p) => siteUrl() + p.path); }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=900');
  return res.status(200).send(urls.join('\n') + '\n');
}

// ---------------------------------------------------------------------------
// Página de perfil com SEO no servidor (título, descrição, Open Graph, JSON-LD)
// ---------------------------------------------------------------------------
let shellCache: { html: string; at: number } | null = null;

async function getShell(req: Req): Promise<string> {
  if (shellCache && Date.now() - shellCache.at < 5 * 60 * 1000) return shellCache.html;
  const local = path.join(process.cwd(), 'dist', 'index.html');
  let html = '';
  if (fs.existsSync(local)) html = fs.readFileSync(local, 'utf8');
  if (!html) {
    const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
    const origin = host ? `https://${host}` : siteUrl();
    html = await fetch(`${origin}/index.html`, { headers: { 'x-musa-shell': '1' } }).then((r) => r.text()).catch(() => '');
  }
  if (!html) html = '<!doctype html><html lang="pt-BR"><head><!--SEO_HEAD_START--><!--SEO_HEAD_END--></head><body><div id="root"><!--SSR--></div></body></html>';
  shellCache = { html, at: Date.now() };
  return html;
}

export async function renderProfile(req: Req, res: Res) {
  const url = new URL(req.url || '/', 'http://x');
  const last = url.pathname.split('/').filter(Boolean).pop() || '';
  const id = last.split('-').pop() || '';
  const shell = await getShell(req);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  let p: any = null;
  if (/^[A-Za-z0-9_]{6,64}$/.test(id)) {
    try {
      const snap = await getDb().collection('profiles').doc(id).get();
      if (snap.exists) p = { id: snap.id, ...snap.data() };
    } catch (e) { console.warn('[perfil]', e); }
  }

  if (!p || !isProfilePublic(p, Date.now())) {
    const head = `<title>Anúncio indisponível | ${SITE_NAME}</title><meta name="robots" content="noindex, follow"><meta name="description" content="Este anúncio expirou ou foi removido. Veja outras acompanhantes verificadas na Musa Privé.">`;
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.status(404).send(injectHead(shell, head, `<main style="padding:40px;text-align:center;color:#fff"><h1>Anúncio indisponível</h1><p>Este perfil expirou ou foi removido.</p><a href="/" style="color:#D4AF37">Ver acompanhantes disponíveis</a></main>`));
  }

  const city = p.city || String(p.location || '').split(',')[0];
  const cityUf = p.uf ? `${city} - ${p.uf}` : city;
  const canonical = profileUrl(p);
  // Musa IA: textos de SEO gerados para este anúncio (ou o texto-modelo, se a IA ainda não rodou)
  const ai: any = p.ai?.seoTitle ? p.ai : fallbackProfileAi(p, Date.now());
  const title = String(ai.seoTitle || `${p.name}, acompanhante em ${cityUf} | ${SITE_NAME}`).slice(0, 65);
  const plain = String(p.description || '').replace(/\s+/g, ' ').trim();
  const desc = String(ai.seoDescription || `${p.name}, ${p.age} anos, acompanhante em ${cityUf}. ${plain}`).slice(0, 160);
  const img = p.image || (p.images || [])[0] || `${siteUrl()}/og-image.jpg`;
  const pitch: string[] = Array.isArray(ai.pitch) ? ai.pitch : [];
  const faq: { q: string; a: string }[] = Array.isArray(ai.faq) ? ai.faq : [];
  const stops = upcomingStops(p, Date.now()).map(formatStop);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: canonical,
    name: title,
    dateModified: new Date(toMillis(p.updatedAt) || Date.now()).toISOString(),
    mainEntity: {
      '@type': 'Person',
      name: p.name,
      description: (pitch.join(' ') || plain).slice(0, 300),
      image: (p.images || [img]).slice(0, 5),
      address: { '@type': 'PostalAddress', addressLocality: city, addressRegion: p.uf || undefined, addressCountry: 'BR' },
    },
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: siteUrl() + '/' },
        ...(p.citySlug ? [{ '@type': 'ListItem', position: 2, name: `Acompanhantes em ${city}`, item: `${siteUrl()}/acompanhantes/${p.citySlug}` }] : []),
        { '@type': 'ListItem', position: p.citySlug ? 3 : 2, name: p.name, item: canonical },
      ],
    },
  };
  const faqLd = faq.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) } : null;
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    `<link rel="canonical" href="${esc(canonical)}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large">`,
    `<meta name="rating" content="adult">`,
    ...(Array.isArray(ai.keywords) && ai.keywords.length ? [`<meta name="keywords" content="${esc(ai.keywords.slice(0, 15).join(', '))}">`] : []),
    `<meta property="og:type" content="profile">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:locale" content="pt_BR">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${esc(canonical)}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
    ...(faqLd ? [`<script type="application/ld+json">${JSON.stringify(faqLd).replace(/</g, '\\u003c')}</script>`] : []),
  ].join('\n');
  const body = `<main style="padding:24px;color:#eee;font-family:sans-serif"><nav><a href="/">Início</a>${p.citySlug ? ` › <a href="/acompanhantes/${esc(p.citySlug)}">Acompanhantes em ${esc(city)}</a>` : ''}</nav><h1>${esc(p.name)} — acompanhante em ${esc(cityUf)}</h1>${ai.headline ? `<p><strong>${esc(ai.headline)}</strong></p>` : ''}<p>${esc(p.age)} anos · ${esc(p.neighborhood ? `${p.neighborhood}, ` : '')}${esc(cityUf)}</p><img src="${esc(img)}" alt="${esc(`${p.name}, acompanhante em ${cityUf}`)}" width="400" loading="eager">${pitch.map((t) => `<p>${esc(t)}</p>`).join('')}${plain ? `<p>${esc(plain)}</p>` : ''}${stops.length ? `<h2>Agenda de turnê</h2><ul>${stops.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}${faq.length ? `<h2>Perguntas frequentes</h2>${faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}` : ''}<p><a href="/novidades">Novidades da Musa</a></p></main>`;
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(injectHead(shell, head, body));
}

function injectHead(shell: string, head: string, body: string) {
  let html = shell;
  if (html.includes('<!--SEO_HEAD_START-->')) {
    html = html.replace(/<!--SEO_HEAD_START-->[\s\S]*?<!--SEO_HEAD_END-->/, `<!--SEO_HEAD_START-->${head}<!--SEO_HEAD_END-->`);
  } else {
    html = html.replace(/<title>[\s\S]*?<\/title>/, '').replace('</head>', `${head}</head>`);
  }
  return html.replace(/<div id="root">[\s\S]*?<!--\/SSR-->/, `<div id="root">${body}<!--/SSR-->`).replace('<!--SSR-->', body);
}

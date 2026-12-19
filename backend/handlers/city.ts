import fs from 'fs';
import path from 'path';
import { Req, Res, getHeader, siteUrl } from '../http.js';
import { CITY_BY_SLUG } from '../../shared/cities.js';
import { todayBR } from '../../shared/tour.js';
import { normalizePlanId } from '../../shared/plans.js';
import { loadPublicProfiles } from './growth.js';

/**
 * Página de cidade (/acompanhantes/{cidade}) com os perfis JÁ no HTML.
 * O texto de SEO vem do modelo estático /seo/cidades/{cidade} (gerado no build) e o servidor
 * coloca os cartões das musas da cidade no lugar de "Carregando perfis...". O script da página
 * continua atualizando a lista no navegador.
 */
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const ORDER: Record<string, number> = { elite_seo: 1, vip: 2, turbo: 3, free: 4 };

export function cityProfiles(all: any[], slug: string, nowMs: number): any[] {
  const day = todayBR(nowMs);
  const touringHere = (p: any) => (p.tour || []).some((s: any) => s && s.citySlug === slug && s.from <= day && day <= s.to);
  return all
    .filter((p) => p && p.name && (p.status === undefined || p.status === 'active') && (!p.expiresAt || p.expiresAt > nowMs) && p.online !== false && (p.citySlug === slug || touringHere(p)))
    .sort((a, b) => {
      const av = a.availableUntil && a.availableUntil > nowMs ? 0 : 1;
      const bv = b.availableUntil && b.availableUntil > nowMs ? 0 : 1;
      return (ORDER[normalizePlanId(a.planId)] || 5) - (ORDER[normalizePlanId(b.planId)] || 5) || av - bv;
    });
}

export function cityCardsHtml(list: any[], slug: string, cityName: string, nowMs: number): string {
  if (!list.length) return `<p class="empty">Novas musas chegando em ${esc(cityName)}. <a href="/?anunciar=1">Seja a primeira a anunciar aqui — 45 dias grátis e mudança de cidade grátis</a>.</p>`;
  return list.map((p) => {
    const plan = normalizePlanId(p.planId);
    let badge = plan === 'elite_seo' ? '<span class="b gold">Elite</span>' : plan === 'vip' ? '<span class="b pink">VIP</span>' : plan === 'turbo' ? '<span class="b orange">Turbo</span>' : '';
    if (p.availableUntil && p.availableUntil > nowMs) badge += ' <span class="b" style="background:#10b981;color:#000">Disponível agora</span>';
    if (p.citySlug !== slug) badge += ' <span class="b" style="background:#7c3aed">Em turnê</span>';
    const img = p.image || (p.images || [])[0] || '/og-image.jpg';
    const href = `/perfil/${p.slug ? `${p.slug}-` : ''}${p.id}`;
    return `<a class="card" href="${esc(href)}"><img loading="lazy" src="${esc(img)}" alt="${esc(`${p.name}, acompanhante em ${cityName}`)}"><span class="i">${badge}<strong>${esc(p.name)}${p.age ? `, ${esc(p.age)}` : ''}</strong><small>${esc(p.neighborhood || '')}</small></span></a>`;
  }).join('');
}

/** Troca o "Carregando perfis..." do modelo pelos cartões (só dentro do bloco da lista). */
export function injectCityProfiles(template: string, cardsHtml: string): string {
  return template.replace(/(<div id="perfis-cidade"[^>]*>)<p class="empty">Carregando perfis[^<]*<\/p>(<\/div>)/, (_m, open, close) => `${open}${cardsHtml}${close}`);
}

const cache = new Map<string, { html: string; at: number }>();

export async function renderCity(req: Req, res: Res) {
  const u = new URL(req.url || '/', 'http://x');
  const slug = (u.searchParams.get('__path') || u.pathname).replace(/^\/?acompanhantes\//, '').replace(/\/+$/, '').replace(/[^a-z0-9-]/g, '');
  const city = CITY_BY_SLUG[slug];
  if (!city) {
    res.setHeader('Location', '/acompanhantes');
    return res.status(301).end();
  }
  let template = cache.get(slug);
  if (!template || Date.now() - template.at > 10 * 60_000) {
    const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
    const origin = host ? `https://${host}` : siteUrl();
    const local = [path.join(process.cwd(), 'dist', 'seo', 'cidades', `${slug}.html`), path.join(process.cwd(), 'public', 'seo', 'cidades', `${slug}.html`)].find((f) => fs.existsSync(f));
    const html = local ? fs.readFileSync(local, 'utf8')
      : await fetch(`${origin}/seo/cidades/${slug}`, { headers: { 'x-musa-shell': '1' } }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
    if (!html.includes('id="perfis-cidade"')) {
      // Modelo indisponível: manda para a vitrine da cidade (nunca página quebrada)
      res.setHeader('Location', `/?cidade=${slug}#vitrine`);
      return res.status(302).end();
    }
    template = { html, at: Date.now() };
    cache.set(slug, template);
  }
  const now = Date.now();
  let out = template.html;
  try {
    const list = cityProfiles(await loadPublicProfiles(), slug, now);
    out = injectCityProfiles(out, cityCardsHtml(list, slug, city.name, now));
  } catch (e) {
    console.warn('[cidade] perfis', e);
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900');
  return res.status(200).send(out);
}

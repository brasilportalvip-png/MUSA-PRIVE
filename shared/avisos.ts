/** Avisos da vitrine (selo do topo e pop-up): só dizem o que é verdade no momento. */
import { matchCity } from './cities.js';
import { servesCity } from './tour.js';
import { TIMEZONE, toMillis, DAY_MS } from './plans.js';

const dia = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date(ms));

/** "3 musas online agora", ou null quando não há nenhuma. */
export function avisoOnline(profiles: any[]): string | null {
  const n = profiles.filter((p) => p.online !== false).length;
  return n ? `${n} ${n === 1 ? 'musa' : 'musas'} online agora` : null;
}

/** Aviso de musas novas (últimos 7 dias, o mesmo prazo do filtro "Novas musas"), ou null quando não há. */
export function avisoNovas(profiles: any[], now: number, city?: { slug: string; name: string } | null): string | null {
  const novas = profiles.filter((p) => { const t = toMillis(p.createdAt); return t != null && t <= now && now - t < 7 * DAY_MS; });
  if (!novas.length) return null;
  if (city && novas.some((p) => (p.citySlug || matchCity(p.location || '')?.slug) === city.slug || servesCity(p, city.slug, now))) return `Novas musas em ${city.name}`;
  return novas.some((p) => dia(toMillis(p.createdAt)!) === dia(now)) ? 'Novas musas chegaram hoje' : 'Novas musas nesta semana';
}

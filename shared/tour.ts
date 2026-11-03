/**
 * Agenda de turnê e "Disponível agora".
 * - Turnê: a anunciante informa em quais cidades estará e em quais datas (grátis, quantas vezes quiser).
 *   Enquanto a data de hoje estiver dentro de uma parada, o perfil aparece também naquela cidade.
 * - Disponível agora: a anunciante liga por algumas horas; depois desliga sozinho.
 */
import { CITY_BY_SLUG } from './cities.js';

export interface TourStop {
  citySlug: string;
  city: string;
  uf: string;
  /** AAAA-MM-DD (horário de Brasília) */
  from: string;
  to: string;
}

export const MAX_TOUR_STOPS = 6;
export const MAX_STOP_DAYS = 60;
export const MAX_AHEAD_DAYS = 180;
export const AVAILABLE_HOURS = [2, 4, 8, 12] as const;

const DAY = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Data de hoje (AAAA-MM-DD) no fuso de Brasília. */
export function todayBR(nowMs: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(nowMs));
}

function dayNumber(iso: string): number {
  return Math.round(Date.parse(`${iso}T12:00:00Z`) / DAY);
}

/** Limpa e valida a agenda enviada pelo formulário. Paradas inválidas ou já encerradas são descartadas. */
export function normalizeTour(raw: unknown, nowMs: number): TourStop[] {
  if (!Array.isArray(raw)) return [];
  const today = dayNumber(todayBR(nowMs));
  const out: TourStop[] = [];
  for (const item of raw.slice(0, MAX_TOUR_STOPS * 2)) {
    const slug = String((item as any)?.citySlug || '');
    const city = CITY_BY_SLUG[slug];
    const from = String((item as any)?.from || '');
    const to = String((item as any)?.to || '');
    if (!city || !ISO.test(from) || !ISO.test(to)) continue;
    const f = dayNumber(from);
    const t = dayNumber(to);
    if (!Number.isFinite(f) || !Number.isFinite(t) || t < f) continue;
    if (t < today || f > today + MAX_AHEAD_DAYS || t - f > MAX_STOP_DAYS) continue;
    out.push({ citySlug: city.slug, city: city.name, uf: city.uf, from, to });
  }
  out.sort((a, b) => a.from.localeCompare(b.from));
  return out.slice(0, MAX_TOUR_STOPS);
}

/** Parada da turnê que está acontecendo hoje (ou null). */
export function activeStop(p: { tour?: TourStop[] | null }, nowMs: number): TourStop | null {
  const today = todayBR(nowMs);
  return (p.tour || []).find((s) => s && s.from <= today && today <= s.to) || null;
}

/** Próximas paradas (a partir de hoje). */
export function upcomingStops(p: { tour?: TourStop[] | null }, nowMs: number): TourStop[] {
  const today = todayBR(nowMs);
  return (p.tour || []).filter((s) => s && s.to >= today);
}

/** O perfil atende nesta cidade hoje? (cidade de origem ou parada ativa da turnê) */
export function servesCity(p: { citySlug?: string; tour?: TourStop[] | null }, citySlug: string, nowMs: number): boolean {
  if (p.citySlug === citySlug) return true;
  return activeStop(p, nowMs)?.citySlug === citySlug;
}

/** Cidade onde o perfil está hoje (turnê tem prioridade sobre a cidade de origem). */
export function currentCitySlug(p: { citySlug?: string; tour?: TourStop[] | null }, nowMs: number): string | undefined {
  return activeStop(p, nowMs)?.citySlug || p.citySlug;
}

function ms(v: any): number | null {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  if (typeof v?.toMillis === 'function') return v.toMillis();
  if (typeof v?.seconds === 'number') return v.seconds * 1000;
  if (typeof v?._seconds === 'number') return v._seconds * 1000;
  const t = Date.parse(String(v));
  return Number.isNaN(t) ? null : t;
}

/** "Disponível agora" ligado e ainda dentro do horário escolhido. */
export function isAvailableNow(p: { availableUntil?: any; online?: boolean }, nowMs: number): boolean {
  if (p.online === false) return false;
  const until = ms(p.availableUntil);
  return !!until && until > nowMs;
}

/** Destaque ganho por indicação ainda valendo. */
export function isBoosted(p: { boostUntil?: any }, nowMs: number): boolean {
  const until = ms(p.boostUntil);
  return !!until && until > nowMs;
}

export function formatStop(s: TourStop): string {
  const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  return s.from === s.to ? `${s.city} - ${s.uf} em ${br(s.from)}` : `${s.city} - ${s.uf} de ${br(s.from)} a ${br(s.to)}`;
}

/**
 * Fonte única de verdade dos planos da Musa Privé.
 * Usado pelo front-end (vitrine/preços) e pelo back-end (pagamento, webhook, expiração).
 * Qualquer alteração de preço ou duração deve ser feita SOMENTE aqui.
 */

export type PlanId = 'free' | 'turbo' | 'vip' | 'elite_seo';

export interface PlanDef {
  id: PlanId;
  name: string;
  short: string;
  /** Preço em reais (número) — usado no checkout e na validação do webhook */
  price: number;
  /** Dias adicionados ao prazo do anúncio */
  days: number;
  /** Ordem na vitrine: 1 = topo */
  priority: number;
  tagline: string;
  benefits: string[];
  popular?: boolean;
}

export const TRIAL_DAYS = 45;
/** (Antigo) horas de carência. Hoje o anúncio vencido só fica escondido, nunca é apagado sozinho. */
export const DEFAULT_GRACE_HOURS = 72;
export const TIMEZONE = 'America/Sao_Paulo';
export const DAY_MS = 24 * 60 * 60 * 1000;

export const PLANS: Record<PlanId, PlanDef> = {
  elite_seo: {
    id: 'elite_seo',
    name: 'PLANO ELITE SEO',
    short: 'Elite SEO',
    price: 52,
    days: 30,
    priority: 1,
    tagline: 'MÁXIMA VISIBILIDADE',
    popular: true,
    benefits: [
      '+30 dias somados ao seu prazo',
      'Topo absoluto da vitrine',
      'Selo dourado Elite + verificação prioritária',
      'Prioridade total nas buscas',
      'Página própria otimizada para o Google',
      'Destaque nas páginas de cidade',
      'Até 100% mais visualizações',
    ],
  },
  vip: {
    id: 'vip',
    name: 'PLANO VIP',
    short: 'VIP',
    price: 45,
    days: 30,
    priority: 2,
    tagline: 'MAIS CONFIANÇA',
    benefits: [
      '+30 dias somados ao seu prazo',
      'Vitrine VIP logo abaixo da Elite',
      'Selo VIP + verificação prioritária',
      'Maior taxa de contato no WhatsApp',
      'Até 75% mais visualizações',
    ],
  },
  turbo: {
    id: 'turbo',
    name: 'PLANO TURBO',
    short: 'Turbo',
    price: 39,
    days: 30,
    priority: 3,
    tagline: 'MAIS VISIBILIDADE',
    benefits: [
      '+30 dias somados ao seu prazo',
      'Vitrine Turbo com símbolo de destaque',
      'Prioridade sobre perfis gratuitos',
      'Até 50% mais visualizações',
    ],
  },
  free: {
    id: 'free',
    name: 'PLANO FREE',
    short: 'Free',
    price: 0,
    days: TRIAL_DAYS,
    priority: 4,
    tagline: 'TESTE GRÁTIS DE 45 DIAS',
    benefits: [
      '45 dias grátis (uma única vez por pessoa)',
      '1 anúncio ativo por conta',
      'WhatsApp e fotos liberados',
      'Aparece nas buscas normais',
      'Ao vencer: o anúncio sai do ar até você contratar um plano (fotos ficam guardadas)',
    ],
  },
};

export const PLAN_ORDER: PlanId[] = ['elite_seo', 'vip', 'turbo', 'free'];
export const PAID_PLANS: PlanId[] = ['elite_seo', 'vip', 'turbo'];

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === 'string' && v in PLANS;
}

/** Converte valores legados (planType antigo) para o id de plano novo. */
export function normalizePlanId(raw: unknown): PlanId {
  if (isPlanId(raw)) return raw;
  const s = String(raw || '').toUpperCase();
  if (s.includes('ELITE') || s.includes('DIAMANTE PLUS')) return 'elite_seo';
  if (s.includes('VIP') || s.includes('DIAMANTE')) return 'vip';
  if (s.includes('TURBO')) return 'turbo';
  return 'free';
}

/**
 * Novo vencimento após contratar um plano: os dias do plano são SOMADOS
 * ao que ainda resta (se ainda estiver válido) ou contados a partir de agora.
 */
export function extendExpiry(currentExpiryMs: number | null | undefined, nowMs: number, days: number): number {
  const base = currentExpiryMs && currentExpiryMs > nowMs ? currentExpiryMs : nowMs;
  return base + days * DAY_MS;
}

export function msRemaining(expiryMs: number | null | undefined, nowMs: number): number {
  if (!expiryMs) return 0;
  return Math.max(0, expiryMs - nowMs);
}

export function splitDuration(ms: number) {
  const totalSec = Math.floor(ms / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}

/** Converte Timestamp do Firestore / Date / número / string em milissegundos. */
export function toMillis(v: any): number | null {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  if (v instanceof Date) return v.getTime();
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.seconds === 'number') return v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6);
  if (typeof v._seconds === 'number') return v._seconds * 1000;
  const t = Date.parse(String(v));
  return Number.isNaN(t) ? null : t;
}

/** Um anúncio é público quando está ativo e dentro do prazo. */
export function isProfilePublic(p: any, nowMs: number): boolean {
  if (!p || !p.name) return false;
  if (p.status && p.status !== 'active') return false;
  if (p.online === false) return false;
  const exp = toMillis(p.expiresAt);
  // Perfis legados ainda não migrados (sem prazo) continuam visíveis até a migração rodar.
  if (exp == null) return true;
  return exp > nowMs;
}

export function formatDateTimeBR(ms: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(ms));
}

export function slugify(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

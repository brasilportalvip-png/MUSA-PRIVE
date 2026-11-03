/** Funções puras de normalização e moderação (sem dependências externas — testáveis). */
import { HttpError } from './http.js';

export function normalizePhone(raw: string): string {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d;
}

export function normalizeEmail(raw: string): string {
  const e = String(raw || '').trim().toLowerCase();
  const [user, domain] = e.split('@');
  if (!domain) return e;
  let u = user.split('+')[0];
  if (domain === 'gmail.com' || domain === 'googlemail.com') u = u.replace(/\./g, '');
  return `${u}@${domain === 'googlemail.com' ? 'gmail.com' : domain}`;
}

// ---------------------------------------------------------------------------
// Moderação de conteúdo
// ---------------------------------------------------------------------------
const FORBIDDEN: { re: RegExp; reason: string }[] = [
  // Proteção absoluta de menores
  { re: /\b(menor(es)? de idade|menor|novinha|ninfeta|lolit|loli\b|colegial|adolescente|teen|crian[cç]a|infantil|(tenho|com|idade:?) 1[0-7] ?anos|pedo)/i, reason: 'Conteúdo que remete a menores de idade é proibido.' },
  // Exploração / tráfico / coerção
  { re: /\b(tr[aá]fico|cafet|rufi[aã]|agenciad|for[cç]ad|escrav|sem documento)/i, reason: 'Conteúdo que indica exploração ou coerção é proibido.' },
  // Drogas
  { re: /\b(coca[ií]na|crack|pino|maconha|ecstasy|\bmd\b|lsd|droga)/i, reason: 'Menção a drogas ilícitas é proibida.' },
  // Violência / terrorismo / armas
  { re: /\b(terror|bomba|explosiv|atentado|arma de fogo|pistola|fuzil|sequestr)/i, reason: 'Conteúdo violento é proibido.' },
  // Golpes
  { re: /\b(pix antecipado|pague antes|sinal antecipado|dep[oó]sito antecipado)/i, reason: 'Pedidos de pagamento antecipado são proibidos (proteção contra golpes).' },
];

export function moderate(...texts: string[]): void {
  const all = texts.filter(Boolean).join(' \n ');
  for (const rule of FORBIDDEN) {
    if (rule.re.test(all)) throw new HttpError(422, rule.reason, 'MODERATION');
  }
}

/** Remove HTML, caracteres de controle e espaços excessivos. */
export function clean(s: unknown, max: number): string {
  return String(s ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028-\u202E]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .slice(0, max);
}

/** Descrições não podem conter links externos nem contatos fora do campo próprio. */
export function stripContacts(s: string): string {
  return s
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\bwww\.\S+/gi, '')
    .replace(/\b\S+@\S+\.\S+\b/g, '');
}


/** Remove campos undefined (o Firestore recusa undefined) — mantém null, Timestamps e sentinelas. */
export function stripUndefined<T>(v: T): T {
  if (Array.isArray(v)) return v.filter((x) => x !== undefined).map((x) => stripUndefined(x)) as any;
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    const out: any = {};
    for (const [k, x] of Object.entries(v as any)) if (x !== undefined) out[k] = stripUndefined(x);
    return out;
  }
  return v;
}

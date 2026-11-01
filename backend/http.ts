import type { IncomingMessage, ServerResponse } from 'http';

/** Interface mínima compatível com Express e com as funções da Vercel. */
export interface Req extends IncomingMessage {
  body?: any;
  query?: Record<string, any>;
}
export interface Res extends ServerResponse {
  status: (code: number) => Res;
  json: (body: any) => any;
  send: (body: any) => any;
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export function getIp(req: Req): string {
  const h = req.headers;
  const fwd = (h['x-real-ip'] as string) || (h['x-forwarded-for'] as string) || (h['cf-connecting-ip'] as string) || '';
  const ip = fwd.split(',')[0].trim() || req.socket?.remoteAddress || '0.0.0.0';
  return ip.replace(/^::ffff:/, '');
}

export function getHeader(req: Req, name: string): string {
  const v = req.headers[name.toLowerCase()];
  return Array.isArray(v) ? v[0] : v || '';
}

export function allowedOrigins(): string[] {
  const env = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return [
    'https://www.musaprive.net',
    'https://musaprive.net',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    ...env,
  ];
}

/** CORS restrito às origens oficiais + cabeçalhos de segurança da API. */
export function applyApiHeaders(req: Req, res: Res) {
  const origin = getHeader(req, 'origin');
  const allowed = allowedOrigins();
  const vercelPreview = /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin) && process.env.ALLOW_VERCEL_PREVIEWS === 'true';
  if (origin && (allowed.includes(origin) || vercelPreview)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Device-Id, X-Fp');
  res.setHeader('Access-Control-Max-Age', '600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
}

/** Bloqueia POSTs vindos de outros sites (CSRF) quando o navegador informa a origem. */
export function assertSameOrigin(req: Req) {
  const origin = getHeader(req, 'origin');
  if (!origin) return; // chamadas servidor-a-servidor (webhook/cron) não enviam Origin
  const ok =
    allowedOrigins().includes(origin) ||
    (process.env.ALLOW_VERCEL_PREVIEWS === 'true' && /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin));
  if (!ok) throw new HttpError(403, 'Origem não autorizada.', 'BAD_ORIGIN');
}

export async function readJsonBody(req: Req, maxBytes = 200_000): Promise<any> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (req.body.length > maxBytes) throw new HttpError(413, 'Requisição muito grande.');
      try { return JSON.parse(req.body); } catch { throw new HttpError(400, 'JSON inválido.'); }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > maxBytes) throw new HttpError(413, 'Requisição muito grande.');
      try { return JSON.parse(req.body.toString('utf8')); } catch { throw new HttpError(400, 'JSON inválido.'); }
    }
    return req.body;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as any) {
    size += chunk.length;
    if (size > maxBytes) throw new HttpError(413, 'Requisição muito grande.');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new HttpError(400, 'JSON inválido.'); }
}

export function getQuery(req: Req): URLSearchParams {
  const url = new URL(req.url || '/', 'http://x');
  return url.searchParams;
}

export function siteUrl(): string {
  return (process.env.SITE_URL || 'https://www.musaprive.net').replace(/\/$/, '');
}

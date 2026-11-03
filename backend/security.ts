import crypto from 'crypto';
import { getAdmin, getDb, FieldValue } from './firebase.js';
import { HttpError, Req, getHeader, getIp } from './http.js';
export { normalizePhone, normalizeEmail, moderate, clean, stripContacts, stripUndefined } from './sanitize.js';
import { stripUndefined } from './sanitize.js';

// ---------------------------------------------------------------------------
// Hash com sal: dados sensíveis (IP, telefone, aparelho) nunca são gravados em texto puro.
// ---------------------------------------------------------------------------
export function hash(kind: string, value: string): string {
  const salt = process.env.HASH_SALT || 'musa-prive-default-salt-troque-em-producao';
  return crypto.createHash('sha256').update(`${salt}|${kind}|${value}`).digest('hex').slice(0, 48);
}

// ---------------------------------------------------------------------------
// Rate limit em duas camadas: memória (rajadas na mesma instância) + Firestore (global).
// ---------------------------------------------------------------------------
const mem = new Map<string, { n: number; reset: number }>();

function memHit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const cur = mem.get(key);
  if (!cur || cur.reset < now) {
    mem.set(key, { n: 1, reset: now + windowMs });
    if (mem.size > 5000) for (const [k, v] of mem) if (v.reset < now) mem.delete(k);
    return true;
  }
  cur.n++;
  return cur.n <= limit;
}

export async function rateLimit(action: string, identity: string, limit: number, windowSec: number) {
  const key = hash('rl', `${action}:${identity}`);
  if (!memHit(key, limit, windowSec * 1000)) {
    throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.', 'RATE_LIMIT');
  }
  try {
    const db = getDb();
    const ref = db.collection('ratelimits').doc(key);
    const allowed = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const now = Date.now();
      const d = snap.exists ? (snap.data() as any) : null;
      if (!d || d.reset < now) {
        tx.set(ref, { n: 1, reset: now + windowSec * 1000, action, expireAt: new Date(now + windowSec * 1000 + 86400000) });
        return true;
      }
      if (d.n >= limit) return false;
      tx.update(ref, { n: FieldValue.increment(1) });
      return true;
    });
    if (!allowed) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.', 'RATE_LIMIT');
  } catch (e) {
    if (e instanceof HttpError) throw e;
    console.warn('[rateLimit] Firestore indisponível, mantendo apenas limite em memória');
  }
}

// ---------------------------------------------------------------------------
// Autenticação
// ---------------------------------------------------------------------------
export interface AuthedUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

export async function requireUser(req: Req, opts: { requireVerified?: boolean } = {}): Promise<AuthedUser> {
  const authz = getHeader(req, 'authorization');
  const token = authz.startsWith('Bearer ') ? authz.slice(7) : '';
  if (!token) throw new HttpError(401, 'Faça login para continuar.', 'NO_TOKEN');
  let decoded: any;
  try {
    decoded = await getAdmin().auth().verifyIdToken(token, true);
  } catch {
    throw new HttpError(401, 'Sessão expirada. Entre novamente.', 'BAD_TOKEN');
  }
  const db = getDb();
  const userSnap = await db.collection('users').doc(decoded.uid).get();
  const userDoc: any = userSnap.exists ? userSnap.data() : {};
  if (userDoc?.banned) throw new HttpError(403, 'Conta bloqueada por violação dos Termos de Uso.', 'BANNED');

  const email = (decoded.email || '').toLowerCase();
  const verified = !!decoded.email_verified;
  // Bootstrap de admin: só vale com e-mail VERIFICADO (impede alguém registrar o e-mail antes).
  const bootstrapAdmin = verified && adminEmails().includes(email);
  if (bootstrapAdmin && userDoc?.admin !== true) {
    await db.collection('users').doc(decoded.uid).set({ admin: true }, { merge: true });
  }
  const isAdmin = userDoc?.admin === true || bootstrapAdmin;

  const mustVerify = opts.requireVerified && process.env.REQUIRE_EMAIL_VERIFIED !== 'false';
  if (mustVerify && !verified && !isAdmin) {
    throw new HttpError(403, 'Confirme seu e-mail (verifique sua caixa de entrada) antes de continuar.', 'EMAIL_NOT_VERIFIED');
  }
  return { uid: decoded.uid, email, emailVerified: verified, isAdmin };
}

export async function requireAdmin(req: Req): Promise<AuthedUser> {
  const u = await requireUser(req);
  if (!u.isAdmin) throw new HttpError(403, 'Acesso restrito à administração.', 'NOT_ADMIN');
  return u;
}

// ---------------------------------------------------------------------------
// Bloqueios (ban) por telefone / aparelho / IP
// ---------------------------------------------------------------------------
export async function assertNotBanned(keys: { kind: string; value: string }[]) {
  const db = getDb();
  const refs = keys.filter((k) => k.value).map((k) => db.collection('bans').doc(hash(k.kind, k.value)));
  if (!refs.length) return;
  const snaps = await db.getAll(...refs);
  if (snaps.some((s) => s.exists)) {
    throw new HttpError(403, 'Cadastro bloqueado. Em caso de dúvida fale com o suporte.', 'BANNED');
  }
}

// ---------------------------------------------------------------------------
// Anti-bot (Cloudflare Turnstile opcional) + honeypot
// ---------------------------------------------------------------------------
export async function verifyHuman(req: Req, body: any) {
  if (body?.website || body?.company) throw new HttpError(400, 'Requisição inválida.', 'HONEYPOT');
  if (typeof body?.formStartedAt === 'number' && Date.now() - body.formStartedAt < 2500) {
    throw new HttpError(400, 'Envio rápido demais. Tente novamente.', 'TOO_FAST');
  }
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return;
  const token = body?.turnstileToken;
  if (!token) throw new HttpError(400, 'Confirme que você não é um robô.', 'CAPTCHA');
  const form = new URLSearchParams({ secret, response: token, remoteip: getIp(req) });
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const data: any = await r.json().catch(() => ({}));
  if (!data.success) throw new HttpError(400, 'Verificação anti-robô falhou. Recarregue a página.', 'CAPTCHA');
}

export async function audit(actor: string, action: string, target: string, details: any = {}) {
  try {
    await getDb().collection('auditlog').add({ actor, action, target, details: stripUndefined(details ?? {}), at: FieldValue.serverTimestamp() });
  } catch (e) {
    console.warn('[audit] falhou', e);
  }
}

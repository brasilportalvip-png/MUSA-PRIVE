import crypto from 'crypto';
import { getDb, Timestamp, FieldValue } from '../firebase.js';
import { HttpError, Req, Res, getHeader } from '../http.js';
import { requireAdmin, hash, normalizePhone, audit } from '../security.js';
import { PLANS, TRIAL_DAYS, DAY_MS, normalizePlanId, toMillis, slugify } from '../../shared/plans.js';
import { matchCity } from '../../shared/cities.js';
import { runGrowth } from './growth.js';

function isCronCall(req: Req): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = getHeader(req, 'authorization');
  const want = `Bearer ${secret}`;
  return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

/**
 * Rotina diária (Vercel Cron) — também pode ser disparada pelo painel admin.
 * 1) MIGRAÇÃO: perfis antigos (sem prazo) ganham 45 dias a partir da data da migração.
 * 2) VENCIMENTO: perfis com prazo vencido ficam ocultos (status "expired"), com fotos e vídeos guardados.
 *    NADA é apagado automaticamente: apagar só pela própria anunciante ou pelo admin.
 * 3) DEVOLUÇÃO (uma vez): anúncios escondidos até RESTORE_CUTOFF voltam ao ar com +45 dias.
 */
export async function runExpiry(req: Req, res: Res) {
  let actor = 'cron';
  if (!isCronCall(req)) {
    const admin = await requireAdmin(req);
    actor = admin.uid;
  }
  const started = Date.now();
  const summary = await expireNow();
  // Marketing diário: post estratégico do site + SEO da IA nos anúncios que ainda não têm
  const growth = await runGrowth(started + 55_000).catch((e: any) => ({ error: e?.message }));
  await audit(actor, 'cron.expire', '-', { ...summary, growth });
  return res.status(200).json({ ok: true, ...summary, growth });
}

/**
 * Até a v2.4 a rotina apagava o anúncio 72h depois de vencer (e "aguardando pagamento" em 7 dias),
 * com as fotos. Os anúncios escondidos até esta data voltam ao ar uma única vez, com +45 dias.
 */
export const RESTORE_CUTOFF = Date.parse('2026-12-23T03:00:00Z'); // 23/12/2026 00:00 (Brasília)

/** Anúncio escondido pela regra antiga que deve voltar ao ar (só uma vez). */
export function shouldRestore(p: any): boolean {
  if (p.restoredV3 || (p.status !== 'expired' && p.status !== 'pending_payment')) return false;
  const hiddenSince = toMillis(p.expiredAt) ?? toMillis(p.createdAt) ?? toMillis(p.expiresAt);
  return hiddenSince != null && hiddenSince < RESTORE_CUTOFF;
}

export async function expireNow(nowMs: number = Date.now(), database?: any) {
  const db = database || getDb();
  const now = nowMs;
  const out = { migrated: 0, expired: 0, restored: 0, deleted: 0, pendingDeleted: 0, warnings: 0, serverNow: new Date(now).toISOString() };

  const all = await db.collection('profiles').get();
  let batch = db.batch();
  let ops = 0;
  const flush = async () => {
    if (ops) await batch.commit();
    batch = db.batch();
    ops = 0;
  };

  for (const doc of all.docs) {
    const p: any = doc.data();

    // 1) Migração dos perfis existentes
    if (!p.migratedV2) {
      const planId = normalizePlanId(p.planId || p.planType || p.plan);
      const phone = normalizePhone(p.phone || '');
      const city = matchCity(p.location || '');
      batch.update(doc.ref, {
        planId,
        planType: PLANS[planId].name,
        isVip: planId !== 'free',
        status: p.status && p.status !== 'active' ? p.status : 'active',
        expiresAt: Timestamp.fromMillis(now + TRIAL_DAYS * DAY_MS),
        phone,
        phoneHash: phone ? hash('phone', phone) : '',
        slug: p.slug || `${slugify(p.name)}-${slugify(city?.name || p.location || '')}`.replace(/-+$/, ''),
        city: city?.name || '',
        uf: city?.uf || '',
        citySlug: city?.slug || '',
        userEmail: FieldValue.delete(), // dado pessoal não pode ficar em documento público
        stats: p.stats || { views: 0, contacts: 0 },
        migratedV2: true,
        migratedAt: FieldValue.serverTimestamp(),
      });
      // Quem já estava na plataforma consumiu o teste grátis
      if (p.userId) batch.set(db.collection('trials').doc(hash('uid', p.userId)), { uid: p.userId, profileId: doc.id, at: FieldValue.serverTimestamp(), migrated: true });
      if (phone) batch.set(db.collection('trials').doc(hash('phone', phone)), { uid: p.userId || '', profileId: doc.id, at: FieldValue.serverTimestamp(), migrated: true });
      ops += 3;
      out.migrated++;
      if (ops >= 400) await flush();
      continue;
    }

    // Devolução única dos anúncios escondidos pela regra antiga
    if (shouldRestore(p)) {
      batch.update(doc.ref, {
        status: 'active',
        expiresAt: Timestamp.fromMillis(now + TRIAL_DAYS * DAY_MS),
        expiredAt: FieldValue.delete(),
        expiryWarned: false,
        restoredV3: true,
        restoredAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      ops++;
      out.restored++;
      if (ops >= 400) await flush();
      continue;
    }

    const exp = toMillis(p.expiresAt);
    if (exp == null) continue;

    // 2) Venceu agora
    if (p.status === 'active' && exp <= now) {
      batch.update(doc.ref, { status: 'expired', expiredAt: Timestamp.fromMillis(now), updatedAt: FieldValue.serverTimestamp() });
      ops++;
      out.expired++;
    }
    // Aviso de vencimento próximo (3 dias)
    else if (p.status === 'active' && exp - now < 3 * DAY_MS && !p.expiryWarned) {
      batch.update(doc.ref, { expiryWarned: true });
      ops++;
      out.warnings++;
    }
    // Vencido ou aguardando pagamento: continua escondido, com as fotos guardadas (nunca apaga sozinho).
    if (ops >= 400) await flush();
  }
  await flush();

  // Limpeza de contadores antigos de rate limit
  const old = await db.collection('ratelimits').where('expireAt', '<', new Date(now)).limit(400).get();
  if (!old.empty) {
    const b = db.batch();
    old.docs.forEach((d) => b.delete(d.ref));
    await b.commit();
  }
  return out;
}

export function assertCronOrAdmin(req: Req) {
  if (!isCronCall(req)) throw new HttpError(401, 'Não autorizado.');
}

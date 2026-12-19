import { getDb, Timestamp, FieldValue, getAdmin } from '../firebase.js';
import { HttpError, Req, Res, readJsonBody, assertSameOrigin } from '../http.js';
import { requireAdmin, audit, hash, clean } from '../security.js';
import { PLANS, isPlanId, DAY_MS, toMillis, extendExpiry } from '../../shared/plans.js';
import { deleteProfileMedia } from './upload.js';
import { expireNow } from './cron.js';
import { pingIndexNow, allPublicUrls } from './seo.js';
import { enrichProfileAi, generateDailyPost, backfillProfileAi, rewardReferral, invalidateVitrine, backfillPostCovers } from './growth.js';

/** Ações administrativas — todas registradas no auditlog. */
export async function adminAction(req: Req, res: Res) {
  assertSameOrigin(req);
  const admin = await requireAdmin(req);
  const body = await readJsonBody(req, 10_000);
  const action = String(body.action || '');
  const db = getDb();
  const id = String(body.profileId || '');
  const profRef = id ? db.collection('profiles').doc(id) : null;
  const getProfile = async () => {
    if (!profRef) throw new HttpError(400, 'profileId obrigatório.');
    const s = await profRef.get();
    if (!s.exists) throw new HttpError(404, 'Anúncio não encontrado.');
    return s.data() as any;
  };

  let result: any = { ok: true };
  switch (action) {
    case 'extend': {
      const p = await getProfile();
      const days = Math.max(-365, Math.min(365, Number(body.days) || 0));
      if (!days) throw new HttpError(400, 'Informe os dias.');
      const now = Date.now();
      const cur = toMillis(p.expiresAt) || now;
      const next = days > 0 ? extendExpiry(cur, now, days) : cur + days * DAY_MS;
      await profRef!.update({
        expiresAt: Timestamp.fromMillis(next),
        status: next > now && (p.status === 'expired' || p.status === 'pending_payment') ? 'active' : p.status,
        expiredAt: next > now ? null : p.expiredAt ?? null,
        updatedAt: FieldValue.serverTimestamp(),
      });
      result.expiresAt = next;
      break;
    }
    case 'setPlan': {
      await getProfile();
      if (!isPlanId(body.planId)) throw new HttpError(400, 'Plano inválido.');
      const plan = PLANS[body.planId as keyof typeof PLANS];
      await profRef!.update({ planId: plan.id, planType: plan.name, isVip: plan.id !== 'free', updatedAt: FieldValue.serverTimestamp() });
      break;
    }
    case 'verify':
      await getProfile();
      await profRef!.update({ verified: !!body.value });
      // Indicação: quem trouxe esta anunciante ganha destaque quando ela é verificada
      if (body.value) result.referralRewarded = await rewardReferral(id).catch(() => false);
      break;
    case 'aiRefresh':
      await getProfile();
      result = { ok: true, ...(await enrichProfileAi(id, { force: true })) };
      break;
    case 'aiBackfill':
      result = { ok: true, ...(await backfillProfileAi(10, Date.now() + 50_000)) };
      break;
    case 'postNow':
      const t0 = Date.now();
      result = await generateDailyPost({ force: !!body.force });
      // Aproveita para colocar capa nos posts antigos que ainda estão sem (sem passar do limite de 60 s da Vercel)
      result.covers = await backfillPostCovers(8, Math.min(t0 + 45_000, Date.now() + 20_000)).catch((e: any) => ({ done: 0, notes: [e?.message || String(e)] }));
      break;
    case 'suspend':
      await getProfile();
      await profRef!.update({ status: 'suspended', suspendedReason: clean(body.reason, 200) || 'moderação' });
      break;
    case 'unsuspend': {
      const p = await getProfile();
      const exp = toMillis(p.expiresAt) || 0;
      await profRef!.update({ status: exp > Date.now() ? 'active' : 'expired', suspendedReason: FieldValue.delete() });
      break;
    }
    case 'delete': {
      const p = await getProfile();
      await deleteProfileMedia(p);
      await profRef!.delete();
      await db.collection('profile_private').doc(id).delete().catch(() => {});
      break;
    }
    case 'ban': {
      const p = await getProfile();
      const priv: any = (await db.collection('profile_private').doc(id).get()).data() || {};
      const b = db.batch();
      const why = clean(body.reason, 200) || 'violação dos termos';
      if (p.phone) b.set(db.collection('bans').doc(hash('phone', p.phone)), { kind: 'phone', profileId: id, reason: why, at: FieldValue.serverTimestamp() });
      if (priv.deviceHash) b.set(db.collection('bans').doc(priv.deviceHash), { kind: 'device', profileId: id, reason: why, at: FieldValue.serverTimestamp() });
      if (priv.fpHash) b.set(db.collection('bans').doc(priv.fpHash), { kind: 'fp', profileId: id, reason: why, at: FieldValue.serverTimestamp() });
      if (p.userId) b.set(db.collection('users').doc(p.userId), { banned: true, bannedReason: why }, { merge: true });
      b.update(profRef!, { status: 'suspended', suspendedReason: `banido: ${why}` });
      await b.commit();
      if (p.userId) await getAdmin().auth().revokeRefreshTokens(p.userId).catch(() => {});
      break;
    }
    case 'resolveReport': {
      const rid = String(body.reportId || '');
      if (!rid) throw new HttpError(400, 'reportId obrigatório.');
      await db.collection('reports').doc(rid).update({ status: 'resolved', resolvedBy: admin.uid, resolvedAt: FieldValue.serverTimestamp() });
      break;
    }
    case 'setAdmin': {
      const uid = String(body.uid || '');
      if (!uid) throw new HttpError(400, 'uid obrigatório.');
      await db.collection('users').doc(uid).set({ admin: !!body.value }, { merge: true });
      break;
    }
    case 'runExpiry':
      result = { ok: true, ...(await expireNow()) };
      break;
    case 'indexnow': {
      const urls = await allPublicUrls();
      await pingIndexNow(urls, true);
      result = { ok: true, sent: urls.length };
      break;
    }
    default:
      throw new HttpError(400, 'Ação desconhecida.');
  }
  invalidateVitrine();
  await audit(admin.uid, `admin.${action}`, id || String(body.uid || body.reportId || '-'), { days: body.days, planId: body.planId });
  return res.status(200).json(result);
}

export async function adminStats(req: Req, res: Res) {
  await requireAdmin(req);
  const db = getDb();
  const now = Date.now();
  const profiles = await db.collection('profiles').get();
  const byPlan: Record<string, number> = { elite_seo: 0, vip: 0, turbo: 0, free: 0 };
  const byStatus: Record<string, number> = {};
  let expiring7d = 0;
  for (const d of profiles.docs) {
    const p: any = d.data();
    const status = p.status || 'legado';
    byStatus[status] = (byStatus[status] || 0) + 1;
    if (status === 'active') byPlan[p.planId || 'free'] = (byPlan[p.planId || 'free'] || 0) + 1;
    const exp = toMillis(p.expiresAt);
    if (status === 'active' && exp && exp - now < 7 * DAY_MS) expiring7d++;
  }
  const since = Timestamp.fromMillis(now - 30 * DAY_MS);
  const pays = await db.collection('payments').where('at', '>=', since).get();
  let revenue30d = 0;
  let paid30d = 0;
  pays.docs.forEach((d) => {
    const x: any = d.data();
    if (x.applied && !x.reversed) { revenue30d += Number(x.amount || 0); paid30d++; }
  });
  const openReports = await db.collection('reports').where('status', '==', 'open').get();
  const users = await db.collection('users').count().get().catch(() => null);
  return res.status(200).json({
    serverNow: now,
    totalProfiles: profiles.size,
    byPlan,
    byStatus,
    expiring7d,
    revenue30d,
    paid30d,
    openReports: openReports.size,
    totalUsers: users ? users.data().count : null,
  });
}

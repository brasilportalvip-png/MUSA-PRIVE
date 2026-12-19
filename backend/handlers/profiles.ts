import { getDb, Timestamp, FieldValue } from '../firebase.js';
import { HttpError, Req, Res, getIp, getHeader, readJsonBody, assertSameOrigin, siteUrl } from '../http.js';
import {
  requireUser, rateLimit, hash, normalizePhone, normalizeEmail, assertNotBanned,
  verifyHuman, moderate, clean, stripContacts, audit,
} from '../security.js';
import { PLANS, TRIAL_DAYS, DAY_MS, slugify, toMillis } from '../../shared/plans.js';
import { matchCity } from '../../shared/cities.js';
import { pingIndexNow, profileUrl } from './seo.js';
import { deleteProfileMedia } from './upload.js';
import { defaultBucket, isOwnStorageMedia } from '../../shared/media.js';
import { normalizeTour } from '../../shared/tour.js';
import { enrichProfileAi, resolveReferrer, invalidateVitrine } from './growth.js';

/** Musa IA: cria o SEO do anúncio logo após salvar (sem travar a publicação se a IA demorar). */
async function runAiAfterSave(id: string) {
  try {
    await Promise.race([
      enrichProfileAi(id, { timeoutMs: 15_000 }),
      new Promise((resolve) => setTimeout(resolve, 17_000)),
    ]);
  } catch (e: any) {
    console.warn('[musa-ia]', id, e?.message);
  }
  invalidateVitrine();
}

const CATEGORIES = ['acompanhantes', 'trans', 'homens', 'duplas', 'massagem'];

function cloudName() {
  return process.env.CLOUDINARY_CLOUD_NAME || '';
}

function storageBucket() {
  return defaultBucket(process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT, process.env.FIREBASE_STORAGE_BUCKET);
}

function validMediaUrl(url: string, uid: string, existing: Set<string>, isAdmin: boolean): boolean {
  if (typeof url !== 'string' || url.length > 600 || !url.startsWith('https://')) return false;
  if (existing.has(url)) return true; // mídia que já estava no anúncio (legado)
  if (isAdmin) return true;
  if (isOwnStorageMedia(url, uid, storageBucket())) return true;
  const cn = cloudName();
  return !!cn && url.startsWith(`https://res.cloudinary.com/${cn}/`) && url.includes(`/musa-prive/u/${uid}/`);
}

function sanitizeProfile(body: any, uid: string, existingMedia: Set<string>, isAdmin: boolean) {
  const name = clean(body.name, 40);
  if (name.length < 2) throw new HttpError(422, 'Informe um nome artístico (mínimo 2 letras).');
  const age = Number.parseInt(String(body.age), 10);
  if (!Number.isFinite(age) || age < 18 || age > 80) {
    throw new HttpError(422, 'É obrigatório ter 18 anos ou mais para anunciar.', 'UNDERAGE');
  }
  const location = clean(body.location, 120);
  if (location.length < 3) throw new HttpError(422, 'Informe sua cidade.');
  const phone = normalizePhone(body.phone);
  if (phone.length < 12 || phone.length > 13) throw new HttpError(422, 'Informe um WhatsApp válido com DDD.');
  const description = stripContacts(clean(body.description, 1500));
  const category = CATEGORIES.includes(body.category) ? body.category : 'acompanhantes';
  const instagram = clean(body.instagram, 40).replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, '');
  const services = Array.isArray(body.services) ? body.services.slice(0, 20).map((s: any) => clean(s, 40)).filter(Boolean) : [];
  const tags = Array.isArray(body.tags) ? body.tags.slice(0, 10).map((s: any) => clean(s, 30).toLowerCase()).filter(Boolean) : [];

  const images: string[] = (Array.isArray(body.images) ? body.images : []).slice(0, 8);
  const videos: string[] = (Array.isArray(body.videos) ? body.videos : []).slice(0, 2);
  for (const u of [...images, ...videos]) {
    if (!validMediaUrl(u, uid, existingMedia, isAdmin)) {
      throw new HttpError(422, 'Uma das mídias enviadas é inválida. Envie as fotos novamente.', 'BAD_MEDIA');
    }
  }
  if (!images.length) throw new HttpError(422, 'Envie pelo menos 1 foto.');

  moderate(name, description, location, services.join(' '), tags.join(' '));

  const city = matchCity(location);
  return {
    name,
    age,
    location,
    neighborhood: clean(body.neighborhood, 60),
    phone,
    phoneHash: hash('phone', phone),
    description,
    category,
    instagram,
    services,
    tags,
    height: clean(body.height, 10),
    weight: clean(body.weight, 10),
    ethnicity: clean(body.ethnicity, 30),
    price: clean(body.price, 40),
    images,
    image: images[0],
    videos,
    city: city?.name || '',
    uf: city?.uf || '',
    citySlug: city?.slug || '',
    // Agenda de turnê: grátis, quantas vezes quiser (cidades e datas validadas)
    tour: normalizeTour(body.tour, Date.now()),
  };
}

/** Elegibilidade ao teste grátis: 1 vez por conta, e-mail, telefone, aparelho e (limitado) por IP. */
async function checkTrial(uid: string, email: string, phone: string, deviceId: string, fp: string, ip: string) {
  const db = getDb();
  const keys = [
    { kind: 'uid', value: uid },
    { kind: 'email', value: normalizeEmail(email) },
    { kind: 'phone', value: phone },
    { kind: 'device', value: deviceId },
    { kind: 'fp', value: fp },
  ].filter((k) => k.value && k.value.length >= 6);
  const refs = keys.map((k) => db.collection('trials').doc(hash(k.kind, k.value)));
  const snaps = await db.getAll(...refs);
  const usedBy = snaps.find((s) => s.exists);
  if (usedBy) return { eligible: false, reason: `trial-${keys[snaps.indexOf(usedBy)].kind}`, refs };

  const ipKey = hash('ip', ip);
  const ipSnap = await db.collection('trials_ip').doc(ipKey).get();
  const ipData: any = ipSnap.exists ? ipSnap.data() : null;
  const limit = Number(process.env.TRIALS_PER_IP_30D || 3);
  const recent = (ipData?.times || []).filter((t: number) => t > Date.now() - 30 * DAY_MS);
  if (recent.length >= limit) return { eligible: false, reason: 'trial-ip', refs };
  return { eligible: true, reason: '', refs, ipKey, recent };
}

export async function saveProfile(req: Req, res: Res) {
  assertSameOrigin(req);
  const user = await requireUser(req, { requireVerified: true });
  const ip = getIp(req);
  await rateLimit('profile-save', user.uid, 20, 3600);
  await rateLimit('profile-save-ip', ip, 40, 3600);
  const body = await readJsonBody(req);
  await verifyHuman(req, body);

  if (!body.ageConfirmed || !body.termsAccepted) {
    throw new HttpError(422, 'Confirme que tem 18 anos ou mais e aceite os Termos de Uso.', 'TERMS');
  }

  const deviceId = clean(getHeader(req, 'x-device-id') || body.deviceId, 80);
  const fp = clean(getHeader(req, 'x-fp') || body.fp, 80);
  const db = getDb();
  const now = Date.now();
  const editId = typeof body.profileId === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(body.profileId) ? body.profileId : null;

  let existing: any = null;
  if (editId) {
    const snap = await db.collection('profiles').doc(editId).get();
    if (!snap.exists) throw new HttpError(404, 'Anúncio não encontrado.');
    existing = snap.data();
    if (existing.userId !== user.uid && !user.isAdmin) throw new HttpError(403, 'Este anúncio não é seu.');
    if (existing.status === 'suspended' && !user.isAdmin) throw new HttpError(403, 'Anúncio suspenso pela moderação.');
  }

  const ownerUid = existing?.userId || user.uid;
  const existingMedia = new Set<string>([...(existing?.images || []), ...(existing?.videos || []), existing?.image].filter(Boolean));
  const data = sanitizeProfile(body, ownerUid, existingMedia, user.isAdmin);

  await assertNotBanned([
    { kind: 'phone', value: data.phone },
    { kind: 'device', value: deviceId },
    { kind: 'fp', value: fp },
    { kind: 'ip', value: ip },
  ]);

  // Telefone duplicado em anúncio de outra pessoa
  const dup = await db.collection('profiles').where('phoneHash', '==', data.phoneHash).limit(3).get();
  if (dup.docs.some((d) => d.id !== editId && d.data().userId !== ownerUid)) {
    throw new HttpError(409, 'Este WhatsApp já está cadastrado em outro anúncio.', 'DUP_PHONE');
  }

  if (existing) {
    const slug = `${slugify(data.name)}-${slugify(data.city || data.location)}`.replace(/-+$/, '');
    await db.collection('profiles').doc(editId!).update({ ...data, slug, updatedAt: FieldValue.serverTimestamp() });
    // Fotos/vídeos que a anunciante tirou do anúncio: apaga os arquivos do Storage
    const kept = new Set<string>([...(data.images || []), ...(data.videos || [])]);
    const removed = [...existingMedia].filter((u) => !kept.has(u));
    if (removed.length) await deleteProfileMedia({ images: removed }).catch(() => {});
    await audit(user.uid, 'profile.update', editId!);
    if (existing.status === 'active') pingIndexNow([profileUrl({ id: editId, slug })]);
    await runAiAfterSave(editId!);
    return res.status(200).json({ ok: true, id: editId });
  }

  // Novo anúncio: 1 por conta (admin pode criar vários)
  if (!user.isAdmin) {
    const mine = await db.collection('profiles').where('userId', '==', user.uid).limit(1).get();
    if (!mine.empty) throw new HttpError(409, 'Sua conta já possui um anúncio. Edite o anúncio existente no seu painel.', 'ONE_AD');
  }

  const trial = user.isAdmin ? { eligible: true, reason: '', refs: [] as any[] } : await checkTrial(user.uid, user.email || '', data.phone, deviceId, fp, ip);
  const ref = db.collection('profiles').doc();
  const slug = `${slugify(data.name)}-${slugify(data.city || data.location)}`.replace(/-+$/, '');
  const expiresAt = trial.eligible ? now + TRIAL_DAYS * DAY_MS : now;
  // Indicação: o código é o link curto de outra anunciante (?ref=nome-cidade)
  const referredBy = user.isAdmin ? null : await resolveReferrer(body.ref, ownerUid).catch(() => null);

  await db.runTransaction(async (tx) => {
    if (trial.eligible && trial.refs.length) {
      // Revalida dentro da transação (evita corrida com 2 envios simultâneos)
      const again = await tx.getAll(...trial.refs);
      if (again.some((s) => s.exists)) throw new HttpError(409, 'O teste grátis já foi utilizado.', 'TRIAL_USED');
      for (const r of trial.refs) tx.set(r, { uid: user.uid, profileId: ref.id, at: FieldValue.serverTimestamp() });
      if ((trial as any).ipKey) {
        tx.set(db.collection('trials_ip').doc((trial as any).ipKey), { times: [...(trial as any).recent, now] }, { merge: true });
      }
    }
    tx.set(ref, {
      ...data,
      slug,
      userId: ownerUid,
      planId: 'free',
      planType: PLANS.free.name,
      isVip: false,
      verified: false,
      status: trial.eligible ? 'active' : 'pending_payment',
      online: true,
      trial: trial.eligible,
      expiresAt: Timestamp.fromMillis(expiresAt),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      stats: { views: 0, contacts: 0 },
      migratedV2: true,
    });
    // Dados técnicos de segurança ficam em coleção PRIVADA (não legível pelo público)
    tx.set(db.collection('profile_private').doc(ref.id), {
      userId: ownerUid,
      deviceHash: deviceId ? hash('device', deviceId) : '',
      fpHash: fp ? hash('fp', fp) : '',
      ipHash: hash('ip', ip),
      referredBy: referredBy || null,
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.set(db.collection('users').doc(user.uid), { trialUsedAt: trial.eligible ? FieldValue.serverTimestamp() : null }, { merge: true });
  });

  await audit(user.uid, 'profile.create', ref.id, { trial: trial.eligible, reason: trial.reason });
  if (trial.eligible) pingIndexNow([profileUrl({ id: ref.id, slug })]);
  await runAiAfterSave(ref.id);

  return res.status(200).json({
    ok: true,
    id: ref.id,
    trial: trial.eligible,
    expiresAt,
    message: trial.eligible
      ? `Anúncio publicado! Você ganhou ${TRIAL_DAYS} dias grátis.`
      : 'Anúncio salvo. O teste grátis já foi utilizado por esta pessoa/aparelho — escolha um plano para publicar.',
  });
}

export async function deleteProfile(req: Req, res: Res) {
  assertSameOrigin(req);
  const user = await requireUser(req);
  await rateLimit('profile-delete', user.uid, 10, 3600);
  const body = await readJsonBody(req);
  const id = String(body.profileId || '');
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) throw new HttpError(400, 'Anúncio inválido.');
  const db = getDb();
  const snap = await db.collection('profiles').doc(id).get();
  if (!snap.exists) return res.status(200).json({ ok: true });
  const p: any = snap.data();
  if (p.userId !== user.uid && !user.isAdmin) throw new HttpError(403, 'Este anúncio não é seu.');
  await deleteProfileMedia(p);
  await snap.ref.delete();
  await db.collection('profile_private').doc(id).delete().catch(() => {});
  await audit(user.uid, body.reason === 'refused_plan' ? 'profile.refused_plan' : 'profile.delete', id);
  invalidateVitrine();
  return res.status(200).json({ ok: true });
}

/** Exclusão definitiva da conta (LGPD): anúncios, mídias, documento e login. */
export async function deleteAccount(req: Req, res: Res) {
  assertSameOrigin(req);
  const user = await requireUser(req);
  await rateLimit('account-delete', user.uid, 3, 3600);
  const db = getDb();
  const mine = await db.collection('profiles').where('userId', '==', user.uid).get();
  for (const d of mine.docs) {
    await deleteProfileMedia(d.data());
    await d.ref.delete();
    await db.collection('profile_private').doc(d.id).delete().catch(() => {});
  }
  // Mantém o registro de teste grátis (hash) para impedir novo teste com a mesma identidade
  await db.collection('users').doc(user.uid).delete();
  await audit(user.uid, 'account.delete', user.uid, { profiles: mine.size });
  const { getAdmin } = await import('../firebase.js');
  await getAdmin().auth().deleteUser(user.uid).catch(() => {});
  return res.status(200).json({ ok: true });
}

export async function me(req: Req, res: Res) {
  const user = await requireUser(req);
  const db = getDb();
  const prof = await db.collection('profiles').where('userId', '==', user.uid).limit(5).get();
  return res.status(200).json({
    uid: user.uid,
    admin: user.isAdmin,
    emailVerified: user.emailVerified,
    serverNow: Date.now(),
    profiles: prof.docs.map((d) => ({ id: d.id, status: d.data().status, expiresAt: toMillis(d.data().expiresAt) })),
  });
}

/** Contador de visualizações e cliques no WhatsApp (estatísticas do painel). */
const seen = new Map<string, number>();
export async function track(req: Req, res: Res) {
  const body = await readJsonBody(req, 2000);
  const id = String(body.profileId || '');
  const kind = body.kind === 'contact' ? 'contact' : 'view';
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return res.status(204).end();
  const ip = getIp(req);
  const key = `${kind}:${id}:${ip}`;
  const last = seen.get(key) || 0;
  if (Date.now() - last < 30 * 60 * 1000) return res.status(204).end();
  seen.set(key, Date.now());
  if (seen.size > 20000) seen.clear();
  try {
    await rateLimit('track', ip, 300, 3600);
    await getDb().collection('profiles').doc(id).update({
      [kind === 'contact' ? 'stats.contacts' : 'stats.views']: FieldValue.increment(1),
    });
  } catch { /* silencioso */ }
  return res.status(204).end();
}

export async function report(req: Req, res: Res) {
  assertSameOrigin(req);
  const ip = getIp(req);
  await rateLimit('report', ip, 6, 3600);
  const body = await readJsonBody(req, 5000);
  await verifyHuman(req, body);
  const id = String(body.profileId || '');
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) throw new HttpError(400, 'Anúncio inválido.');
  const reasons = ['menor', 'golpe', 'fake', 'trafico', 'ofensivo', 'outro'];
  const reason = reasons.includes(body.reason) ? body.reason : 'outro';
  const db = getDb();
  await db.collection('reports').add({
    profileId: id,
    reason,
    details: clean(body.details, 1000),
    ipHash: hash('ip', ip),
    status: 'open',
    priority: reason === 'menor' || reason === 'trafico' ? 'urgent' : 'normal',
    createdAt: FieldValue.serverTimestamp(),
  });
  // Denúncia grave confirmada por 2 IPs diferentes: oculta o anúncio até revisão humana
  if (reason === 'menor' || reason === 'trafico') {
    const all = await db.collection('reports').where('profileId', '==', id).limit(50).get();
    const ips = new Set(all.docs.filter((d) => ['menor', 'trafico'].includes(d.data().reason)).map((d) => d.data().ipHash));
    if (ips.size >= 2) {
      await db.collection('profiles').doc(id).update({ status: 'suspended', suspendedReason: `denuncia:${reason}` }).catch(() => {});
    }
  }
  return res.status(200).json({ ok: true });
}

export { siteUrl };

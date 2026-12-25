/**
 * Motor de crescimento da Musa Privé (a estratégia rodando sozinha):
 *  - Musa IA: SEO automático de cada anúncio (título, descrição, apresentação, FAQ, textos para divulgar);
 *  - Post estratégico diário do site (cidade/bairro/anunciantes/turnê/categoria/guia) com as musas Elite em destaque;
 *  - Vitrine pública em cache (lê o banco 1 vez por minuto, não 1 vez por visitante);
 *  - "Disponível agora", link curto /m/<nome>, kit de divulgação e indicação entre anunciantes.
 */
import { getDb, FieldValue, Timestamp } from '../firebase.js';
import { HttpError, Req, Res, readJsonBody, assertSameOrigin, getQuery, siteUrl } from '../http.js';
import { requireUser, rateLimit, audit, stripUndefined } from '../security.js';
import { isProfilePublic, toMillis, slugify, normalizePlanId, DAY_MS } from '../../shared/plans.js';
import { CITY_BY_SLUG } from '../../shared/cities.js';
import { SITE_NAME } from '../../shared/site.js';
import { AVAILABLE_HOURS, todayBR, formatStop, upcomingStops } from '../../shared/tour.js';
import { cityAliases } from '../../shared/seoKeywords.js';
import { generateJson, aiEnabled } from '../ai.js';
import {
  ProfileAi, buildProfilePrompt, normalizeProfileAi, fallbackProfileAi, profileSourceHash,
  planDailyPost, buildPostPrompt, normalizePost, fallbackPost, postSlug, PostContent, PostPlan, SiteProfile, profilePath,
} from '../aiText.js';
import { pingIndexNow, profileUrl } from './seo.js';
import { coverFits, findPexelsCover, findPixabayCover, hasPeople, siteCover, type PostCover } from '../postImage.js';
import { storePublicImage } from './upload.js';

const ID_RE = /^[A-Za-z0-9_-]{6,64}$/;

// ---------------------------------------------------------------------------
// Musa IA — SEO do anúncio
// ---------------------------------------------------------------------------

/** Gera um link curto único: musaprive.net/m/luana-cps */
async function ensureHandle(id: string, p: any): Promise<string> {
  if (p.handle) return p.handle;
  const db = getDb();
  const city = p.citySlug ? CITY_BY_SLUG[p.citySlug] : null;
  const tail = city ? cityAliases(city.slug)[0] || city.uf.toLowerCase() : 'br';
  const base = `${slugify(p.name).slice(0, 24) || 'musa'}-${tail}`;
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 ? base : `${base}-${Math.floor(100 + Math.random() * 900)}`;
    const taken = await db.collection('profiles').where('handle', '==', candidate).limit(1).get();
    if (taken.empty || taken.docs[0].id === id) return candidate;
  }
  return `${base}-${id.slice(0, 5).toLowerCase()}`;
}

/**
 * Cria (ou refaz) os textos de SEO de um anúncio.
 * Só chama a IA se o anúncio mudou desde a última vez (ou se force=true).
 */
export async function enrichProfileAi(id: string, opts: { force?: boolean; timeoutMs?: number } = {}): Promise<{ ok: boolean; source?: string; skipped?: boolean; error?: string }> {
  const db = getDb();
  const ref = db.collection('profiles').doc(id);
  const snap = await ref.get();
  if (!snap.exists) return { ok: false, error: 'not_found' };
  const p: any = snap.data();
  const now = Date.now();
  const sourceHash = profileSourceHash(p);
  const patch: Record<string, any> = {};
  if (!p.handle) patch.handle = await ensureHandle(id, p);

  if (!opts.force && p.ai?.sourceHash === sourceHash && p.ai?.source === 'ia') {
    if (Object.keys(patch).length) await ref.update(patch);
    return { ok: true, skipped: true };
  }

  let ai: ProfileAi;
  let error: string | undefined;
  if (aiEnabled()) {
    try {
      const { data, model } = await generateJson(buildProfilePrompt(p, now), { timeoutMs: opts.timeoutMs ?? 18_000, temperature: 0.8, maxOutputTokens: 2048 });
      ai = normalizeProfileAi(data, p, now, model);
    } catch (e: any) {
      error = e?.message || String(e);
      ai = p.ai?.source === 'ia' && !opts.force ? p.ai : fallbackProfileAi(p, now);
    }
  } else {
    ai = fallbackProfileAi(p, now);
  }
  // Se a IA falhou, o hash fica vazio para a rotina diária tentar de novo
  patch.ai = stripUndefined({ ...ai, sourceHash: error ? '' : sourceHash, error: error || null });
  patch.aiUpdatedAt = FieldValue.serverTimestamp();
  await ref.update(patch);
  if (p.status === 'active') pingIndexNow([profileUrl({ id, slug: p.slug })]);
  return { ok: true, source: ai.source, error };
}

/** Anúncios ativos ainda sem SEO da IA (ou com texto-modelo) recebem a IA, dentro do tempo disponível. */
export async function backfillProfileAi(limit = 8, deadlineMs = Date.now() + 25_000) {
  const snap = await getDb().collection('profiles').where('status', '==', 'active').get();
  const order = { elite_seo: 0, vip: 1, turbo: 2, free: 3 } as Record<string, number>;
  const todo = snap.docs
    .map((d) => ({ id: d.id, p: d.data() as any }))
    .filter(({ p }) => !p.ai || (p.ai.source !== 'ia' && aiEnabled()) || p.ai.sourceHash !== profileSourceHash(p))
    .sort((a, b) => order[normalizePlanId(a.p.planId)] - order[normalizePlanId(b.p.planId)])
    .slice(0, limit);
  let done = 0;
  for (const { id } of todo) {
    if (Date.now() > deadlineMs - 4_000) break;
    const r = await enrichProfileAi(id, { timeoutMs: Math.min(15_000, deadlineMs - Date.now() - 2_000) }).catch(() => null);
    if (r?.ok) done++;
  }
  return { pending: todo.length, done };
}

// ---------------------------------------------------------------------------
// Vitrine pública em cache
// ---------------------------------------------------------------------------
const PUBLIC_FIELDS = [
  'name', 'age', 'location', 'city', 'uf', 'citySlug', 'neighborhood', 'image', 'images', 'videos', 'price', 'planId', 'planType',
  'verified', 'online', 'description', 'tags', 'services', 'phone', 'instagram', 'slug', 'stats', 'height', 'weight', 'ethnicity',
  'category', 'tour', 'handle', 'status',
];

function publicAi(ai: any) {
  if (!ai) return undefined;
  return { headline: ai.headline, pitch: ai.pitch, highlights: ai.highlights, faq: ai.faq };
}

export function toPublicProfile(id: string, p: any) {
  const out: any = { id };
  for (const k of PUBLIC_FIELDS) if (p[k] !== undefined) out[k] = p[k];
  out.expiresAt = toMillis(p.expiresAt);
  out.createdAt = toMillis(p.createdAt);
  out.updatedAt = toMillis(p.updatedAt);
  out.availableUntil = toMillis(p.availableUntil);
  out.boostUntil = toMillis(p.boostUntil);
  out.ai = publicAi(p.ai);
  return out;
}

let vitrineCache: { at: number; list: any[] } | null = null;

export async function loadPublicProfiles(maxAgeMs = 45_000): Promise<any[]> {
  if (vitrineCache && Date.now() - vitrineCache.at < maxAgeMs) return vitrineCache.list;
  const snap = await getDb().collection('profiles').where('status', '==', 'active').get();
  const now = Date.now();
  const list = snap.docs.map((d) => ({ id: d.id, raw: d.data() as any })).filter(({ raw }) => isProfilePublic(raw, now)).map(({ id, raw }) => toPublicProfile(id, raw));
  vitrineCache = { at: Date.now(), list };
  return list;
}

export function invalidateVitrine() {
  vitrineCache = null;
}

export async function vitrine(_req: Req, res: Res) {
  const profiles = await loadPublicProfiles();
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  return res.status(200).json({ profiles, serverNow: Date.now() });
}

// ---------------------------------------------------------------------------
// Disponível agora (ligar por 2, 4, 8 ou 12 horas)
// ---------------------------------------------------------------------------
export async function setAvailability(req: Req, res: Res) {
  assertSameOrigin(req);
  const user = await requireUser(req);
  await rateLimit('availability', user.uid, 30, 3600);
  const body = await readJsonBody(req, 2_000);
  const id = String(body.profileId || '');
  if (!ID_RE.test(id)) throw new HttpError(400, 'Anúncio inválido.');
  const hours = Number(body.hours) || 0;
  if (hours !== 0 && !(AVAILABLE_HOURS as readonly number[]).includes(hours)) throw new HttpError(400, 'Escolha 2, 4, 8 ou 12 horas.');
  const ref = getDb().collection('profiles').doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(404, 'Anúncio não encontrado.');
  const p: any = snap.data();
  if (p.userId !== user.uid && !user.isAdmin) throw new HttpError(403, 'Este anúncio não é seu.');
  if (p.status !== 'active') throw new HttpError(409, 'O anúncio precisa estar no ar para ficar disponível.');
  const until = hours ? Date.now() + hours * 3600_000 : null;
  await ref.update({ availableUntil: until ? Timestamp.fromMillis(until) : null, online: true });
  invalidateVitrine();
  return res.status(200).json({ ok: true, availableUntil: until });
}

// ---------------------------------------------------------------------------
// Refazer a IA do anúncio (a própria anunciante, até 3 vezes por dia)
// ---------------------------------------------------------------------------
export async function refreshAi(req: Req, res: Res) {
  assertSameOrigin(req);
  const user = await requireUser(req);
  const body = await readJsonBody(req, 2_000);
  const id = String(body.profileId || '');
  if (!ID_RE.test(id)) throw new HttpError(400, 'Anúncio inválido.');
  const snap = await getDb().collection('profiles').doc(id).get();
  if (!snap.exists) throw new HttpError(404, 'Anúncio não encontrado.');
  const p: any = snap.data();
  if (p.userId !== user.uid && !user.isAdmin) throw new HttpError(403, 'Este anúncio não é seu.');
  if (!user.isAdmin) await rateLimit('ai-refresh', user.uid, 3, 86_400);
  const r = await enrichProfileAi(id, { force: true });
  invalidateVitrine();
  return res.status(200).json(r);
}

// ---------------------------------------------------------------------------
// Kit de divulgação (link curto, textos, hashtags e link de indicação)
// ---------------------------------------------------------------------------
export async function shareKit(req: Req, res: Res) {
  const user = await requireUser(req);
  const id = String(getQuery(req).get('profileId') || '');
  if (!ID_RE.test(id)) throw new HttpError(400, 'Anúncio inválido.');
  const ref = getDb().collection('profiles').doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(404, 'Anúncio não encontrado.');
  const p: any = snap.data();
  if (p.userId !== user.uid && !user.isAdmin) throw new HttpError(403, 'Este anúncio não é seu.');
  let handle = p.handle;
  if (!handle) {
    handle = await ensureHandle(id, p);
    await ref.update({ handle });
  }
  const base = siteUrl();
  const short = `${base}/m/${handle}`;
  const ai = p.ai || fallbackProfileAi(p, Date.now());
  const stops = upcomingStops(p, Date.now()).map(formatStop);
  return res.status(200).json({
    shortUrl: short,
    profileUrl: profileUrl({ id, slug: p.slug }),
    referralUrl: `${base}/?ref=${encodeURIComponent(handle)}&anunciar=1`,
    texts: (ai.shareTexts || []).map((t: string) => `${t} ${short}`),
    tourText: stops.length ? `Agenda: ${stops.join(' | ')}. Me chama pela Musa Privé: ${short}` : null,
    hashtags: (ai.hashtags || []).map((h: string) => `#${h}`),
  });
}

// ---------------------------------------------------------------------------
// Link curto /m/<handle> → perfil
// ---------------------------------------------------------------------------
export async function shortLink(req: Req, res: Res) {
  const url = new URL(req.url || '/', 'http://x');
  const forced = url.searchParams.get('__path') || url.pathname;
  const handle = forced.replace(/^\/+/, '').split('/')[1] || '';
  let target = '/';
  if (/^[a-z0-9-]{3,60}$/.test(handle)) {
    const snap = await getDb().collection('profiles').where('handle', '==', handle).limit(1).get().catch(() => null);
    const d = snap && !snap.empty ? snap.docs[0] : null;
    if (d) target = profilePath({ id: d.id, slug: (d.data() as any).slug });
  }
  res.statusCode = 301;
  res.setHeader('Location', target);
  res.setHeader('Cache-Control', 'public, s-maxage=3600');
  return res.end();
}

// ---------------------------------------------------------------------------
// Indicação: quem trouxe outra anunciante ganha 3 dias de destaque
// quando a nova anunciante é VERIFICADA pela moderação (evita contas falsas).
// ---------------------------------------------------------------------------
export const REFERRAL_BOOST_DAYS = 3;

export async function resolveReferrer(code: unknown, ownerUid: string): Promise<string | null> {
  const handle = String(code || '').toLowerCase();
  if (!/^[a-z0-9-]{3,60}$/.test(handle)) return null;
  const snap = await getDb().collection('profiles').where('handle', '==', handle).limit(1).get();
  if (snap.empty) return null;
  const d = snap.docs[0];
  if ((d.data() as any).userId === ownerUid) return null; // não vale indicar a si mesma
  return d.id;
}

export async function rewardReferral(profileId: string) {
  const db = getDb();
  const privRef = db.collection('profile_private').doc(profileId);
  const priv: any = (await privRef.get()).data() || {};
  if (!priv.referredBy || priv.referralRewarded) return false;
  const refRef = db.collection('profiles').doc(priv.referredBy);
  const refSnap = await refRef.get();
  if (!refSnap.exists) return false;
  const now = Date.now();
  const cur = toMillis((refSnap.data() as any).boostUntil) || 0;
  const until = Math.max(now, cur) + REFERRAL_BOOST_DAYS * DAY_MS;
  await refRef.update({ boostUntil: Timestamp.fromMillis(until) });
  await privRef.set({ referralRewarded: true, referralRewardedAt: FieldValue.serverTimestamp() }, { merge: true });
  await audit('system', 'referral.reward', priv.referredBy, { from: profileId, days: REFERRAL_BOOST_DAYS });
  invalidateVitrine();
  return true;
}

// ---------------------------------------------------------------------------
// Post estratégico diário do site
// ---------------------------------------------------------------------------
export interface StoredPost extends PostContent {
  id: string;
  slug: string;
  date: string;
  angle: string;
  focus: string;
  citySlug?: string | null;
  bairro?: string | null;
  topic?: string | null;
  category?: string | null;
  featured: PostPlan['featured'];
  touring: { name: string; path: string; text: string }[];
  keywords: string[];
  source: 'ia' | 'modelo';
  model?: string | null;
  createdAt: number;
  cover?: PostCover | null;
  /** Já procurou foto com a conferência de lugar (não procura de novo todo dia). */
  coverChecked?: boolean;
}

/** A foto gravada pode aparecer? Sem pessoas e da cidade do post (ou de lugar nenhum). */
const goodPhoto = (post: Pick<StoredPost, 'cover' | 'focus' | 'citySlug'>) => {
  const c = post.cover;
  return !!c?.url && c.provider !== 'site' && !hasPeople(`${c.alt || ''} ${c.creditUrl || ''}`)
    && coverFits(c, post.focus || '', post.citySlug ? CITY_BY_SLUG[post.citySlug] : null);
};

/** Capa do post: a foto certa do banco gratuito, ou a arte do próprio site (todo post tem imagem). */
export function postCover(post: Pick<StoredPost, 'cover' | 'focus' | 'title'> & { citySlug?: string | null }): PostCover {
  return goodPhoto(post) ? post.cover! : siteCover(siteUrl(), post.focus || post.title, post.citySlug ? CITY_BY_SLUG[post.citySlug] : null);
}

const coverKey = (c?: PostCover | null) => (c?.id != null && c.provider !== 'site' ? `${c.provider}:${c.id}` : null);
const usedCovers = (posts: StoredPost[]) => new Set<string>(posts.map((p) => coverKey(p.cover)).filter((x): x is string => !!x));
const hasCoverSource = () => !!(process.env.PIXABAY_API_KEY || process.env.PEXELS_API_KEY);

async function coverFor(post: { angle: string; focus: string; citySlug?: string | null; bairro?: string | null; category?: string | null }, used: Set<string>, notes: string[] = []) {
  const city = post.citySlug ? CITY_BY_SLUG[post.citySlug] : null;
  const input = { angle: post.angle, focus: post.focus, city, cityName: city?.name || null, bairro: post.bairro, category: post.category };
  const pix = await findPixabayCover(input, used, { notes, store: (buf, type, name) => storePublicImage(buf, type, `posts/capas/${name}`) }).catch((e: any) => { notes.push(`erro na capa: ${e?.message || e}`); return null; });
  if (pix) return pix;
  const pexelsUsed = new Set<number | string>([...used].filter((k) => k.startsWith('pexels:')).map((k) => Number(k.slice(7))));
  return findPexelsCover(input, pexelsUsed).catch(() => null);
}

/** Posts antigos sem capa ganham uma (até `limit` por rodada). */
export async function backfillPostCovers(limit = 6, deadlineMs = Date.now() + 20_000) {
  if (!hasCoverSource()) return { done: 0, skipped: 'sem PIXABAY_API_KEY' };
  const notes: string[] = [];
  const posts = await listPosts(60);
  const used = usedCovers(posts);
  let done = 0;
  for (const p of posts) {
    if (done >= limit || Date.now() > deadlineMs) break;
    if (p.coverChecked || goodPhoto(p)) continue;
    const cover = await coverFor(p, used, notes);
    if (!cover) {
      // Banco de fotos fora do ar, sem chave ou no limite: tenta outro dia. Sem foto certa: fica a arte do site.
      if (!notes.length || notes.some((n) => !n.startsWith('nenhuma foto'))) break;
      await getDb().collection('posts').doc(p.id).update({ cover: null, coverChecked: true });
      continue;
    }
    used.add(coverKey(cover)!);
    await getDb().collection('posts').doc(p.id).update({ cover, coverChecked: true });
    done++;
    await new Promise((r) => setTimeout(r, 1500)); // respeita o limite de downloads do Pixabay
  }
  return { done, notes };
}

export async function listPosts(limit = 30): Promise<StoredPost[]> {
  const snap = await getDb().collection('posts').orderBy('date', 'desc').limit(limit).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
}

export async function getPostBySlug(slug: string): Promise<StoredPost | null> {
  if (!/^[a-z0-9-]{5,90}$/.test(slug)) return null;
  const snap = await getDb().collection('posts').where('slug', '==', slug).limit(1).get();
  return snap.empty ? null : ({ id: snap.docs[0].id, ...(snap.docs[0].data() as any) } as StoredPost);
}

/** Cria o post do dia (1 por dia, id = data). Com force=true refaz o post de hoje. */
export async function generateDailyPost(opts: { force?: boolean; nowMs?: number; timeoutMs?: number } = {}) {
  const now = opts.nowMs ?? Date.now();
  const date = todayBR(now);
  const db = getDb();
  const ref = db.collection('posts').doc(date);
  const existing = await ref.get();
  if (existing.exists && !opts.force) return { ok: true, skipped: true, date, slug: (existing.data() as any).slug };

  const snap = await db.collection('profiles').where('status', '==', 'active').get();
  const profiles: SiteProfile[] = snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as any) }))
    .filter((p) => isProfilePublic(p, now));
  const recent = (await listPosts(20)).filter((p) => p.date !== date).map((p) => ({ angle: p.angle, citySlug: p.citySlug || undefined, bairro: p.bairro || undefined, topic: p.topic || undefined, date: p.date }));
  const plan = planDailyPost({ date, nowMs: now, profiles, recent });

  let content: PostContent;
  let source: 'ia' | 'modelo' = 'modelo';
  let model: string | null = null;
  let error: string | null = null;
  if (aiEnabled()) {
    try {
      const r = await generateJson(buildPostPrompt(plan), { timeoutMs: opts.timeoutMs ?? 40_000, temperature: 0.9, maxOutputTokens: 6144 });
      content = normalizePost(r.data, plan);
      source = 'ia';
      model = r.model;
    } catch (e: any) {
      error = e?.message || String(e);
      content = normalizePost({}, plan);
    }
  } else {
    content = fallbackPost(plan);
    content = normalizePost(content, plan);
  }

  const slug = postSlug(plan);
  const recentUsed = usedCovers(await listPosts(60).catch(() => []));
  const coverNotes: string[] = [];
  const cover = await coverFor({ angle: plan.angle, focus: plan.focus, citySlug: plan.city?.slug || null, bairro: plan.bairro || null, category: plan.category || null }, recentUsed, coverNotes);
  const doc: Omit<StoredPost, 'id'> = {
    ...content,
    slug,
    date,
    angle: plan.angle,
    focus: plan.focus,
    citySlug: plan.city?.slug || null,
    bairro: plan.bairro || null,
    topic: plan.topic || null,
    category: plan.category || null,
    featured: plan.featured,
    touring: plan.touring.map((t) => ({ name: t.name, path: t.path, text: formatStop(t.stop) })),
    keywords: plan.keywords,
    source,
    model,
    createdAt: now,
    cover,
  };
  await ref.set(stripUndefined({ ...doc, error }));
  pingIndexNow([`${siteUrl()}/novidades/${slug}`, `${siteUrl()}/novidades`]);
  const coverInfo = cover ? `capa do ${cover.provider === 'pixabay' ? 'Pixabay' : 'Pexels'}` : `capa própria do site${coverNotes.length ? ` (${coverNotes.join('; ')})` : ''}`;
  return { ok: true, date, slug, angle: plan.angle, source, error, coverInfo };
}

/** Rotina diária completa do marketing (chamada pelo cron e pelo admin). */
export async function runGrowth(deadlineMs = Date.now() + 50_000) {
  const out: any = {};
  try { out.post = await generateDailyPost({ timeoutMs: Math.min(35_000, deadlineMs - Date.now() - 10_000) }); } catch (e: any) { out.post = { ok: false, error: e?.message }; }
  try { out.covers = await backfillPostCovers(6, Math.min(deadlineMs, Date.now() + 15_000)); } catch (e: any) { out.covers = { error: e?.message }; }
  try { out.ai = await backfillProfileAi(10, deadlineMs); } catch (e: any) { out.ai = { error: e?.message }; }
  invalidateVitrine();
  return out;
}

export async function postsApi(req: Req, res: Res) {
  const limit = Math.max(1, Math.min(30, Number(getQuery(req).get('limit')) || 6));
  const posts = await listPosts(limit);
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900');
  return res.status(200).json({
    posts: posts.map((p) => ({ slug: p.slug, title: p.title, description: p.description, date: p.date, angle: p.angle, citySlug: p.citySlug, image: postCover(p).url })),
  });
}

// ---------------------------------------------------------------------------
// Páginas do blog "Novidades da Musa" (HTML no servidor, prontas para o Google)
// ---------------------------------------------------------------------------
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const ld = (o: object) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const dateBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const BLOG_CSS = `body{margin:0;background:#070707;color:#fff;font-family:Outfit,Arial,Helvetica,sans-serif;line-height:1.75}a{color:#d4af37}main{max-width:900px;margin:0 auto;padding:24px 18px 70px}header.t{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 18px;border-bottom:1px solid rgba(212,175,55,.2);background:#0b0b0b;position:sticky;top:0;z-index:2}header.t img{height:44px}header.t nav a{color:#ddd;margin-left:14px;text-decoration:none;font-weight:700;font-size:13px}h1{font-family:Georgia,serif;font-size:clamp(28px,5vw,44px);line-height:1.15}h2{font-family:Georgia,serif;font-size:24px;margin-top:1.8em}p,li{color:#c9c1c4}.crumbs{font-size:12px;color:#888}.crumbs a{color:#aaa}.meta{font-size:12px;color:#999}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;margin:16px 0}.card{display:block;border-radius:16px;overflow:hidden;border:1px solid rgba(212,175,55,.35);text-decoration:none;color:#fff;background:#141012}.card img{width:100%;aspect-ratio:4/5;object-fit:cover;display:block}.card span{display:block;padding:8px 10px;font-size:13px}.card small{color:#bbb;display:block}.btn{display:inline-block;margin:6px 6px 6px 0;padding:13px 22px;border-radius:999px;background:linear-gradient(135deg,#e0102f,#ff1493);color:#fff!important;text-decoration:none;font-weight:900;font-size:13px;text-transform:uppercase}.btn.g{background:linear-gradient(135deg,#a8790f,#f5d77a,#d4af37);color:#000!important}details{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px 16px;margin:8px 0}summary{cursor:pointer;font-weight:700;color:#fff}.list a{display:block;padding:14px 16px;margin:10px 0;border-radius:16px;border:1px solid rgba(255,255,255,.1);text-decoration:none;color:#fff;background:#120e10}.list small{color:#999;display:block}.tags{color:#888;font-size:12px}footer{text-align:center;color:#777;font-size:12px;padding:24px}.cover{margin:16px 0 20px}.cover img{width:100%;height:auto;aspect-ratio:1200/627;object-fit:cover;border-radius:18px;display:block;border:1px solid rgba(212,175,55,.25)}.cover figcaption{font-size:11px;color:#888;margin-top:6px}.list a.post{display:grid;grid-template-columns:120px 1fr;gap:14px;align-items:center}.list a.post img{width:120px;height:72px;object-fit:cover;border-radius:10px}`;

function page(head: string, body: string) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="rating" content="adult"><meta name="theme-color" content="#070707"><link rel="icon" href="/favicon.ico"><link rel="manifest" href="/manifest.webmanifest">${head}<style>${BLOG_CSS}</style></head><body><header class="t"><a href="/" aria-label="${SITE_NAME}"><img src="/brand/logo-sm.webp" alt="${SITE_NAME}" width="118" height="44"></a><nav><a href="/">Vitrine</a><a href="/acompanhantes">Cidades</a><a href="/novidades">Novidades</a><a href="/anuncie">Anunciar grátis</a></nav></header><main>${body}</main><footer>© ${new Date().getFullYear()} ${SITE_NAME} — conteúdo exclusivo para maiores de 18 anos. <a href="/termos-de-uso">Termos</a> · <a href="/politica-de-privacidade">Privacidade</a></footer></body></html>`;
}

export function renderPostHtml(post: StoredPost): string {
  const base = siteUrl();
  const url = `${base}/novidades/${post.slug}`;
  const city = post.citySlug ? CITY_BY_SLUG[post.citySlug] : null;
  const cover = postCover(post);
  const image = cover.url;
  const head = [
    `<title>${esc(post.title.length <= 46 ? `${post.title} | ${SITE_NAME}` : post.title)}</title>`,
    `<meta name="description" content="${esc(post.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large">`,
    `<meta name="keywords" content="${esc((post.keywords || []).join(', '))}">`,
    `<meta property="og:type" content="article"><meta property="og:site_name" content="${SITE_NAME}"><meta property="og:locale" content="pt_BR">`,
    `<meta property="og:title" content="${esc(post.title)}"><meta property="og:description" content="${esc(post.description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(image)}"><meta property="og:image:width" content="${cover.width}"><meta property="og:image:height" content="${cover.height}"><meta property="og:image:alt" content="${esc(cover.alt)}">`,
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image)}">`,
    ld({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description: post.description, datePublished: post.date, dateModified: post.date, image: { '@type': 'ImageObject', url: image, width: cover.width, height: cover.height, caption: cover.alt }, url, inLanguage: 'pt-BR', keywords: (post.keywords || []).join(', '), author: { '@type': 'Organization', name: SITE_NAME, url: base }, publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: `${base}/brand/logo-sm.webp` } }, mainEntityOfPage: url }),
    ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: (post.faq || []).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }),
    ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Início', item: `${base}/` }, { '@type': 'ListItem', position: 2, name: 'Novidades', item: `${base}/novidades` }, { '@type': 'ListItem', position: 3, name: post.title, item: url }] }),
  ].join('');
  const featured = post.featured?.length
    ? `<h2>Musas Elite em destaque${city && ['cidade', 'bairro', 'turne', 'categoria'].includes(post.angle) ? ` em ${esc(post.bairro || city.name)}` : ''}</h2><div class="grid">${post.featured.map((f) => `<a class="card" href="${esc(f.path)}"><img src="${esc(f.image)}" alt="${esc(`${f.name}, acompanhante${f.where ? ` em ${f.where}` : ''}`)}" loading="lazy"><span>${esc(f.name)}${f.age ? `, ${esc(f.age)}` : ''}<small>${esc(f.where)}</small></span></a>`).join('')}</div>`
    : `<p><strong>Seja Elite e apareça aqui:</strong> os perfis Elite SEO entram em destaque nos posts diários e no topo da vitrine. <a href="/planos">Conheça os planos</a>.</p>`;
  const touring = post.touring?.length ? `<h2>Agenda de turnê</h2><ul>${post.touring.map((t) => `<li><a href="${esc(t.path)}">${esc(t.name)}</a>: ${esc(t.text)}</li>`).join('')}</ul>` : '';
  const sections = (post.sections || []).map((s) => `<h2>${esc(s.h2)}</h2>${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('');
  const links = [
    city ? `<a class="btn g" href="/?cidade=${esc(city.slug)}#vitrine">Ver musas em ${esc(city.name)}</a>` : `<a class="btn g" href="/#vitrine">Ver a vitrine</a>`,
    city ? `<a class="btn" href="/acompanhantes/${esc(city.slug)}">Acompanhantes em ${esc(city.name)}</a>` : '',
    `<a class="btn" href="/?anunciar=1">Anunciar grátis</a>`,
  ].join('');
  const body = `<div class="crumbs"><a href="/">Início</a> › <a href="/novidades">Novidades</a> › ${esc(post.title)}</div>
<h1>${esc(post.h1 || post.title)}</h1>
<p class="meta">Publicado em ${dateBR(post.date)} · Musa Privé</p>
<figure class="cover"><img src="${esc(image)}" alt="${esc(cover.alt)}" width="${cover.width}" height="${cover.height}" loading="eager" fetchpriority="high">${cover.provider !== 'site' ? `<figcaption>Foto: <a href="${esc(cover.creditUrl)}" rel="nofollow noopener" target="_blank">${esc(cover.credit)}</a> no <a href="${esc(cover.sourceUrl)}" rel="nofollow noopener" target="_blank">${cover.provider === 'pixabay' ? 'Pixabay' : 'Pexels'}</a></figcaption>` : ''}</figure>
<p><strong>${esc(post.intro)}</strong></p>
${featured}
${sections}
${touring}
<h2>Perguntas frequentes</h2>
${(post.faq || []).map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
<p>${esc(post.cta)}</p>
<p>${links}</p>
<p class="tags">${(post.hashtags || []).map((h) => `#${esc(h)}`).join(' ')}</p>
<p><a href="/novidades">Mais novidades da Musa Privé</a> · <a href="/anuncie">Como anunciar grátis</a> · <a href="/alternativa-fatal-model">Por que anunciar na Musa</a></p>`;
  return page(head, body);
}

export async function renderBlog(req: Req, res: Res) {
  const url = new URL(req.url || '/', 'http://x');
  const path = (url.searchParams.get('__path') || url.pathname).replace(/^\/+/, '').replace(/\/+$/, '');
  const parts = path.split('/');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const base = siteUrl();

  if (parts.length >= 2 && parts[1]) {
    const post = await getPostBySlug(parts[1]).catch(() => null);
    if (!post) {
      res.setHeader('Cache-Control', 'public, s-maxage=60');
      return res.status(404).send(page(`<title>Novidade não encontrada | ${SITE_NAME}</title><meta name="robots" content="noindex, follow">`, `<h1>Novidade não encontrada</h1><p><a href="/novidades">Ver todas as novidades</a></p>`));
    }
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(renderPostHtml(post));
  }

  const posts = await listPosts(30).catch(() => []);
  const title = 'Novidades da Musa: acompanhantes por cidade | Musa Privé';
  const description = 'Novidades da Musa Privé todos os dias: acompanhantes por cidade e bairro, musas Elite em destaque, agenda de turnê e como anunciar grátis.';
  const head = `<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${base}/novidades"><meta name="robots" content="index, follow"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${base}/novidades"><meta property="og:image" content="${base}/og-image.jpg">${ld({ '@context': 'https://schema.org', '@type': 'Blog', name: 'Novidades da Musa', url: `${base}/novidades`, blogPost: posts.slice(0, 10).map((p) => ({ '@type': 'BlogPosting', headline: p.title, datePublished: p.date, image: postCover(p).url, url: `${base}/novidades/${p.slug}` })) })}`;
  const body = `<div class="crumbs"><a href="/">Início</a> › Novidades</div><h1>Novidades da Musa</h1><p>Todos os dias um post novo: acompanhantes por cidade e bairro, musas Elite em destaque, agenda de turnê e dicas para anunciar grátis.</p><div class="list">${posts.map((p) => { const c = postCover(p); return `<a class="post" href="/novidades/${esc(p.slug)}"><img src="${esc(c.url)}" alt="${esc(c.alt)}" width="120" height="72" loading="lazy"><span><strong>${esc(p.title)}</strong><small>${dateBR(p.date)} · ${esc(p.description)}</small></span></a>`; }).join('') || '<p>As primeiras novidades chegam em breve.</p>'}</div><p><a class="btn g" href="/#vitrine">Ver a vitrine</a><a class="btn" href="/?anunciar=1">Anunciar grátis</a></p>`;
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
  return res.status(200).send(page(head, body));
}

/** URLs dos posts para o sitemap. */
export async function postUrls(): Promise<{ loc: string; lastmod: string; image?: { url: string; title: string } }[]> {
  const posts = await listPosts(400).catch(() => []);
  return [{ loc: `${siteUrl()}/novidades`, lastmod: posts[0]?.date || todayBR(Date.now()) }, ...posts.map((p) => ({ loc: `${siteUrl()}/novidades/${p.slug}`, lastmod: p.date, image: { url: postCover(p).url, title: p.title } }))];
}

import crypto from 'crypto';
import * as mpNs from 'mercadopago';

// Import compatível com ESM (Vercel) e CommonJS (servidor local)
const mp: any = (mpNs as any).default ?? mpNs;
const { MercadoPagoConfig, Preference, Payment } = mp;
type MercadoPagoConfig = any;
import { getDb, Timestamp, FieldValue } from '../firebase.js';
import { HttpError, Req, Res, readJsonBody, assertSameOrigin, getHeader, getQuery, siteUrl, getIp } from '../http.js';
import { requireUser, rateLimit, audit } from '../security.js';
import { PLANS, PAID_PLANS, PlanId, extendExpiry, toMillis, DAY_MS } from '../../shared/plans.js';
import { pingIndexNow, profileUrl } from './seo.js';
import { getSpecialPlan, specialReference, parseSpecialReference } from '../../shared/specialPlans.js';

let cached: { client: MercadoPagoConfig; at: number } | null = null;

async function mpClient(): Promise<MercadoPagoConfig | null> {
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.client;
  let token = process.env.MERCADO_PAGO_ACCESS_TOKEN || '';
  try {
    const doc = await getDb().collection('config').doc('mercadopago').get();
    if (doc.exists && doc.data()?.access_token) token = doc.data()!.access_token;
  } catch { /* usa ENV */ }
  if (!token) return null;
  const client = new MercadoPagoConfig({ accessToken: token, options: { timeout: 8000 } });
  cached = { client, at: Date.now() };
  return client;
}

export async function createPreference(req: Req, res: Res) {
  assertSameOrigin(req);
  const user = await requireUser(req);
  await rateLimit('pay-create', user.uid, 10, 600);
  const body = await readJsonBody(req, 2000);
  const planId = String(body.planId || body.packageId || '') as PlanId;
  if (!PAID_PLANS.includes(planId)) throw new HttpError(400, 'Plano inválido.');
  const plan = PLANS[planId];

  const db = getDb();
  let profileId = String(body.profileId || '');
  if (!profileId) {
    const mine = await db.collection('profiles').where('userId', '==', user.uid).limit(1).get();
    if (mine.empty) throw new HttpError(409, 'Crie seu anúncio antes de contratar um plano.', 'NO_PROFILE');
    profileId = mine.docs[0].id;
  }
  const snap = await db.collection('profiles').doc(profileId).get();
  if (!snap.exists) throw new HttpError(404, 'Anúncio não encontrado.');
  const p: any = snap.data();
  if (p.userId !== user.uid && !user.isAdmin) throw new HttpError(403, 'Este anúncio não é seu.');
  if (p.status === 'suspended') throw new HttpError(403, 'Anúncio suspenso pela moderação. Fale com o suporte.');

  const client = await mpClient();
  if (!client) throw new HttpError(503, 'Pagamentos indisponíveis no momento: Mercado Pago não configurado.', 'NO_MP');

  const base = siteUrl();
  const ref = `${profileId}|${planId}|${user.uid}`;
  const pref = await new Preference(client).create({
    body: {
      items: [{ id: planId, title: `Musa Privé — ${plan.name} (+${plan.days} dias)`, quantity: 1, currency_id: 'BRL', unit_price: plan.price }],
      external_reference: ref,
      metadata: { profile_id: profileId, plan_id: planId, uid: user.uid },
      back_urls: {
        success: `${base}/?painel=1&pagamento=sucesso`,
        failure: `${base}/?painel=1&pagamento=falhou`,
        pending: `${base}/?painel=1&pagamento=pendente`,
      },
      auto_return: 'approved',
      notification_url: `${base}/api/payments/webhook`,
      statement_descriptor: 'MUSAPRIVE',
      payment_methods: { installments: 1 },
    },
  });
  await db.collection('payment_intents').doc(String(pref.id)).set({
    uid: user.uid, profileId, planId, amount: plan.price, createdAt: FieldValue.serverTimestamp(),
  });
  return res.status(200).json({ id: pref.id, init_point: pref.init_point });
}

/**
 * Plano Especial (ex.: jogo de tarot): mesmo processo dos outros planos — conta + Mercado Pago.
 * Não precisa ter anúncio. O preço vem do servidor. Depois de pagar, a pessoa envia o
 * comprovante no WhatsApp para agendar (jogo em até 3 dias).
 */
export async function createSpecialPreference(req: Req, res: Res) {
  assertSameOrigin(req);
  const user = await requireUser(req);
  await rateLimit('special-pay', user.uid, 8, 600);
  const body = await readJsonBody(req, 2000);
  const plan = getSpecialPlan(String(body.planId || ''));
  if (!plan) throw new HttpError(400, 'Plano inválido.');

  const client = await mpClient();
  if (!client) throw new HttpError(503, 'Pagamentos indisponíveis no momento: Mercado Pago não configurado.', 'NO_MP');

  const orderId = `esp_${Date.now().toString(36)}${crypto.randomBytes(5).toString('hex')}`;
  const base = siteUrl();
  const back = (st: string) => `${base}/?especial=${orderId}&pagamento=${st}`;
  const pref = await new Preference(client).create({
    body: {
      items: [{ id: plan.id, title: `${plan.badge} — ${plan.title}`, quantity: 1, currency_id: 'BRL', unit_price: plan.price }],
      external_reference: specialReference(orderId, plan.id),
      metadata: { special_order_id: orderId, special_plan_id: plan.id, uid: user.uid },
      back_urls: { success: back('sucesso'), failure: back('falhou'), pending: back('pendente') },
      auto_return: 'approved',
      notification_url: `${base}/api/payments/webhook`,
      statement_descriptor: 'MUSAPRIVE',
      payment_methods: { installments: 1 },
    },
  });
  await getDb().collection('special_orders').doc(orderId).set({
    planId: plan.id, amount: plan.price, status: 'created', uid: user.uid, email: user.email || '', preferenceId: String(pref.id), createdAt: FieldValue.serverTimestamp(),
  });
  return res.status(200).json({ orderId, init_point: pref.init_point });
}

/** Situação do pedido especial (para a tela de "envie o comprovante"). Sem dados pessoais. */
export async function specialOrderStatus(req: Req, res: Res) {
  const id = String(getQuery(req).get('id') || '');
  if (!/^esp_[a-z0-9]{8,40}$/.test(id)) throw new HttpError(400, 'Pedido inválido.');
  await rateLimit('special-status', getIp(req), 60, 600);
  const snap = await getDb().collection('special_orders').doc(id).get();
  if (!snap.exists) throw new HttpError(404, 'Pedido não encontrado.');
  const o: any = snap.data();
  return res.status(200).json({ orderId: id, planId: o.planId, status: o.status, paid: o.status === 'paid', paymentId: o.paymentId || null });
}

async function handleSpecialPayment(pay: any, dataId: string, orderId: string, planId: string) {
  const plan = getSpecialPlan(planId)!;
  const db = getDb();
  const payRef = db.collection('payments').doc(dataId);
  const orderRef = db.collection('special_orders').doc(orderId);
  const status = String(pay.status || '');
  const amount = Number(pay.transaction_amount || 0);
  const result = await db.runTransaction(async (tx) => {
    const [paySnap, orderSnap] = await tx.getAll(payRef, orderRef);
    const prev: any = paySnap.exists ? paySnap.data() : null;
    if (!orderSnap.exists) {
      tx.set(payRef, { kind: 'special', orderId, planId, amount, status, applied: false, flag: 'order-missing', at: FieldValue.serverTimestamp() }, { merge: true });
      return 'order-missing';
    }
    if (status === 'approved') {
      if (prev?.applied) return 'already-applied';
      if (pay.currency_id !== 'BRL' || amount + 0.001 < plan.price) {
        tx.set(payRef, { kind: 'special', orderId, planId, amount, status, applied: false, flag: 'amount-mismatch', at: FieldValue.serverTimestamp() }, { merge: true });
        tx.update(orderRef, { status: 'amount-mismatch', paymentId: dataId, updatedAt: FieldValue.serverTimestamp() });
        return 'amount-mismatch';
      }
      tx.update(orderRef, { status: 'paid', paymentId: dataId, paidAt: FieldValue.serverTimestamp(), payerEmail: pay.payer?.email || '', updatedAt: FieldValue.serverTimestamp() });
      tx.set(payRef, { kind: 'special', orderId, planId, amount, status, applied: true, at: FieldValue.serverTimestamp() }, { merge: true });
      return 'paid';
    }
    if ((status === 'refunded' || status === 'charged_back' || status === 'cancelled') && prev?.applied && !prev?.reversed) {
      tx.update(orderRef, { status: 'refunded', updatedAt: FieldValue.serverTimestamp() });
      tx.set(payRef, { status, reversed: true, reversedAt: FieldValue.serverTimestamp() }, { merge: true });
      return 'reversed';
    }
    if (!prev?.applied) tx.update(orderRef, { status: status === 'rejected' ? 'rejected' : 'pending', paymentId: dataId, updatedAt: FieldValue.serverTimestamp() });
    tx.set(payRef, { kind: 'special', orderId, planId, amount, status, applied: !!prev?.applied, at: FieldValue.serverTimestamp() }, { merge: true });
    return `status-${status}`;
  });
  await audit('mercadopago', `special.${result}`, orderId, { paymentId: dataId, planId });
  return result;
}

/** Valida a assinatura x-signature do Mercado Pago (quando MP_WEBHOOK_SECRET está configurado). */
function verifySignature(req: Req, dataId: string) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return;
  const sig = getHeader(req, 'x-signature');
  const requestId = getHeader(req, 'x-request-id');
  const parts = Object.fromEntries(sig.split(',').map((kv) => kv.split('=').map((s) => s.trim())));
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) throw new HttpError(401, 'Assinatura ausente.');
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(401, 'Assinatura inválida.');
}

/** O Mercado Pago respondeu que esse pagamento não existe (diferente de falha de rede ou demora). */
export function pagamentoNaoExiste(e: any): boolean {
  return Number(e?.status ?? e?.statusCode) === 404;
}

/**
 * Webhook do Mercado Pago — idempotente:
 * cada pagamento é processado UMA única vez (coleção payments/{paymentId} em transação).
 * Os dados vêm SEMPRE da API do Mercado Pago, nunca do corpo da notificação.
 */
export async function webhook(req: Req, res: Res) {
  const q = getQuery(req);
  const body = await readJsonBody(req, 50_000).catch(() => ({}));
  const type = q.get('type') || q.get('topic') || body?.type || body?.topic || '';
  const dataId = String(q.get('data.id') || body?.data?.id || (type === 'payment' ? q.get('id') : '') || '');
  if (!dataId || (type && type !== 'payment')) return res.status(200).json({ ignored: true });
  if (!/^\d{4,30}$/.test(dataId)) return res.status(200).json({ ignored: true });

  verifySignature(req, dataId);
  const client = await mpClient();
  if (!client) return res.status(200).json({ ignored: 'no-mp' });

  let pay: any;
  try {
    pay = await new Payment(client).get({ id: dataId });
  } catch (e: any) {
    // Pagamento que não existe: ignora. Qualquer outra falha (rede, demora, Mercado Pago fora do ar):
    // responde erro para o Mercado Pago avisar de novo — senão a pessoa paga e o plano não entra.
    if (pagamentoNaoExiste(e)) return res.status(200).json({ ignored: 'not-found' });
    console.error('[webhook] falha ao consultar o pagamento', dataId, e?.status, e?.message);
    throw new HttpError(503, 'Consulta do pagamento indisponível. Tente novamente.', 'MP_RETRY');
  }

  const special = parseSpecialReference(String(pay.external_reference || ''));
  if (special) {
    const result = await handleSpecialPayment(pay, dataId, special.orderId, special.planId);
    return res.status(200).json({ ok: true, result });
  }

  const [profileId, planIdRaw, uid] = String(pay.external_reference || '').split('|');
  const planId = planIdRaw as PlanId;
  if (!profileId || !PAID_PLANS.includes(planId)) return res.status(200).json({ ignored: 'bad-ref' });
  const plan = PLANS[planId];
  const db = getDb();
  const payRef = db.collection('payments').doc(dataId);
  const profRef = db.collection('profiles').doc(profileId);

  const result = await db.runTransaction(async (tx) => {
    const [paySnap, profSnap] = await tx.getAll(payRef, profRef);
    const prev: any = paySnap.exists ? paySnap.data() : null;
    const status = pay.status;
    const amount = Number(pay.transaction_amount || 0);

    if (status === 'approved') {
      if (prev?.applied) return 'already-applied';
      if (pay.currency_id !== 'BRL' || amount + 0.001 < plan.price) {
        tx.set(payRef, { uid, profileId, planId, amount, status, applied: false, flag: 'amount-mismatch', at: FieldValue.serverTimestamp() }, { merge: true });
        return 'amount-mismatch';
      }
      if (!profSnap.exists) {
        tx.set(payRef, { uid, profileId, planId, amount, status, applied: false, flag: 'profile-missing', at: FieldValue.serverTimestamp() }, { merge: true });
        return 'profile-missing';
      }
      const p: any = profSnap.data();
      const now = Date.now();
      const newExp = extendExpiry(toMillis(p.expiresAt), now, plan.days);
      tx.update(profRef, {
        planId,
        planType: plan.name,
        isVip: true,
        status: p.status === 'suspended' ? 'suspended' : 'active',
        expiresAt: Timestamp.fromMillis(newExp),
        expiredAt: null,
        lastPaymentId: dataId,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(payRef, {
        uid, profileId, planId, amount, status, applied: true, daysAdded: plan.days,
        expiresAfter: Timestamp.fromMillis(newExp), payerEmail: pay.payer?.email || '', at: FieldValue.serverTimestamp(),
      }, { merge: true });
      return 'applied';
    }

    // Estorno / chargeback: remove os dias concedidos (uma única vez)
    if ((status === 'refunded' || status === 'charged_back' || status === 'cancelled') && prev?.applied && !prev?.reversed) {
      if (profSnap.exists) {
        const p: any = profSnap.data();
        const exp = (toMillis(p.expiresAt) || Date.now()) - (prev.daysAdded || plan.days) * DAY_MS;
        tx.update(profRef, { expiresAt: Timestamp.fromMillis(exp), updatedAt: FieldValue.serverTimestamp() });
      }
      tx.set(payRef, { status, reversed: true, reversedAt: FieldValue.serverTimestamp() }, { merge: true });
      return 'reversed';
    }

    tx.set(payRef, { uid, profileId, planId, amount, status, applied: !!prev?.applied, at: FieldValue.serverTimestamp() }, { merge: true });
    return `status-${status}`;
  });

  await audit('mercadopago', `payment.${result}`, profileId, { paymentId: dataId, planId });
  if (result === 'applied') {
    const p = (await profRef.get()).data();
    if (p) pingIndexNow([profileUrl({ id: profileId, slug: p.slug })]);
  }
  return res.status(200).json({ ok: true, result });
}

/** OAuth do Mercado Pago (somente administração) */
export async function mpOauthUrl(req: Req, res: Res) {
  const user = await requireUser(req);
  if (!user.isAdmin) throw new HttpError(403, 'Acesso restrito.');
  const clientId = process.env.MERCADO_PAGO_CLIENT_ID;
  if (!clientId) throw new HttpError(500, 'MERCADO_PAGO_CLIENT_ID não configurado.');
  const state = crypto.randomBytes(16).toString('hex');
  await getDb().collection('config').doc('mp_oauth_state').set({ state, uid: user.uid, at: Date.now() });
  const redirect = `${siteUrl()}/api/auth/mercadopago/callback`;
  return res.status(200).json({
    url: `https://auth.mercadopago.com.br/authorization?client_id=${clientId}&response_type=code&platform_id=mp&state=${state}&redirect_uri=${encodeURIComponent(redirect)}`,
  });
}

export async function mpOauthCallback(req: Req, res: Res) {
  const q = getQuery(req);
  const code = q.get('code');
  const state = q.get('state');
  const db = getDb();
  const st = await db.collection('config').doc('mp_oauth_state').get();
  if (!code || !state || !st.exists || st.data()?.state !== state || Date.now() - st.data()!.at > 15 * 60 * 1000) {
    return res.status(400).send('Requisição inválida ou expirada.');
  }
  const r = await fetch('https://api.mercadopago.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: process.env.MERCADO_PAGO_CLIENT_ID,
      client_secret: process.env.MERCADO_PAGO_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${siteUrl()}/api/auth/mercadopago/callback`,
    }),
  });
  const data: any = await r.json();
  if (!data.access_token) return res.status(500).send('Falha ao conectar com o Mercado Pago.');
  await db.collection('config').doc('mercadopago').set({
    access_token: data.access_token, refresh_token: data.refresh_token, user_id: data.user_id,
    public_key: data.public_key, updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  await db.collection('config').doc('mp_oauth_state').delete();
  cached = null;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send('<html><body style="background:#000;color:#fff;font-family:sans-serif;display:grid;place-items:center;height:100vh"><div><h1 style="color:#D4AF37">Mercado Pago conectado!</h1><p>Pode fechar esta janela.</p></div></body></html>');
}

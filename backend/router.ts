import { HttpError, Req, Res, applyApiHeaders } from './http.js';
import { saveProfile, deleteProfile, deleteAccount, me, track, report } from './handlers/profiles.js';
import { createPreference, createSpecialPreference, specialOrderStatus, webhook, mpOauthUrl, mpOauthCallback } from './handlers/payments.js';
import { signUpload } from './handlers/upload.js';
import { runExpiry } from './handlers/cron.js';
import { adminAction, adminStats } from './handlers/admin.js';
import { sitemapProfiles, sitemapProfilesTxt, renderProfile } from './handlers/seo.js';
import { time, location, health } from './handlers/misc.js';
import { renderCity } from './handlers/city.js';
import { vitrine, postsApi, setAvailability, refreshAi, shareKit, shortLink, renderBlog } from './handlers/growth.js';

type Handler = (req: Req, res: Res) => Promise<any>;

const routes: Record<string, Handler> = {
  'GET /api/time': time,
  'GET /api/health': health,
  'GET /api/ping': health,
  'GET /api/location': location,
  'GET /api/me': me,
  'GET /api/vitrine': vitrine,
  'GET /api/posts': postsApi,
  'POST /api/profiles/availability': setAvailability,
  'POST /api/profiles/ai-refresh': refreshAi,
  'GET /api/profiles/kit': shareKit,
  'POST /api/profiles/save': saveProfile,
  'POST /api/profiles/delete': deleteProfile,
  'POST /api/account/delete': deleteAccount,
  'POST /api/track': track,
  'POST /api/report': report,
  'POST /api/upload/sign': signUpload,
  'POST /api/payments/create-preference': createPreference,
  'POST /api/payments/special-preference': createSpecialPreference,
  'GET /api/payments/special-order': specialOrderStatus,
  'POST /api/payments/webhook': webhook,
  'POST /api/mercadopago-webhook': webhook, // compatibilidade com a URL antiga
  'GET /api/payments/webhook': webhook,
  'GET /api/auth/mercadopago/url': mpOauthUrl,
  'GET /api/auth/mercadopago/callback': mpOauthCallback,
  'GET /api/cron/expire': runExpiry,
  'POST /api/cron/expire': runExpiry,
  'POST /api/admin/action': adminAction,
  'GET /api/admin/stats': adminStats,
  'GET /sitemap-perfis.xml': sitemapProfiles,
  'GET /sitemap-completo.txt': sitemapProfilesTxt,
};

/** Resolve o caminho real (na Vercel as rotas chegam reescritas como /api/router?__path=...) */
export function resolvePath(req: Req): string {
  const url = new URL(req.url || '/', 'http://x');
  const forced = url.searchParams.get('__path');
  let p = forced ? '/' + forced.replace(/^\/+/, '') : url.pathname;
  p = p.replace(/\/+$/, '') || '/';
  return p;
}

export async function handle(req: Req, res: Res) {
  const p = resolvePath(req);
  const method = (req.method || 'GET').toUpperCase();
  try {
    if (p.startsWith('/perfil/')) return await renderProfile(req, res);
    if (p === '/novidades' || p.startsWith('/novidades/')) return await renderBlog(req, res);
    if (p.startsWith('/m/')) return await shortLink(req, res);
    if (p.startsWith('/acompanhantes/')) return await renderCity(req, res);
    applyApiHeaders(req, res);
    if (method === 'OPTIONS') return res.status(204).end();
    const h = routes[`${method} ${p}`];
    if (!h) throw new HttpError(404, 'Rota não encontrada.');
    return await h(req, res);
  } catch (e: any) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status >= 500) console.error('[api]', method, p, e);
    if (!res.headersSent) {
      res.status(status).json({ error: status >= 500 ? 'Erro interno. Tente novamente em instantes.' : e.message, code: e.code });
    }
  }
}

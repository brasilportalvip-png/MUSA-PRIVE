/**
 * Servidor local / Cloud Run / VPS.
 * Na Vercel quem responde é api/router.ts — as duas portas usam o MESMO roteador (backend/router.ts).
 */
import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

import { handle } from './backend/router';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production' || /server\.cjs$/.test(process.argv[1] || '');

async function start() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Cabeçalhos de segurança equivalentes aos do vercel.json
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8'));
  const globalHeaders: { key: string; value: string }[] = vercelCfg.headers.find((h: any) => h.source === '/(.*)')?.headers || [];
  app.use((req, res, next) => {
    for (const h of globalHeaders) {
      if (!isProd && (h.key === 'Content-Security-Policy' || h.key === 'Strict-Transport-Security')) continue; // Vite HMR em dev
      res.setHeader(h.key, h.value);
    }
    next();
  });

  app.use(express.json({ limit: '200kb' }));

  // Redirecionamentos 301 (mesmos do vercel.json)
  for (const r of vercelCfg.redirects || []) {
    app.get(r.source, (_req, res) => res.redirect(r.permanent ? 301 : 302, r.destination));
  }

  // API + páginas dinâmicas de SEO
  app.all(/^\/api\//, (req, res) => handle(req as any, res as any));
  app.get(/^\/perfil\//, (req, res) => handle(req as any, res as any));
  app.get(/^\/(novidades)(\/.*)?$/, (req, res) => handle(req as any, res as any));
  app.get(/^\/m\//, (req, res) => handle(req as any, res as any));
  app.get(/^\/acompanhantes\/[a-z0-9-]+\/?$/, (req, res) => handle(req as any, res as any));
  app.get(['/sitemap-perfis.xml', '/sitemap-completo.txt'], (req, res) => handle(req as any, res as any));

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    // URLs limpas das páginas estáticas de SEO (public/*.html)
    app.use((req, _res, next) => {
      if (req.method === 'GET' && !path.extname(req.path) && req.path !== '/') {
        const f = path.join(process.cwd(), 'public', req.path.replace(/\/$/, '') + '.html');
        if (fs.existsSync(f)) req.url = req.path.replace(/\/$/, '') + '.html';
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), 'dist');
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y' }));
    // URL limpa: /acompanhantes → acompanhantes.html (mesmo existindo a pasta /acompanhantes/)
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const clean = req.path.replace(/\/+$/, '');
      if (!clean || path.extname(clean)) return next();
      const file = path.join(dist, clean + '.html');
      if (file.startsWith(dist) && fs.existsSync(file)) return res.sendFile(file, { maxAge: '1h' });
      next();
    });
    app.use(express.static(dist, { extensions: ['html'], index: 'index.html', redirect: false, maxAge: '1h' }));
    // Página inexistente = 404 de verdade (evita "soft 404" no Google)
    app.use((_req, res) => res.status(404).sendFile(path.join(dist, '404.html')));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  Musa Privé rodando em http://localhost:${PORT}  (${isProd ? 'produção' : 'desenvolvimento'})\n`);
  });

  // Fora da Vercel: roda a rotina de vencimento a cada 6 horas (se o Firebase Admin estiver configurado)
  if (process.env.FIREBASE_PRIVATE_KEY && process.env.RUN_LOCAL_CRON !== 'false' && !process.env.VERCEL) {
    const { expireNow } = await import('./backend/handlers/cron');
    const run = () => expireNow().then((s) => console.log('[cron] vencimentos:', s)).catch((e) => console.error('[cron]', e.message));
    setTimeout(run, 30_000);
    setInterval(run, 6 * 3600 * 1000);
  }
}

start();

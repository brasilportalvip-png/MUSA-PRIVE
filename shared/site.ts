import { CITIES } from './cities.js';

export const SITE_NAME = 'Musa Privé';
export const SITE_URL = 'https://www.musaprive.net';
/** Chave pública do IndexNow (Bing, Yandex, Seznam, Naver). O arquivo /<chave>.txt fica em /public. */
export const INDEXNOW_KEY = '9e790a57844d0b214fe9351cbceb16d6';

/** Páginas estáticas institucionais geradas por scripts/generate-seo.ts */
export const STATIC_PAGES: { path: string; priority: number; changefreq: string }[] = [
  { path: '/', priority: 1.0, changefreq: 'hourly' },
  { path: '/acompanhantes', priority: 0.9, changefreq: 'daily' },
  { path: '/anuncie', priority: 0.9, changefreq: 'weekly' },
  { path: '/alternativa-fatal-model', priority: 0.8, changefreq: 'monthly' },
  { path: '/planos', priority: 0.8, changefreq: 'weekly' },
  { path: '/como-funciona', priority: 0.7, changefreq: 'monthly' },
  { path: '/seguranca', priority: 0.7, changefreq: 'monthly' },
  { path: '/perguntas-frequentes', priority: 0.7, changefreq: 'monthly' },
  { path: '/sobre', priority: 0.5, changefreq: 'monthly' },
  { path: '/contato', priority: 0.5, changefreq: 'monthly' },
  { path: '/termos-de-uso', priority: 0.4, changefreq: 'yearly' },
  { path: '/politica-de-privacidade', priority: 0.4, changefreq: 'yearly' },
  { path: '/politica-de-cookies', priority: 0.3, changefreq: 'yearly' },
  { path: '/aviso-legal', priority: 0.3, changefreq: 'yearly' },
  { path: '/mapa-do-site', priority: 0.3, changefreq: 'weekly' },
];

export const CITY_PAGES = CITIES.map((c) => ({ path: `/acompanhantes/${c.slug}`, priority: 0.8, changefreq: 'daily' }));

export const ALL_STATIC_PATHS = [...STATIC_PAGES, ...CITY_PAGES];

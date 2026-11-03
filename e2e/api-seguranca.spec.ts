import { test, expect } from '@playwright/test';

/** @api — relógio oficial, proteções da API e cabeçalhos de segurança */

test('@api relógio oficial do servidor (Brasília) sincronizado', async ({ request }) => {
  const r = await request.get('/api/time');
  expect(r.ok()).toBeTruthy();
  const d = await r.json();
  expect(d.timezone).toBe('America/Sao_Paulo');
  expect(Math.abs(d.now - Date.now())).toBeLessThan(5 * 60 * 1000);
  expect(d.local).toMatch(/\d{4}/);
});

test('@api saúde da API', async ({ request }) => {
  const r = await request.get('/api/health');
  expect(r.status()).toBe(200);
});

test('@api publicar anúncio sem login é bloqueado (401)', async ({ request }) => {
  const r = await request.post('/api/profiles/save', { data: { name: 'Teste', age: 25 } });
  expect(r.status()).toBe(401);
});

test('@api chamada vinda de outro site é bloqueada (403 - CSRF)', async ({ request }) => {
  const r = await request.post('/api/profiles/save', { data: {}, headers: { Origin: 'https://site-malicioso.com' } });
  expect(r.status()).toBe(403);
});

test('@api CORS não libera origens desconhecidas', async ({ request }) => {
  const r = await request.get('/api/time', { headers: { Origin: 'https://site-malicioso.com' } });
  expect(r.headers()['access-control-allow-origin']).toBeUndefined();
});

test('@api rotina de vencimentos e admin exigem autorização', async ({ request }) => {
  expect((await request.get('/api/cron/expire')).status()).toBe(401);
  expect((await request.post('/api/admin/action', { data: { action: 'runExpiry' } })).status()).toBe(401);
  expect((await request.get('/api/admin/stats')).status()).toBe(401);
});

test('@api não é possível criar pagamento sem login', async ({ request }) => {
  const r = await request.post('/api/payments/create-preference', { data: { planId: 'elite_seo' } });
  expect(r.status()).toBe(401);
});

test('@api webhook ignora notificação falsa (não credita nada)', async ({ request }) => {
  const r = await request.post('/api/payments/webhook', { data: { type: 'payment', data: { id: 'abc' } } });
  expect(r.status()).toBe(200);
  expect((await r.json()).ignored).toBeTruthy();
});

test('@api upload exige login', async ({ request }) => {
  expect((await request.post('/api/upload/sign', { data: { type: 'image' } })).status()).toBe(401);
});

test('@api cabeçalhos de segurança na página inicial', async ({ request }) => {
  const r = await request.get('/');
  const h = r.headers();
  expect(h['x-frame-options']).toBe('DENY');
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['referrer-policy']).toBeTruthy();
});

test('@api perfil inexistente responde 404 com noindex', async ({ request }) => {
  const r = await request.get('/perfil/nao-existe-abc123XYZ');
  expect(r.status()).toBe(404);
  expect(await r.text()).toContain('noindex');
});

test('@api página inexistente responde 404 de verdade (sem soft 404)', async ({ request }) => {
  const r = await request.get('/pagina-que-nao-existe-123');
  expect(r.status()).toBe(404);
});

test('@api Musa IA, "Disponível agora" e kit de divulgação exigem login', async ({ request }) => {
  expect((await request.post('/api/profiles/availability', { data: { profileId: 'abcdef123', hours: 4 } })).status()).toBe(401);
  expect((await request.post('/api/profiles/ai-refresh', { data: { profileId: 'abcdef123' } })).status()).toBe(401);
  expect((await request.get('/api/profiles/kit?profileId=abcdef123')).status()).toBe(401);
  expect((await request.post('/api/admin/action', { data: { action: 'postNow' } })).status()).toBe(401);
});

import { Req, Res, getHeader, getIp } from '../http.js';
import { TIMEZONE } from '../../shared/plans.js';

/** Relógio oficial do site: o navegador sincroniza com este horário (não confia no relógio do aparelho). */
export async function time(_req: Req, res: Res) {
  const now = Date.now();
  return res.status(200).json({
    now,
    iso: new Date(now).toISOString(),
    timezone: TIMEZONE,
    local: new Intl.DateTimeFormat('pt-BR', { timeZone: TIMEZONE, dateStyle: 'full', timeStyle: 'medium' }).format(new Date(now)),
  });
}

export async function location(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'private, max-age=3600');
  const vCity = getHeader(req, 'x-vercel-ip-city');
  if (vCity) {
    return res.status(200).json({
      status: 'success',
      city: decodeURIComponent(vCity),
      region: getHeader(req, 'x-vercel-ip-country-region'),
      country: getHeader(req, 'x-vercel-ip-country'),
    });
  }
  try {
    const ip = getIp(req);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,city,region,country&lang=pt-BR`, { signal: ctrl.signal });
    clearTimeout(t);
    const d: any = await r.json();
    if (d.status === 'success') return res.status(200).json({ status: 'success', city: d.city, region: d.region, country: d.country });
  } catch { /* ignora */ }
  return res.status(200).json({ status: 'fail' });
}

export async function health(_req: Req, res: Res) {
  return res.status(200).json({ ok: true, version: 'v2', serverTime: new Date().toISOString() });
}

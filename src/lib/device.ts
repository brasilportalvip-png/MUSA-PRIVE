/**
 * Identificação do aparelho para impedir teste grátis e bônus duplicados.
 * - deviceId: aleatório, persistido em localStorage + cookie (sobrevive a limpezas parciais)
 * - fingerprint: hash de características estáveis do navegador/aparelho
 * Os valores são enviados ao servidor, que só guarda o HASH com sal.
 */
const KEY = 'mp_did';

function readCookie(name: string) {
  return document.cookie.split('; ').find((c) => c.startsWith(name + '='))?.split('=')[1] || '';
}

export function getDeviceId(): string {
  let id = '';
  try { id = localStorage.getItem(KEY) || ''; } catch { /* modo privado */ }
  if (!id) id = readCookie(KEY);
  if (!id) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  try { localStorage.setItem(KEY, id); } catch { /* ignora */ }
  document.cookie = `${KEY}=${id}; max-age=${60 * 60 * 24 * 400}; path=/; SameSite=Lax; Secure`;
  return id;
}

let fpCache: string | null = null;

export async function getFingerprint(): Promise<string> {
  if (fpCache) return fpCache;
  const parts: string[] = [
    navigator.userAgent,
    navigator.language,
    (navigator.languages || []).join(','),
    String(navigator.hardwareConcurrency || ''),
    String((navigator as any).deviceMemory || ''),
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    String(window.devicePixelRatio || 1),
    Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    String(navigator.maxTouchPoints || 0),
  ];
  try {
    const c = document.createElement('canvas');
    c.width = 220; c.height = 40;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.textBaseline = 'top';
      ctx.font = "16px 'Arial'";
      ctx.fillStyle = '#f60';
      ctx.fillRect(10, 5, 100, 20);
      ctx.fillStyle = '#069';
      ctx.fillText('Musa Privé ✨ 2026', 4, 12);
      parts.push(c.toDataURL().slice(-120));
    }
  } catch { /* ignora */ }
  const data = new TextEncoder().encode(parts.join('|'));
  const digest = await crypto.subtle.digest('SHA-256', data);
  fpCache = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
  return fpCache;
}

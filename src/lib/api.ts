import { auth } from './firebase';
import { getDeviceId, getFingerprint } from './device';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

/** Chamada às rotas /api com token do Firebase + identificação do aparelho. */
export async function api<T = any>(path: string, opts: { method?: 'GET' | 'POST'; body?: any; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.auth !== false && auth.currentUser) {
    headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
  }
  try {
    headers['X-Device-Id'] = getDeviceId();
    headers['X-Fp'] = await getFingerprint();
  } catch { /* ignora */ }
  const res = await fetch(path, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data.error === 'string' ? data.error : data.error?.message || `Erro ${res.status} no servidor. Tente novamente em instantes.`;
    throw new ApiError(msg, res.status, data.code || data.error?.code);
  }
  return data as T;
}

/** Envio direto ao Cloudinary com assinatura do servidor (com barra de progresso). */
export async function uploadMedia(file: File, type: 'image' | 'video', onProgress?: (pct: number) => void): Promise<string> {
  const sig = await api<{ url: string; fields: Record<string, string | number>; maxBytes: number }>('/api/upload/sign', { body: { type } });
  if (file.size > sig.maxBytes) throw new ApiError(`Arquivo muito grande (máx. ${Math.round(sig.maxBytes / 1024 / 1024)} MB).`, 413);
  const form = new FormData();
  Object.entries(sig.fields).forEach(([k, v]) => form.append(k, String(v)));
  form.append('file', file);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', sig.url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const d = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && d.secure_url) resolve(d.secure_url);
        else reject(new ApiError(d?.error?.message || 'Falha no upload', xhr.status));
      } catch {
        reject(new ApiError('Falha no upload', xhr.status));
      }
    };
    xhr.onerror = () => reject(new ApiError('Sem conexão durante o upload', 0));
    xhr.send(form);
  });
}

/** Estatísticas (visualização / clique no WhatsApp) — nunca bloqueia a interface. */
export function track(profileId: string, kind: 'view' | 'contact') {
  try {
    const body = JSON.stringify({ profileId, kind });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }));
    else fetch('/api/track', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
  } catch { /* ignora */ }
}

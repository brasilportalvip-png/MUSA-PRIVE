import { auth, storage, atualizarContaConfirmada } from './firebase';
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { MEDIA_FOLDER, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from '../../shared/media';
import { getDeviceId, getFingerprint } from './device';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

/** Chamada às rotas /api com token do Firebase + identificação do aparelho. */
export async function api<T = any>(path: string, opts: { method?: 'GET' | 'POST'; body?: any; auth?: boolean } = {}): Promise<T> {
  try {
    return await apiUmaVez<T>(path, opts);
  } catch (e) {
    // Confirmou o e-mail mas a sessão ainda é a antiga: relê a conta, renova a sessão e tenta de novo uma vez.
    if (e instanceof ApiError && e.code === 'EMAIL_NOT_VERIFIED' && auth.currentUser && (await atualizarContaConfirmada().catch(() => false))) {
      return apiUmaVez<T>(path, opts);
    }
    throw e;
  }
}

async function apiUmaVez<T>(path: string, opts: { method?: 'GET' | 'POST'; body?: any; auth?: boolean }): Promise<T> {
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

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };

/** Envio direto ao Firebase Storage, na pasta da própria anunciante (com barra de progresso). */
export async function uploadMedia(file: File, type: 'image' | 'video', onProgress?: (pct: number) => void, tipo?: string): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new ApiError('Entre na sua conta para enviar fotos.', 401);
  const max = type === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > max) throw new ApiError(`Arquivo muito grande (máx. ${Math.round(max / 1024 / 1024)} MB).`, 413);
  const contentType = tipo || file.type || (type === 'video' ? 'video/mp4' : 'image/jpeg');
  const ext = EXT[contentType];
  if (!ext || !contentType.startsWith(type)) throw new ApiError(type === 'video' ? 'Envie o vídeo em MP4, MOV ou WEBM.' : 'Não consegui abrir esta foto. Tire um print dela e envie o print.', 415);
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const task = uploadBytesResumable(storageRef(storage, `${MEDIA_FOLDER}/${user.uid}/${name}`), file, { contentType, cacheControl: 'public, max-age=31536000' });
  return new Promise((resolve, reject) => {
    task.on(
      'state_changed',
      (s) => s.totalBytes && onProgress?.(Math.round((s.bytesTransferred / s.totalBytes) * 100)),
      (e: any) => reject(new ApiError(e?.code === 'storage/unauthorized' ? 'O envio de fotos foi recusado. Saia e entre de novo na sua conta e tente outra vez.' : 'Falha no envio. Confira sua internet e tente de novo.', 0, e?.code)),
      () => { getDownloadURL(task.snapshot.ref).then(resolve, () => reject(new ApiError('Falha no envio. Tente de novo.', 0))); },
    );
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

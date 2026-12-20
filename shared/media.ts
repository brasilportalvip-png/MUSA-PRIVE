/**
 * Fotos e vídeos ficam no Firebase Storage do próprio projeto (o Cloudinary não aceita sites adultos
 * e bloqueou a conta). Cada anunciante só grava na pasta dela: musa-prive/u/{uid}/...
 */
export const MEDIA_FOLDER = 'musa-prive/u';
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 150 * 1024 * 1024;
export const MAX_IMAGES = 8;
export const MAX_VIDEOS = 2;

const IMG_EXT = ['jpg', 'jpeg', 'jfif', 'pjpeg', 'png', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'avif', 'heic', 'heif'];
const VIDEO_OK: Record<string, string> = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const VIDEO_MIME_OK: Record<string, string> = { 'video/mp4': 'video/mp4', 'video/x-m4v': 'video/mp4', 'video/quicktime': 'video/quicktime', 'video/webm': 'video/webm' };

export interface TipoArquivo {
  kind: 'image' | 'video' | null;
  /** Foto HEIC/HEIF (iPhone e alguns Android): precisa ser convertida antes de ir para o site. */
  heic?: boolean;
  /** Tipo com que o vídeo é gravado no Storage (null = formato que o celular de quem visita não abre). */
  videoType?: string | null;
}

/** Descobre o que é o arquivo pelo tipo e, quando o celular não informa o tipo, pela extensão do nome. */
export function tipoDoArquivo(name: string, type: string): TipoArquivo {
  const ext = String(name || '').toLowerCase().split('.').pop() || '';
  const t = String(type || '').toLowerCase();
  if (t.startsWith('image/') || (!t && IMG_EXT.includes(ext)) || ext === 'heic' || ext === 'heif') {
    return { kind: 'image', heic: /hei[cf]/.test(t) || ext === 'heic' || ext === 'heif' };
  }
  if (t.startsWith('video/') || ['mp4', 'm4v', 'mov', 'webm', '3gp', '3g2', 'avi', 'mkv', 'wmv', 'flv', 'mpg', 'mpeg'].includes(ext)) {
    return { kind: 'video', videoType: VIDEO_MIME_OK[t] || VIDEO_OK[ext] || null };
  }
  return { kind: null };
}

/** Fotos e vídeos antigos do Cloudinary: a conta foi bloqueada e esses links não abrem mais. */
export function isMidiaAntigaQuebrada(url: string): boolean {
  return typeof url === 'string' && url.includes('res.cloudinary.com/');
}

/** Bucket padrão do projeto (ex.: musa-prive-17622.firebasestorage.app). */
export function defaultBucket(projectId: string | undefined, explicit?: string | undefined): string {
  return (explicit || (projectId ? `${projectId}.firebasestorage.app` : '')).trim();
}

/** Caminho do arquivo dentro do bucket, a partir do link de download do Firebase (ou null). */
export function storagePathFromUrl(url: string, bucket: string): string | null {
  if (!bucket || typeof url !== 'string') return null;
  const prefix = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/`;
  if (!url.startsWith(prefix)) return null;
  const encoded = url.slice(prefix.length).split('?')[0];
  try {
    const path = decodeURIComponent(encoded);
    return path.includes('..') ? null : path;
  } catch {
    return null;
  }
}

/** O link é uma mídia desta anunciante no Storage do projeto? */
export function isOwnStorageMedia(url: string, uid: string, bucket: string): boolean {
  const path = storagePathFromUrl(url, bucket);
  return !!path && !!uid && path.startsWith(`${MEDIA_FOLDER}/${uid}/`) && path.split('/').length === 4;
}

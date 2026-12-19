/**
 * Fotos e vídeos ficam no Firebase Storage do próprio projeto (o Cloudinary não aceita sites adultos
 * e bloqueou a conta). Cada anunciante só grava na pasta dela: musa-prive/u/{uid}/...
 */
export const MEDIA_FOLDER = 'musa-prive/u';
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 60 * 1024 * 1024;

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

import crypto from 'crypto';
import { HttpError, Req, Res, readJsonBody, assertSameOrigin } from '../http.js';
import { requireUser, rateLimit } from '../security.js';
import { getAdmin } from '../firebase.js';
import { defaultBucket, storagePathFromUrl } from '../../shared/media.js';

function cfg() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) throw new HttpError(503, 'Upload indisponível: configure o Cloudinary no .env.', 'NO_CLOUDINARY');
  return { cloudName, apiKey, apiSecret };
}

function sign(params: Record<string, string | number>, secret: string) {
  const str = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(str + secret).digest('hex');
}

/**
 * Upload direto do navegador para o Cloudinary com assinatura do servidor.
 * - só usuárias logadas; pasta exclusiva por usuária; formatos restritos
 * - evita o limite de 4,5 MB do corpo das funções da Vercel
 */
export async function signUpload(req: Req, res: Res) {
  assertSameOrigin(req);
  const user = await requireUser(req);
  await rateLimit('upload-sign', user.uid, 60, 3600);
  const body = await readJsonBody(req, 2000);
  const type = body.type === 'video' ? 'video' : 'image';
  const { cloudName, apiKey, apiSecret } = cfg();
  const timestamp = Math.floor(Date.now() / 1000);
  const params: Record<string, string | number> = {
    folder: `musa-prive/u/${user.uid}`,
    timestamp,
    allowed_formats: type === 'video' ? 'mp4,mov,webm' : 'jpg,jpeg,png,webp,heic',
    tags: `musa-prive,uid-${user.uid}`,
  };
  const signature = sign(params, apiSecret);
  return res.status(200).json({
    url: `https://api.cloudinary.com/v1_1/${cloudName}/${type}/upload`,
    fields: { ...params, api_key: apiKey, signature },
    maxBytes: type === 'video' ? 60 * 1024 * 1024 : 10 * 1024 * 1024,
  });
}

/** Guarda uma imagem do próprio site (ex.: capa dos posts) no Firebase Storage e devolve o link público. */
export async function storePublicImage(data: Buffer, contentType: string, path: string): Promise<string> {
  const bucketName = defaultBucket(process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT, process.env.FIREBASE_STORAGE_BUCKET);
  if (!bucketName) throw new Error('Storage não configurado');
  const token = crypto.randomUUID();
  await getAdmin().storage().bucket(bucketName).file(path).save(data, {
    resumable: false,
    contentType,
    metadata: { cacheControl: 'public, max-age=31536000', metadata: { firebaseStorageDownloadTokens: token } },
  });
  return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
}

/** Remove fotos/vídeos (Firebase Storage e Cloudinary antigo) quando o anúncio é excluído. */
export async function deleteProfileMedia(p: any) {
  const bucketName = defaultBucket(process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT, process.env.FIREBASE_STORAGE_BUCKET);
  const all: string[] = [...(p.images || []), ...(p.videos || []), p.image].filter((u: unknown) => typeof u === 'string');
  const paths = all.map((u) => storagePathFromUrl(u, bucketName)).filter((x): x is string => !!x);
  if (paths.length) {
    try {
      const bucket = getAdmin().storage().bucket(bucketName);
      for (const path of new Set(paths)) await bucket.file(path).delete().catch(() => {});
    } catch {
      /* Storage indisponível: o anúncio é excluído mesmo assim */
    }
  }
  await deleteCloudinaryMedia(p);
}

async function deleteCloudinaryMedia(p: any) {
  try {
    const { cloudName, apiKey, apiSecret } = cfg();
    const urls: string[] = [...(p.images || []), ...(p.videos || [])].filter((u: string) => typeof u === 'string' && u.includes(`res.cloudinary.com/${cloudName}/`));
    for (const u of urls) {
      const m = u.match(/\/(image|video)\/upload\/(?:v\d+\/)?(.+?)\.[a-z0-9]+$/i);
      if (!m) continue;
      const resourceType = m[1];
      const publicId = m[2];
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = sign({ public_id: publicId, timestamp }, apiSecret);
      const form = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: apiKey, signature });
      await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, { method: 'POST', body: form }).catch(() => {});
    }
  } catch {
    /* Cloudinary não configurado: ignora */
  }
}

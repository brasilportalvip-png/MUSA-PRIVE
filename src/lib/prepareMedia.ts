import imageCompression from 'browser-image-compression';
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, tipoDoArquivo } from '../../shared/media';

/**
 * Arruma a mídia no próprio celular antes de enviar: qualquer foto (HEIC do iPhone, PNG, GIF,
 * fotos enormes...) vira WEBP leve, no máximo 1600 px, já virada do jeito certo.
 * Vídeo vai como está, se for de um formato que abre no celular de quem visita.
 */
export class MidiaRecusada extends Error {}

const nomeCurto = (n: string) => (n.length > 28 ? `${n.slice(0, 25)}…` : n);

async function heicParaJpeg(file: File): Promise<File> {
  // Versão sem eval: funciona com a proteção (CSP) do site
  const { heicTo } = await import('heic-to/csp');
  const blob = await Promise.race([
    heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 }),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error('tempo')), 90_000)),
  ]);
  return new File([blob], file.name.replace(/\.(heic|heif)$/i, '') + '.jpg', { type: 'image/jpeg' });
}

export async function prepararFoto(file: File): Promise<File> {
  const tipo = tipoDoArquivo(file.name, file.type);
  let base = file;
  if (tipo.heic) {
    try {
      base = await heicParaJpeg(file);
    } catch {
      // Safari (iPhone) já abre HEIC sozinho: segue para a compressão normal
      base = file;
    }
  }
  try {
    const out = await imageCompression(base, { maxSizeMB: 1.2, maxWidthOrHeight: 1600, useWebWorker: true, fileType: 'image/webp', initialQuality: 0.85 });
    if (out && out.size > 0 && out.size <= MAX_IMAGE_BYTES) return new File([out], (file.name.replace(/\.[^.]+$/, '') || 'foto') + '.webp', { type: 'image/webp' });
  } catch { /* tenta o original abaixo */ }
  if (['image/jpeg', 'image/png', 'image/webp'].includes(base.type) && base.size <= MAX_IMAGE_BYTES) return base;
  throw new MidiaRecusada(`Não consegui abrir a foto ${nomeCurto(file.name)}. Tire um print dela e envie o print.`);
}

export function prepararVideo(file: File): { file: File; contentType: string } {
  const tipo = tipoDoArquivo(file.name, file.type);
  if (!tipo.videoType) throw new MidiaRecusada(`O vídeo ${nomeCurto(file.name)} está num formato que não abre no celular. Envie em MP4 ou MOV (o vídeo gravado pela câmera do celular serve).`);
  if (file.size > MAX_VIDEO_BYTES) throw new MidiaRecusada(`O vídeo ${nomeCurto(file.name)} tem ${Math.round(file.size / 1024 / 1024)} MB (máx. ${Math.round(MAX_VIDEO_BYTES / 1024 / 1024)} MB). Corte o vídeo para menos de 1 minuto e envie de novo.`);
  return { file, contentType: tipo.videoType };
}

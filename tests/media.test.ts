import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultBucket, isMidiaAntigaQuebrada, isOwnStorageMedia, storagePathFromUrl, tipoDoArquivo, MAX_IMAGES, MAX_VIDEO_BYTES } from '../shared/media';
import { readFileSync } from 'node:fs';

const B = 'musa-prive-17622.firebasestorage.app';
const url = (path: string) => `https://firebasestorage.googleapis.com/v0/b/${B}/o/${encodeURIComponent(path)}?alt=media&token=abc`;

test('bucket padrão do projeto', () => {
  assert.equal(defaultBucket('musa-prive-17622'), B);
  assert.equal(defaultBucket('x', 'outro.appspot.com'), 'outro.appspot.com');
  assert.equal(defaultBucket(undefined), '');
});

test('só aceita foto da própria anunciante, no Storage do projeto', () => {
  assert.equal(storagePathFromUrl(url('musa-prive/u/uid123/1-a.webp'), B), 'musa-prive/u/uid123/1-a.webp');
  assert.equal(isOwnStorageMedia(url('musa-prive/u/uid123/1-a.webp'), 'uid123', B), true);
  assert.equal(isOwnStorageMedia(url('musa-prive/u/outra/1-a.webp'), 'uid123', B), false); // pasta de outra pessoa
  assert.equal(isOwnStorageMedia(url('musa-prive/u/uid123/sub/1-a.webp'), 'uid123', B), false);
  assert.equal(isOwnStorageMedia(url('musa-prive/u/uid123/../outra/a.webp'), 'uid123', B), false);
  assert.equal(isOwnStorageMedia(url('musa-prive/u/uid123/1-a.webp').replace(B, 'bucket-alheio.appspot.com'), 'uid123', B), false);
  assert.equal(isOwnStorageMedia('https://res.cloudinary.com/x/image/upload/musa-prive/u/uid123/a.jpg', 'uid123', B), false);
  assert.equal(isOwnStorageMedia(url('musa-prive/u/uid123/1-a.webp'), '', B), false);
});

test('regras do Storage: grava só na própria pasta, foto até 10 MB e vídeo até 150 MB', () => {
  const rules = readFileSync('storage.rules', 'utf8');
  assert.match(rules, /match \/musa-prive\/u\/\{uid\}\/\{file\}/);
  assert.match(rules, /request\.auth\.uid == uid/);
  assert.match(rules, /image\/\(jpeg\|png\|webp\)'\) && request\.resource\.size < 10 \* 1024 \* 1024/);
  assert.match(rules, /video\/\(mp4\|quicktime\|webm\)'\) && request\.resource\.size < 150 \* 1024 \* 1024/);
  assert.equal(MAX_VIDEO_BYTES, 150 * 1024 * 1024);
  assert.match(rules, /match \/\{allPaths=\*\*\} \{\s*allow read: if true;\s*allow write: if false;/);
});

test('aceita foto e vídeo de qualquer celular, mesmo sem o tipo informado', () => {
  assert.deepEqual(tipoDoArquivo('IMG_0001.HEIC', ''), { kind: 'image', heic: true });
  assert.deepEqual(tipoDoArquivo('foto.heif', 'image/heif'), { kind: 'image', heic: true });
  assert.deepEqual(tipoDoArquivo('foto.jpg', 'image/jpeg'), { kind: 'image', heic: false });
  for (const [n, t] of [['a.png', 'image/png'], ['a.gif', 'image/gif'], ['a.bmp', ''], ['a.tiff', ''], ['a.avif', 'image/avif'], ['a.jfif', '']]) assert.equal(tipoDoArquivo(n, t).kind, 'image', n);
  assert.deepEqual(tipoDoArquivo('video.mov', 'video/quicktime'), { kind: 'video', videoType: 'video/quicktime' });
  assert.deepEqual(tipoDoArquivo('VID.MP4', ''), { kind: 'video', videoType: 'video/mp4' });
  assert.deepEqual(tipoDoArquivo('clip.m4v', 'video/x-m4v'), { kind: 'video', videoType: 'video/mp4' });
  assert.deepEqual(tipoDoArquivo('a.webm', 'video/webm'), { kind: 'video', videoType: 'video/webm' });
  // formatos que o celular de quem visita não abre: vira aviso, não some calado
  assert.deepEqual(tipoDoArquivo('a.3gp', 'video/3gpp'), { kind: 'video', videoType: null });
  assert.deepEqual(tipoDoArquivo('a.avi', ''), { kind: 'video', videoType: null });
  assert.deepEqual(tipoDoArquivo('doc.pdf', 'application/pdf'), { kind: null });
  assert.equal(MAX_IMAGES, 8);
});

test('fotos antigas do Cloudinary (conta bloqueada) são reconhecidas para liberar as vagas', () => {
  assert.equal(isMidiaAntigaQuebrada('https://res.cloudinary.com/dwxo2syew/image/upload/v1/musa-prive/u/x/a.png'), true);
  assert.equal(isMidiaAntigaQuebrada(url('musa-prive/u/uid123/1-a.webp')), false);
});

test('o formulário não ignora fotos caladas: avisa o limite e converte qualquer foto', () => {
  const form = readFileSync('src/components/CreateAdForm.tsx', 'utf8');
  assert.match(form, /accept="image\/\*,\.heic,\.heif" multiple/);
  assert.match(form, /accept="video\/\*" multiple/);
  assert.match(form, /ficaram`\} de fora/);
  assert.match(form, /isMidiaAntigaQuebrada/);
  assert.doesNotMatch(form, /continue;/);
  const prep = readFileSync('src/lib/prepareMedia.ts', 'utf8');
  assert.match(prep, /import\('heic-to\/csp'\)/);
  assert.match(prep, /fileType: 'image\/webp'/);
});

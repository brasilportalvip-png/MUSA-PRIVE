import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultBucket, isOwnStorageMedia, storagePathFromUrl } from '../shared/media';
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

test('regras do Storage: grava só na própria pasta, foto até 10 MB e vídeo até 60 MB', () => {
  const rules = readFileSync('storage.rules', 'utf8');
  assert.match(rules, /match \/musa-prive\/u\/\{uid\}\/\{file\}/);
  assert.match(rules, /request\.auth\.uid == uid/);
  assert.match(rules, /image\/\(jpeg\|png\|webp\)'\) && request\.resource\.size < 10 \* 1024 \* 1024/);
  assert.match(rules, /video\/\(mp4\|quicktime\|webm\)'\) && request\.resource\.size < 60 \* 1024 \* 1024/);
  assert.match(rules, /match \/\{allPaths=\*\*\} \{\s*allow read: if true;\s*allow write: if false;/);
});

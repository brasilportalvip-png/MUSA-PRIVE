import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

// Na Vercel as funções rodam como ES Modules: imports relativos PRECISAM terminar em .js
function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []));
}

test('imports relativos do servidor têm extensão .js (compatível com a Vercel)', () => {
  const bad: string[] = [];
  for (const f of [...walk('api'), ...walk('backend'), ...walk('shared')]) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      if (!/\.(js|json)$/.test(m[1])) bad.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('pacotes CommonJS importados de forma compatível com ESM', () => {
  for (const f of walk('backend')) {
    const src = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(src, /import \{[^}]+\} from 'mercadopago'/, f);
    assert.doesNotMatch(src, /import admin from 'firebase-admin'/, f);
  }
});

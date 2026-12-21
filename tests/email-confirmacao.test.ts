import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const ler = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('E-mail de confirmação tem botão "Continuar" que volta ao site', () => {
  const fb = ler('src/lib/firebase.ts');
  assert.match(fb, /sendEmailVerification\(user, \{ url: `\$\{window\.location\.origin\}\/\?email-confirmado=1`/);
  // domínio não autorizado: ainda envia o e-mail simples
  assert.match(fb, /continue-uri[\s\S]*await sendEmailVerification\(user\);/);
  assert.match(ler('src/components/AuthModal.tsx'), /enviarConfirmacaoEmail\(cred\.user\)/);
  assert.doesNotMatch(ler('src/components/UserDashboard.tsx'), /sendEmailVerification\(/);
});

test('Depois de confirmar, o site reconhece na hora (sem sair e entrar)', () => {
  const fb = ler('src/lib/firebase.ts');
  assert.match(fb, /await u\.reload\(\);[\s\S]*getIdToken\(true\)/);
  const ctx = ler('src/lib/AuthContext.tsx');
  assert.match(ctx, /visibilitychange/);
  assert.match(ctx, /checarEmail/);
  assert.match(ler('src/components/UserDashboard.tsx'), /data-testid="ja-confirmei"/);
  assert.match(ler('src/lib/api.ts'), /e\.code === 'EMAIL_NOT_VERIFIED'[\s\S]*atualizarContaConfirmada/);
  const app = ler('src/App.tsx');
  assert.match(app, /email-confirmado/);
  assert.match(app, /if \(authLoading\) return;/);
  assert.match(app, /setIntent\('create'\);\s*setShowAuth\('login'\);/);
});

test('E-mail que já tem conta: mensagem de ajuda para entrar ou recuperar a senha e reaproveitar a conta', () => {
  const a = ler('src/components/AuthModal.tsx');
  assert.match(a, /err\?\.code === 'auth\/email-already-in-use'[\s\S]*setContaExistente\(true\)/);
  assert.match(a, /data-testid="conta-existente"/);
  assert.match(a, /Entrar com este e-mail/);
  assert.match(a, /sendPasswordResetEmail\(auth, form\.email\.trim\(\)\)/);
});

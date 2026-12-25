import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pagamentoNaoExiste } from '../backend/handlers/payments';

test('aviso de pagamento: só ignora quando o pagamento não existe; falha de rede pede novo aviso', () => {
  assert.equal(pagamentoNaoExiste({ status: 404, message: 'Payment not found' }), true);
  assert.equal(pagamentoNaoExiste({ status: 500 }), false);
  assert.equal(pagamentoNaoExiste({ status: 401 }), false);
  assert.equal(pagamentoNaoExiste(new Error('network timeout')), false);
  assert.equal(pagamentoNaoExiste(undefined), false);
});

test('logo do topo: quem esconde é a caixa de fora (o Logo já é inline-flex e venceria o "hidden")', () => {
  const src = readFileSync(new URL('../src/components/Header.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /<Logo[^>]*className="[^"]*hidden/);
});

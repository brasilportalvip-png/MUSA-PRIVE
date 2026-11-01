import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, normalizeEmail, moderate, clean, stripContacts } from '../backend/sanitize';
import { matchCity, CITIES } from '../shared/cities';

test('telefone normalizado com DDI 55 (detecta duplicados escritos de formas diferentes)', () => {
  assert.equal(normalizePhone('(11) 9 8765-4321'), '5511987654321');
  assert.equal(normalizePhone('+55 11 98765-4321'), '5511987654321');
  assert.equal(normalizePhone('005511987654321'), '5511987654321');
});

test('e-mail normalizado (gmail com pontos e +alias contam como o mesmo)', () => {
  assert.equal(normalizeEmail('Ana.Silva+teste@GMAIL.com'), 'anasilva@gmail.com');
  assert.equal(normalizeEmail('ana@googlemail.com'), 'ana@gmail.com');
  assert.equal(normalizeEmail('ana.s+x@outlook.com'), 'ana.s@outlook.com');
});

test('moderação bloqueia menores, exploração, drogas, violência e golpes', () => {
  for (const t of ['sou novinha', 'tenho 17 anos', 'colegial safadinha', 'vendo cocaína', 'pix antecipado obrigatório', 'atentado', 'agenciada pelo meu cafetão']) {
    assert.throws(() => moderate(t), /proibid/i, t);
  }
});

test('moderação permite texto normal', () => {
  assert.doesNotThrow(() => moderate('Morena carinhosa, 25 anos, atendo em Moema com local próprio. Trabalho há 15 anos com eventos.'));
});

test('limpeza remove HTML, controle e limita tamanho', () => {
  assert.equal(clean('<script>alert(1)</script>Olá', 100), 'alert(1)Olá');
  assert.equal(clean('a'.repeat(50), 10).length, 10);
  assert.equal(clean('a\u0000b​c', 10), 'abc');
});

test('descrição sem links e e-mails', () => {
  assert.equal(stripContacts('veja https://x.com e www.y.com ou a@b.com').replace(/\s+/g, ' ').trim(), 'veja e ou');
});

test('cidades: casamento por texto livre e slugs únicos', () => {
  assert.equal(matchCity('Moema, São Paulo - SP')?.slug, 'sao-paulo-sp');
  assert.equal(matchCity('Santo André')?.slug, 'santo-andre-sp');
  assert.equal(matchCity('Rio de Janeiro')?.slug, 'rio-de-janeiro-rj');
  assert.equal(new Set(CITIES.map((c) => c.slug)).size, CITIES.length);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAROT_PLAN, whatsappLink, formatWhatsapp, formatBRL, bookingMessage, specialReference, parseSpecialReference, getSpecialPlan } from '../shared/specialPlans';

test('Plano Especial tarot: dados corretos (78 cartas, 1 hora, R$ 290, até 3 dias)', () => {
  assert.equal(TAROT_PLAN.title, 'Magia do Tarot: o Reino Encantado das Cartas');
  assert.equal(TAROT_PLAN.professional, 'Jogo com o Cigano');
  assert.equal(TAROT_PLAN.price, 290);
  assert.equal(TAROT_PLAN.deliveryDays, 3);
  assert.equal(formatBRL(TAROT_PLAN.price), '290,00');
  assert.ok(TAROT_PLAN.details.some((d) => d.includes('78 cartas')));
  assert.ok(TAROT_PLAN.details.some((d) => d.includes('1 hora')));
  assert.ok(TAROT_PLAN.details.some((d) => /vídeo no WhatsApp/.test(d) && /foto e áudio/.test(d)));
});

test('Agendamento já vai com o comprovante (nº do pagamento e do pedido) para o WhatsApp (22) 99857-9764', () => {
  const msg = bookingMessage(TAROT_PLAN, { orderId: 'esp_abc12345', paymentId: '987654321' });
  assert.match(msg, /COMPROVANTE DO PAGAMENTO/);
  assert.match(msg, /Pagamento Mercado Pago nº 987654321/);
  assert.match(msg, /Pedido no site: esp_abc12345/);
  assert.match(msg, /anexo o print do comprovante/);
  assert.match(msg, /até 3 dias/);
  const href = whatsappLink(TAROT_PLAN, msg);
  assert.ok(href.startsWith('https://wa.me/5522998579764?text='));
  assert.equal(decodeURIComponent(href.split('text=')[1]), msg);
  assert.equal(formatWhatsapp(TAROT_PLAN.whatsapp), '(22) 99857-9764');
  assert.match(bookingMessage(TAROT_PLAN), /Segue o comprovante em anexo/);
});

test('Referência do Mercado Pago do plano especial não se confunde com plano de anúncio', () => {
  const ref = specialReference('esp_abc12345', 'tarot-marselha');
  assert.deepEqual(parseSpecialReference(ref), { orderId: 'esp_abc12345', planId: 'tarot-marselha' });
  assert.equal(parseSpecialReference('perfil123|vip|uid9'), null, 'referência de plano de anúncio');
  assert.equal(parseSpecialReference('special|esp_abc12345|plano-falso'), null);
  assert.equal(parseSpecialReference('special|../x|tarot-marselha'), null);
  assert.equal(getSpecialPlan('__proto__'), null);
});

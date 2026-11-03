import { test, expect, Page } from '@playwright/test';

/**
 * @ui — teste de usuário real: abre o site como um visitante faria e usa as funções.
 * @conta — fluxo logado (só roda se E2E_EMAIL e E2E_PASSWORD estiverem no .env).
 */

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('@ui entra direto no site (sem janela de idade) e mostra logo, título e vitrine', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/acompanhantes de luxo/i);
  await expect(page.getByText('Conteúdo para maiores de 18 anos')).toHaveCount(0);
  // o logo existe em versões para celular e computador: confere o que está visível
  await expect(page.locator('img[alt*="Musa Privé"]:visible').first()).toBeVisible();
  await expect(page.locator('#vitrine')).toBeVisible();
  // vitrine: perfis OU mensagem de vazio — nunca quebrada
  await expect(page.locator('#vitrine article').first().or(page.getByText(/Nenhuma musa encontrada/))).toBeVisible({ timeout: 30_000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('@ui banner principal carrega e o botão "Entre e descubra" leva à vitrine', async ({ page }) => {
  await page.goto('/');
  const banner = page.locator('img[src*="hero"]').first();
  await expect(banner).toBeVisible();
  expect(await banner.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(500);
  await page.getByRole('button', { name: /entre e descubra/i }).click();
  await expect(page.locator('#vitrine')).toBeInViewport({ timeout: 5000 });
});

test('@ui relógio oficial (Brasília) aparece e anda', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'relógio fica no topo da versão computador');
  await page.goto('/');
  const clock = page.locator('header time').first();
  await expect(clock).toContainText(/\d{2}:\d{2}:\d{2}/);
  const t1 = await clock.textContent();
  await page.waitForTimeout(2200);
  expect(await clock.textContent()).not.toBe(t1);
});

test('@ui pop-up de chamada para ação aparece e some em no máximo 3 segundos', async ({ page }) => {
  await page.goto('/');
  const popup = page.locator('[aria-live="polite"] > div');
  await expect(popup).toBeVisible({ timeout: 20_000 });
  const start = Date.now();
  await expect(popup).toHaveCount(0, { timeout: 6000 });
  expect(Date.now() - start).toBeLessThanOrEqual(3800); // 3s + animação de saída
});

test('@ui página de planos mostra os 4 planos com preços corretos', async ({ page, isMobile }) => {
  await page.goto('/?planos=1');
  for (const name of ['PLANO ELITE SEO', 'PLANO VIP', 'PLANO TURBO', 'PLANO FREE']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  for (const price of ['52,00', '45,00', '39,00', '0,00']) await expect(page.getByText(price, { exact: true })).toBeVisible();
  await expect(page.getByText(/somados/).first()).toBeVisible();
  void isMobile;
});

test('@ui anunciar sem login abre cadastro e valida senha e termos (sem criar conta)', async ({ page }) => {
  await page.goto('/?anunciar=1');
  await expect(page.getByRole('dialog', { name: /criar minha conta/i })).toBeVisible();
  await page.getByPlaceholder('Como devemos te chamar?').fill('Teste Automático');
  await page.getByPlaceholder('voce@email.com').fill(`teste.${Date.now()}@exemplo.com`);
  await page.getByPlaceholder('Mínimo 8 caracteres').fill('123');
  await page.getByRole('button', { name: /criar conta grátis/i }).click();
  await expect(page.getByText(/pelo menos 8 caracteres/)).toBeVisible();
  await page.getByPlaceholder('Mínimo 8 caracteres').fill('SenhaForte123');
  await page.getByRole('button', { name: /criar conta grátis/i }).click();
  await expect(page.getByText(/18 anos ou mais e aceitar/)).toBeVisible();
});

test('@ui login com senha errada mostra mensagem clara', async ({ page }) => {
  await page.goto('/?painel=1');
  await expect(page.getByRole('dialog', { name: /bem-vinda de volta/i })).toBeVisible();
  await page.getByPlaceholder('voce@email.com').fill(`naoexiste.${Date.now()}@exemplo.com`);
  await page.getByPlaceholder('••••••••').fill('senhaerrada123');
  await page.getByRole('dialog').getByRole('button', { name: /^entrar$/i }).click();
  // a mensagem precisa aparecer DENTRO da janela de login
  await expect(page.getByRole('dialog').getByText(/incorretos|tentativas|conexão|indispon/i)).toBeVisible({ timeout: 20_000 });
});

test('@ui abrir perfil, favoritar e fechar (se houver perfis)', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('#vitrine article').first();
  const hasCard = await card.isVisible({ timeout: 20_000 }).catch(() => false);
  test.skip(!hasCard, 'nenhum perfil público no momento');
  await card.getByRole('button', { name: /favoritas/i }).click();
  await card.locator('a').first().click();
  await expect(page).toHaveURL(/\/perfil\//);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('link', { name: /whatsapp/i })).toBeVisible();
  await expect(dialog.getByRole('button', { name: /denunciar/i })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('@ui filtros e busca funcionam', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^elite$/i }).first().click();
  await expect(page.locator('#vitrine')).toBeInViewport({ timeout: 5000 });
  await page.getByPlaceholder('Nome, bairro ou estilo...').fill('zzzz-nao-existe');
  await page.getByRole('button', { name: /^buscar$/i }).click();
  await expect(page.getByText(/Nenhuma musa encontrada/)).toBeVisible();
  await page.getByRole('button', { name: /limpar filtros/i }).click();
});

test('@ui páginas de cidade e legais abrem a partir do rodapé', async ({ page }) => {
  await page.goto('/');
  await page.locator('footer').getByRole('link', { name: 'Termos de Uso' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Termos/);
  await page.goto('/acompanhantes/sao-paulo-sp');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('São Paulo');
  await expect(page.locator('#perfis-cidade')).not.toContainText('Carregando', { timeout: 20_000 });
});

test('@mobile celular: menu inferior visível e sem rolagem lateral', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só no celular');
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: /navegação rápida/i })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('@conta login real, painel com contagem regressiva', async ({ page }) => {
  const email = process.env.E2E_EMAIL;
  const pass = process.env.E2E_PASSWORD;
  test.skip(!email || !pass, 'preencha E2E_EMAIL e E2E_PASSWORD no .env para testar o login real');
  await page.goto('/?painel=1');
  await page.getByPlaceholder('voce@email.com').fill(email!);
  await page.getByPlaceholder('••••••••').fill(pass!);
  await page.getByRole('dialog').getByRole('button', { name: /^entrar$/i }).click();
  await expect(page.getByText('Painel da anunciante')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Tempo restante no ar|Crie seu anúncio/).first()).toBeVisible();
});

// ------------------------------------------------------------------ Musa IA + estratégia (v2.3)
test('@ui filtro "Disponível agora" funciona e a vitrine nunca quebra', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: /disponível agora/i }).first().click();
  await expect(page.locator('#vitrine h2').first()).toContainText(/disponíveis/i);
  await expect(page.locator('#vitrine article').first().or(page.getByText(/Nenhuma musa encontrada/))).toBeVisible({ timeout: 30_000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('@ui filtro "Perto de mim" usa a localização do aparelho', async ({ page, context }) => {
  const errors = watchErrors(page);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -22.9, longitude: -47.06 }); // Campinas
  await page.goto('/');
  await page.getByRole('button', { name: /perto de mim/i }).first().click();
  await expect(page.locator('#vitrine h2').first()).toContainText(/perto de/i);
  await expect(page.locator('#vitrine article').first().or(page.getByText(/Nenhuma musa encontrada/))).toBeVisible({ timeout: 30_000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('@ui página "Novidades da Musa" (post diário) abre no celular e no computador', async ({ page }) => {
  const r = await page.goto('/novidades');
  expect(r?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/novidades da musa/i);
  await expect(page.getByRole('link', { name: /anunciar grátis/i }).first()).toBeVisible();
});

test('@ui página "Alternativa à Fatal Model" mostra o diferencial: anunciar e mudar de cidade grátis', async ({ page }) => {
  await page.goto('/alternativa-fatal-model');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/alternativa/i);
  await expect(page.getByText(/mudança de cidade é sempre grátis/i).first()).toBeAttached();
});

test('@ui página de cidade fala de turnê e mudança de cidade grátis', async ({ page }) => {
  await page.goto('/acompanhantes/campinas-sp');
  await expect(page.getByRole('heading', { name: /GP, garotas de programa e acompanhantes de luxo em Campinas/i })).toBeVisible();
  await expect(page.getByText(/agenda de turnê/i).first()).toBeVisible();
});

test('@ui Plano Especial de tarot: aparece nos planos e na home, contrata igual aos outros planos', async ({ page }) => {
  await page.goto('/?planos=1');
  const card = page.getByTestId('special-plan');
  await expect(card).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Magia do Tarot: o Reino Encantado das Cartas' })).toBeVisible();
  await expect(card.getByText('Jogo com o Cigano')).toBeVisible();
  await expect(card.getByText(/78 cartas/)).toBeVisible();
  await expect(card.getByText('290,00', { exact: true })).toBeVisible();
  await expect(card.getByTestId('special-plan-steps')).toContainText('até 3 dias');
  const zap = card.getByTestId('special-plan-whatsapp');
  await expect(zap).toHaveAttribute('href', /^https:\/\/wa\.me\/5522998579764\?text=/);
  await expect(zap).toHaveAttribute('href', /COMPROVANTE/);
  await expect(zap.locator('svg')).toBeVisible();
  // Mesmo processo dos outros planos: sem login, abre o cadastro
  await card.getByTestId('special-plan-buy').click();
  await expect(page.getByRole('dialog', { name: /criar minha conta/i })).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('special-plan-banner')).toBeVisible();
});

test('@ui volta do Mercado Pago no plano de tarot: pede o comprovante no WhatsApp e avisa o prazo de 3 dias', async ({ page }) => {
  await page.route('**/api/payments/special-order**', (r) => r.fulfill({ json: { orderId: 'esp_teste12345', planId: 'tarot-marselha', status: 'paid', paid: true, paymentId: '123456789' } }));
  await page.goto('/?especial=esp_teste12345&pagamento=sucesso&payment_id=123456789');
  const box = page.getByTestId('special-order-return');
  await expect(box).toBeVisible();
  await expect(box.getByText('Pagamento aprovado!', { exact: false })).toBeVisible();
  await expect(box).toContainText('até 3 dias');
  const zap = box.getByTestId('special-order-whatsapp');
  const href = decodeURIComponent((await zap.getAttribute('href')) || '');
  expect(href).toContain('wa.me/5522998579764');
  expect(href).toContain('Pagamento Mercado Pago nº 123456789');
  expect(href).toContain('Pedido no site: esp_teste12345');
});

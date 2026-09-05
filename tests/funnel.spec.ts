import { test, expect } from '@playwright/test';
import { revealAll, SECTION_ORDER } from './_utils';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await revealAll(page);
});

test('ordem das seções segue o funil', async ({ page }) => {
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll('body > section[id]')].map((s) => s.id)
  );
  expect(ids.filter((id) => SECTION_ORDER.includes(id))).toEqual(SECTION_ORDER);
});

test('CTA do "Pra quem é" pré-seleciona a turma no form', async ({ page }) => {
  await page.locator('#pra-quem [data-turma="Kids"] .more').first().click();
  await expect(page.locator('#turma')).toHaveValue('Kids');
  const lead = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('imperial_lead') || '{}')
  );
  expect(lead).toMatchObject({ turma: 'Kids', origem: 'pra-quem' });
});

test('todo CTA primário aponta pra #aula e carrega data-origem', async ({ page }) => {
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll('a.btn-primary')]
      .filter((b) => !b.closest('form') && !b.closest('#bookingModal'))
      // Links externos (WhatsApp de consulta de plano) não são CTA de funil.
      .filter((b) => !(b.getAttribute('href') || '').startsWith('http'))
      .filter((b) => b.getAttribute('href') !== '#aula' || !(b as HTMLElement).dataset.origem)
      .map((b) => (b.textContent || '').trim().slice(0, 40))
  );
  expect(bad).toEqual([]);
});

test('clicar num horário registra dia/hora no lead e abre o modal', async ({ page }) => {
  // No celular a grade some e a lista mostra só o dia selecionado pelos
  // chips — pegar o primeiro .session do DOM pegaria um card escondido.
  const cell = page
    .locator('#horarios .cell.session:visible, #horarios .schedule-list .session:visible')
    .first();
  await cell.scrollIntoViewIfNeeded();
  await cell.click();
  await expect(page.locator('#bookingModal')).toBeVisible();
  const lead = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('imperial_lead') || '{}')
  );
  expect(lead.dia).toBeTruthy();
  expect(lead.hora).toBeTruthy();
});

test('FAQ abre um por vez e registra o evento', async ({ page }) => {
  const items = page.locator('#duvidas details');
  await items.nth(0).locator('summary').click();
  await items.nth(1).locator('summary').click();
  expect(await items.nth(0).getAttribute('open')).toBeNull();
  const n = await page.evaluate(
    () => (window as any).dataLayer.filter((e: any) => e.event === 'faq_open').length
  );
  expect(n).toBe(2);
});

test('planos: destaque com badge, Kids com horário e preço, CTAs válidos', async ({ page }) => {
  await expect(page.locator('#planos .plan.is-featured .badge')).toHaveText(/Mais escolhido/);
  await expect(page.locator('#planos .plan-kids')).toContainText(/Ter.*Qui.*17h/);
  await expect(page.locator('#planos .plan-kids .price')).toContainText(/R\$|Consultar/);
  // 4 planos: 3 adulto + Kids. Cada um tem exatamente um CTA.
  await expect(page.locator('#planos .plan')).toHaveCount(4);
  const ctas = await page.locator('#planos .plan a.btn').count();
  expect(ctas).toBe(4);
});

test('mensagem do WhatsApp carrega turma, origem e hashtags', async ({ page, context }) => {
  await page.route('**/api/aula-experimental', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  );
  await page.locator('#pra-quem [data-turma="Iniciante"] .more').first().click();
  await page.fill('#nome', 'Teste Playwright');
  await page.fill('#whatsapp', '71999999999');
  const [popup] = await Promise.all([
    context.waitForEvent('page'),
    page.click('#trialForm button[type=submit]'),
  ]);
  const url = decodeURIComponent(popup.url());
  // wa.me redireciona para api.whatsapp.com; o popup para na URL final.
  expect(url).toMatch(/(wa\.me|api\.whatsapp\.com).*5571992403473/);
  expect(url).toMatch(/Iniciante/);
  expect(url).toMatch(/#site/);
  expect(url).toMatch(/#pra-quem/);
});

test('submit leva pra /obrigado com turma e origem, e dispara lead_complete', async ({ page, context }) => {
  await page.route('**/api/aula-experimental', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  );
  await page.locator('#pra-quem [data-turma="Kids"] .more').first().click();
  await page.fill('#nome', 'Teste');
  await page.fill('#whatsapp', '71999999999');
  // O submit abre o popup do WhatsApp E navega a aba atual 900ms depois.
  // Colocar o waitForURL no mesmo Promise.all do click faz o click ser
  // interrompido pela navegação — espera-se a navegação depois dele.
  const popup = context.waitForEvent('page');
  await page.click('#trialForm button[type=submit]');
  await popup;
  await page.waitForURL(/obrigado\?.*turma=Kids/, { timeout: 15000 });
  await expect(page.locator('#waBtn')).toBeVisible();
  const done = await page.evaluate(() =>
    (window as any).dataLayer.some((e: any) => e.event === 'lead_complete')
  );
  expect(done).toBe(true);
});

test('utm_source vira hashtag na mensagem do WhatsApp', async ({ page, context }) => {
  await page.goto('/?utm_source=instagram&utm_campaign=reposicionamento');
  await revealAll(page);
  await page.route('**/api/aula-experimental', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  );
  await page.locator('#pra-quem [data-turma="Adulto"] .more').first().click();
  await page.fill('#nome', 'Teste');
  await page.fill('#whatsapp', '71999999999');
  const [popup] = await Promise.all([
    context.waitForEvent('page'),
    page.click('#trialForm button[type=submit]'),
  ]);
  expect(decodeURIComponent(popup.url())).toMatch(/#instagram/);
});

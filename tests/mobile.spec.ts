import { test, expect } from '@playwright/test';
import { revealAll } from './_utils';

// A forma com callback só recebe as fixtures; o nome do projeto vem do
// test.info() dentro do próprio beforeEach.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'mobile', 'só no projeto mobile');
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await revealAll(page);
});

test('sticky CTA aparece depois do hero e some no #aula', async ({ page }) => {
  await expect(page.locator('#stickyCta')).toBeHidden();
  await page.locator('#metodologia').scrollIntoViewIfNeeded();
  await expect(page.locator('#stickyCta')).toBeVisible();
  await expect(page.locator('#nav .nav-cta')).toBeHidden();
  await page.locator('#aula').scrollIntoViewIfNeeded();
  await expect(page.locator('#stickyCta')).toBeHidden();
});

test('horários usam chips por dia e mostram um dia só', async ({ page }) => {
  await expect(page.locator('#scheduleGrid')).toBeHidden();
  await expect(page.locator('#horarios .day-chips [role=tab]')).toHaveCount(5);
  const visiveis = await page.locator('#scheduleList .day:visible').count();
  expect(visiveis).toBe(1);
  await page.locator('#horarios .day-chips [role=tab]', { hasText: 'Qui' }).click();
  await expect(page.locator('#scheduleList .day:visible .day-name')).toContainText('Qui');
});

test('pilares são carrossel com snap horizontal', async ({ page }) => {
  const g = page.locator('#metodologia .method-grid');
  expect(await g.evaluate((e) => getComputedStyle(e).scrollSnapType)).toContain('x');
  expect(await g.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  await expect(page.locator('#metodologia .method-dots i')).toHaveCount(4);
});

test('Instagram em 2 colunas', async ({ page }) => {
  const cols = await page
    .locator('#alunos .insta-group .insta-grid')
    .first()
    .evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  expect(cols).toBe(2);
});

test('form de aula vem antes dos perks', async ({ page }) => {
  const formTop = await page.locator('#trialForm').evaluate((e) => e.getBoundingClientRect().top);
  const perksTop = await page.locator('#aula .perks').evaluate((e) => e.getBoundingClientRect().top);
  expect(formTop).toBeLessThan(perksTop);
});

test('modal fechado não ocupa layout', async ({ page }) => {
  const d = await page.locator('#methodModal').evaluate((e) => getComputedStyle(e).display);
  expect(d).toBe('none');
});

test('bloco do guia é clicável e tem foto em cada passo', async ({ page }) => {
  await expect(page.locator('#primeira-aula .guia-card')).toHaveCount(3);
  await expect(page.locator('#primeira-aula .guia-card img')).toHaveCount(3);
  const links = page.locator('#primeira-aula .guia-card .guia-link');
  await expect(links).toHaveCount(3);
  for (const l of await links.all()) {
    expect(await l.getAttribute('href')).toBeTruthy();
  }
  await expect(page.locator('#primeira-aula a[download]')).toHaveCount(2);
});

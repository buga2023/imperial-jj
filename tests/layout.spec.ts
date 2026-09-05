import { test, expect } from '@playwright/test';
import { revealAll } from './_utils';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await revealAll(page);
});

test('sem scroll horizontal', async ({ page }) => {
  const { sw, iw } = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
  }));
  expect(sw).toBeLessThanOrEqual(iw);
});

test('nenhum elemento visível ultrapassa a viewport', async ({ page }) => {
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return (
          r.width > 0 &&
          cs.visibility !== 'hidden' &&
          cs.position !== 'fixed' &&
          // decorativos que giram: a bbox de um quadrado rotacionado excede o pai,
          // mas ficam clipados por overflow:clip no hero. Não é overflow de layout.
          !e.closest('.hero-watermark,.hero-logo,[hidden],dialog:not([open])') &&
          r.right > window.innerWidth + 1
        );
      })
      .map((e) => e.tagName + '.' + [...e.classList].join('.'))
      .slice(0, 20)
  );
  expect(bad).toEqual([]);
});

test('alvos de toque >= 44px', async ({ page }) => {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('a,button,summary,[role=button]')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          (r.height < 44 || r.width < 44) &&
          !e.closest('footer, .legal, .faq-item p')
        );
      })
      .map((e) => {
        const r = e.getBoundingClientRect();
        return `${e.tagName}.${[...e.classList].join('.')} ${Math.round(r.width)}x${Math.round(r.height)}`;
      })
      .slice(0, 20)
  );
  expect(small).toEqual([]);
});

test('altura total dentro da meta', async ({ page }, info) => {
  const h = await page.evaluate(() => document.body.scrollHeight);
  const max = info.project.name === 'mobile' ? 12000 : 22000;
  expect(h).toBeLessThanOrEqual(max);
});

test('nenhuma imagem/vídeo maior que o container', async ({ page }) => {
  // offsetWidth = caixa de layout. getBoundingClientRect inclui transform, e
  // um scale decorativo (o logo do FAB, scale(1.16)) não é overflow de layout.
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll('img,video')]
      .filter((m) => getComputedStyle(m).transform === 'none')
      .filter((m) => (m as HTMLElement).offsetWidth > ((m.parentElement as HTMLElement)?.clientWidth ?? 0) + 1)
      .map((m) => m.tagName + " " + (m as HTMLElement).offsetWidth + " em ." + m.parentElement?.className)
  );
  expect(bad).toEqual([]);
});

test('modal fechado não ocupa layout', async ({ page }) => {
  const displays = await page.evaluate(() =>
    ['methodModal', 'bookingModal']
      .map((id) => document.getElementById(id))
      .filter(Boolean)
      .map((el) => `${el!.id}:${getComputedStyle(el!).display}`)
  );
  for (const d of displays) expect(d).toContain(':none');
});

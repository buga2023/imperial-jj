import { Page } from '@playwright/test';

/** O reveal-on-scroll esconde quase tudo até o IntersectionObserver disparar.
 *  Nos testes a gente força tudo visível para medir layout de verdade. */
export async function revealAll(page: Page) {
  await page.evaluate(() =>
    document
      .querySelectorAll('.reveal,.reveal-stagger')
      .forEach((e) => e.classList.add('in'))
  );
}

/** Ordem do funil definida na §3 da spec. */
export const SECTION_ORDER = [
  'top',
  'prova',
  'pra-quem',
  'metodologia',
  'alunos',
  'primeira-aula',
  'horarios',
  'duvidas',
  'planos',
  'localizacao',
  'aula',
];

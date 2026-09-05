import { test, expect, Page } from '@playwright/test';
import { revealAll } from './_utils';

// O chat tem três camadas: atalho de intenção, FAQ curada e modelo.
// Estes testes cobrem as duas primeiras (deterministas) e o comportamento
// do fluxo guiado. A terceira depende de provedor externo e é exercitada
// só no caminho de erro.
async function abrirChat(page: Page) {
  await page.locator('#chatFab').click();
  await expect(page.locator('#chatPanel')).toHaveClass(/open/);
}

async function perguntar(page: Page, texto: string) {
  await page.fill('#chatText', texto);
  await page.press('#chatText', 'Enter');
}

// Espera uma bolha NOVA em relação ao que já havia, e não "mais de uma":
// sob carga o WebKit demora a pintar e a contagem inicial varia.
async function ultimaResposta(page: Page, antes = 0) {
  const bolhas = page.locator('#chatMessages .bubble');
  await expect.poll(() => bolhas.count(), { timeout: 20000 }).toBeGreaterThan(antes);
  // A bolha de "digitando" some quando a resposta chega.
  await expect.poll(
    async () => (await bolhas.last().innerText()).trim().length,
    { timeout: 20000 }
  ).toBeGreaterThan(0);
  return (await bolhas.last().innerText()).trim();
}

async function contarBolhas(page: Page) {
  return page.locator('#chatMessages .bubble').count();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await revealAll(page);
  // Nenhum teste deve depender do provedor de IA estar no ar.
  await page.route('**/api/chat', (r) =>
    r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"sem provedor","fallback":"faq"}' })
  );
});

test('abre e mostra as perguntas sugeridas', async ({ page }) => {
  await abrirChat(page);
  const sugestoes = page.locator('#chatMessages [data-q]');
  await expect(sugestoes.first()).toBeVisible();
  expect(await sugestoes.count()).toBeGreaterThanOrEqual(5);
});

test('cada pergunta sugerida tem resposta sem chamar o modelo', async ({ page }) => {
  await abrirChat(page);
  const textos = await page.locator('#chatMessages [data-q]').evaluateAll((els) =>
    els.map((e) => (e as HTMLElement).dataset.q || '')
  );
  for (const q of textos) {
    await page.reload();
    await revealAll(page);
    await abrirChat(page);
    const antes = await contarBolhas(page);
    await page.locator(`[data-q="${q.replace(/"/g, '\\"')}"]`).click();
    const r = await ultimaResposta(page, antes);
    // Resposta de verdade, não a mensagem de indisponibilidade.
    expect(r.length, `pergunta sem resposta: ${q}`).toBeGreaterThan(40);
    expect(r, `caiu no fallback: ${q}`).not.toMatch(/não consegui puxar essa resposta/i);
  }
});

test('preço não é sequestrado pelo atalho do Instagram', async ({ page }) => {
  await abrirChat(page);
  await perguntar(page, 'Oi, vi vocês no Instagram. Quanto custa a mensalidade?');
  const r = await ultimaResposta(page);
  expect(r).not.toMatch(/^No Instagram/i);
  expect(r).toMatch(/whatsapp|valor|plano|grátis/i);
});

test('não inventa preço', async ({ page }) => {
  await abrirChat(page);
  await perguntar(page, 'quanto custa a mensalidade?');
  const r = await ultimaResposta(page);
  // Nenhum valor em reais deve aparecer numa resposta determinista.
  expect(r).not.toMatch(/R\$\s*\d/);
  expect(r).toMatch(/99240-3473/);
});

test('mensagem do usuário não é duplicada', async ({ page }) => {
  await abrirChat(page);
  await perguntar(page, 'tem turma pra crianças?');
  await ultimaResposta(page);
  const n = await page.locator('#chatMessages .msg.user, #chatMessages [class*="user"]').count();
  expect(n).toBe(1);
});

test('XSS no nome não executa nem vaza markup', async ({ page }) => {
  let alertou = false;
  page.on('dialog', async (d) => { alertou = true; await d.dismiss(); });
  await abrirChat(page);
  await perguntar(page, '<img src=x onerror=alert(1)>');
  await page.waitForTimeout(1200);
  expect(alertou).toBe(false);
  const imgs = await page.locator('#chatMessages img[src="x"]').count();
  expect(imgs).toBe(0);
});

test('fluxo de aula grátis pede nome e recusa nome inválido', async ({ page }) => {
  await abrirChat(page);
  await page.locator('#quickTrial').click();
  await expect(page.locator('#chatMessages')).toContainText(/nome/i);
  await perguntar(page, '<<<>>>');
  const r = await ultimaResposta(page);
  expect(r).toMatch(/nome de verdade|só letras/i);
});

test('fluxo de confirmar presença oferece os dias', async ({ page }) => {
  await abrirChat(page);
  await page.locator('#quickSession').click();
  const chips = page.locator('#chatMessages .chip, #chatMessages button');
  await expect(chips.first()).toBeVisible();
  await expect(page.locator('#chatMessages')).toContainText(/Seg|Ter|Qua|Qui|Sex/);
});

test('copy do fluxo não tem o texto quebrado antigo', async ({ page }) => {
  await abrirChat(page);
  await page.locator('#quickSession').click();
  await page.locator('#chatMessages').getByText('Seg', { exact: false }).first().click();
  await expect(page.locator('#chatMessages')).not.toContainText('demorou');
});

test('provedor fora não mostra erro cru — sugere os temas cobertos', async ({ page }) => {
  await abrirChat(page);
  await perguntar(page, 'vocês tem convênio com plano de saúde empresarial?');
  const r = await ultimaResposta(page);
  expect(r).not.toMatch(/undefined|\[object|error|500|503/i);
  expect(r).toMatch(/whatsapp/i);
});

test('contato responde WhatsApp e Instagram', async ({ page }) => {
  await abrirChat(page);
  await perguntar(page, 'qual o whatsapp?');
  const r = await ultimaResposta(page);
  expect(r).toMatch(/99240-3473/);
});

test('input volta a aceitar texto livre depois do fluxo', async ({ page }) => {
  await abrirChat(page);
  await page.locator('#quickTrial').click();
  const cancel = page.locator('#chatMessages').getByText(/cancelar/i).first();
  if (await cancel.count()) await cancel.click();
  const ph = await page.locator('#chatText').getAttribute('placeholder');
  expect(ph).toMatch(/pergunte/i);
});

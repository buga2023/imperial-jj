import { test, expect } from '@playwright/test';

test('a tela de entrar pede e-mail e senha', async ({ page }) => {
  await page.goto('/alunos/entrar');
  await expect(page.getByLabel('Seu e-mail')).toBeVisible();
  await expect(page.getByLabel('Sua senha')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
});

test('dá pra alternar para criar conta', async ({ page }) => {
  await page.goto('/alunos/entrar');
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await expect(page.getByRole('button', { name: 'Criar conta', exact: true })).toBeVisible();
});

test('não fala mais em link mágico', async ({ page }) => {
  await page.goto('/alunos/entrar');
  await expect(page.getByText(/link de entrada/i)).toHaveCount(0);
});

test('senha curta é barrada antes de ir ao servidor', async ({ page }) => {
  await page.goto('/alunos/entrar');
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await page.getByLabel('Seu e-mail').fill('teste@exemplo.com');

  const senha = page.getByLabel('Sua senha');
  await senha.fill('1234');
  await page.getByRole('button', { name: 'Criar conta', exact: true }).click();

  // Quem barra aqui é o próprio navegador, pelo minLength do campo: o
  // formulário nem chega a submeter, então a checagem em JavaScript
  // não roda. Ela continua no código como rede de segurança para quem
  // chamar por fora do formulário, mas o caminho que o aluno percorre
  // é este. Testar a mensagem em JavaScript testaria o caminho errado.
  await expect(senha).toHaveJSProperty('validity.tooShort', true);
  await expect(page).toHaveURL(/\/entrar/);
});

// As rotas de dentro são privadas. Sem sessão, o middleware manda todo
// mundo pra /entrar — inclusive a tela do sensei, que nem 404 chega a dar.
for (const rota of ['/grade', '/perfil', '/sensei', '/aguardando']) {
  test(`${rota} não abre pra quem não está logado`, async ({ page }) => {
    await page.goto('/alunos' + rota);
    await expect(page).toHaveURL(/\/entrar/);
  });
}

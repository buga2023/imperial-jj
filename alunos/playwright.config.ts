import { defineConfig, devices } from '@playwright/test';

// Dois projetos porque as duas coisas têm custo muito diferente. `logica`
// roda funções puras em milissegundos e não sobe servidor nenhum. `tela`
// precisa do Next de pé, e por isso é lento — não misture os dois.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: 'list',
  projects: [
    {
      name: 'logica',
      testMatch: /.*\.logica\.spec\.ts/,
    },
    {
      name: 'tela',
      testMatch: /.*\.tela\.spec\.ts/,
      use: { ...devices['iPhone 13'], baseURL: 'http://localhost:3000/alunos' },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000/alunos/entrar',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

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
      use: { ...devices['iPhone 13'], baseURL: 'http://localhost:3000' },
    },
  ],
  // Build de produção, não `next dev`. O servidor de dev compila cada
  // rota na primeira visita, e com vários processos batendo em rotas
  // frias ao mesmo tempo uns estouram o tempo — falha de teste que não
  // corresponde a bug nenhum. O build já está compilado, e de quebra é
  // o mesmo artefato que vai pro ar.
  webServer: {
    command: 'npm run build && npm run start',
    url: 'http://localhost:3000/alunos/entrar',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

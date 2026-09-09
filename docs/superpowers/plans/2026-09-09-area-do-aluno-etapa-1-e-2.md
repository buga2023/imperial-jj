# Área do Aluno — Etapas 1 e 2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar a área fechada em `/alunos` com login por senha, porteiro do sensei, perfil com foto e descrição, e a grade onde o aluno avisa que vai e vê quem mais vai — a lista sumindo quando a aula começa.

**Architecture:** App Next.js 15 (App Router) já existente em `alunos/`, servida sob `basePath: '/alunos'`, falando com o mesmo projeto Supabase da landing. A autorização mora nas políticas de acesso do Postgres (RLS), não na tela — a tela só evita ida perdida ao servidor. O middleware é o único guardião de rota: tudo é privado por padrão. A grade da academia é **dado estático em código** (`lib/grade.ts`), não tabela: ela muda uma vez por ano e uma tabela custaria uma consulta em toda visita.

**Tech Stack:** Next.js 15, React 19, TypeScript, `@supabase/ssr`, Playwright (novo em `alunos/`), Supabase Postgres + Storage.

**Spec:** `docs/superpowers/specs/2026-09-09-area-do-aluno-design.md`

**Escopo:** Etapas 1 e 2 do spec (§9). Treino/validação/mural, ranking e castigos ficam para planos próprios.

## Global Constraints

- **Idade mínima 16 anos**, validada por CHECK no banco (`maior_de_16`, já existe) e repetida na tela apenas por cortesia de mensagem.
- **Aluno sem `aprovado_em` não lê nada** além do próprio perfil. A checagem é uma função SQL `esta_aprovado()`, usada nas políticas — nunca só no React.
- **Telefone e nascimento nunca saem para outros alunos.** O app consome a view `perfis_publicos`; a tabela `perfis` só é lida com filtro `id = auth.uid()`.
- **A landing (`index.html`) não pode quebrar.** A grade pública lê `presencas` sem login e continua assim.
- **Textos em português do Brasil**, tom direto, sem "Olá!" nem exclamação. Segue o que já está em `alunos/app/entrar/page.tsx`.
- **Sem framework de CSS.** Estilo vai em `alunos/app/globals.css`, usando as variáveis que já existem (`--vermelho-vivo`, `--preto-2`, `--linha`, `--mono`).
- **Faixas válidas:** `branca`, `azul`, `roxa`, `marrom`, `preta` (minúsculas, como no CHECK do banco).
- **Turmas válidas:** `Gi`, `No-Gi`, `Juvenil`, `Kids` (com essa capitalização — `api/presenca.js` valida assim).
- **Fuso:** a academia é em Salvador (UTC−3). Toda conta de "já começou?" usa `America/Bahia`, nunca o fuso do servidor.

---

## Estrutura de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `supabase/03-porteiro-descricao-e-foto.sql` | **Criar.** Descrição no perfil, colunas de aprovação, `esta_aprovado()`, políticas revistas, bucket de foto |
| `alunos/lib/grade.ts` | **Criar.** A grade da academia como dado + `sessoesDoDia(data)`. Puro, sem I/O |
| `alunos/lib/sessao.ts` | **Criar.** `jaComecou(data, horario, agora)` — a regra de "some quando a aula começa". Puro |
| `alunos/lib/foto.ts` | **Criar.** Reduz a imagem escolhida para 512px JPEG antes de subir. Roda no navegador |
| `alunos/lib/supabase.ts` | **Modificar.** Tipo `Perfil` ganha `descricao` e `aprovado_em` |
| `alunos/app/entrar/page.tsx` | **Modificar.** Troca link mágico por e-mail e senha |
| `alunos/app/aguardando/page.tsx` | **Criar.** Tela de quem esperou o sensei liberar |
| `alunos/app/perfil/formulario.tsx` | **Modificar.** Ganha descrição e o campo de foto |
| `alunos/app/perfil/foto.tsx` | **Criar.** Componente de escolha e envio da foto |
| `alunos/app/grade/page.tsx` | **Criar.** Servidor: busca as presenças do dia |
| `alunos/app/grade/sessoes.tsx` | **Criar.** Cliente: marcar, desmarcar e listar quem vai |
| `alunos/app/sensei/page.tsx` | **Criar.** Fila de liberação de alunos novos |
| `alunos/middleware.ts` | **Modificar.** Manda quem não foi aprovado para `/aguardando` |
| `alunos/app/globals.css` | **Modificar.** Estilos das telas novas |
| `alunos/playwright.config.ts` | **Criar.** Runner de teste do app |
| `alunos/tests/*.spec.ts` | **Criar.** Testes |
| `index.html` | **Modificar.** Rodapé passa a dizer "Sou aluno" |

### Nota sobre teste, para quem for executar

As regras de acesso do banco **não têm teste automatizado neste plano**. Testá-las de verdade exigiria um Supabase de teste com usuários semeados, que este projeto não tem. Em troca, cada tarefa de SQL termina com uma **conferência manual escrita**: consultas exatas para colar no SQL Editor, e o resultado esperado de cada uma. Faça a conferência. É a única prova de que o porteiro fecha.

O que **tem** teste automatizado: a lógica pura (`grade.ts`, `sessao.ts`) e o que a tela renderiza sem precisar de sessão.

---

### Task 1: Runner de teste no app

Sem isso, nenhuma tarefa seguinte tem onde rodar teste.

**Files:**
- Create: `alunos/playwright.config.ts`
- Create: `alunos/tests/fumaca.spec.ts`
- Modify: `alunos/package.json`

**Interfaces:**
- Consumes: nada.
- Produces: `npm test` dentro de `alunos/` roda os testes; `tests/` é o diretório onde todo teste seguinte mora.

- [ ] **Step 1: Instalar o Playwright no app**

```bash
cd alunos
npm install --save-dev @playwright/test@^1.50.0
```

- [ ] **Step 2: Escrever a configuração**

Create `alunos/playwright.config.ts`:

```ts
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
```

- [ ] **Step 3: Escrever o teste de fumaça**

Create `alunos/tests/fumaca.logica.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('o runner está de pé', () => {
  expect(1 + 1).toBe(2);
});
```

- [ ] **Step 4: Ligar o script de teste**

Modify `alunos/package.json` — na chave `scripts`, acrescente:

```json
"test": "playwright test --reporter=list",
"test:logica": "playwright test --project=logica --reporter=list"
```

- [ ] **Step 5: Rodar e ver passar**

Run: `cd alunos && npm run test:logica`
Expected: `1 passed`

- [ ] **Step 6: Commit**

```bash
git add alunos/playwright.config.ts alunos/tests/fumaca.logica.spec.ts alunos/package.json alunos/package-lock.json
git commit -m "Runner de teste no app dos alunos"
```

---

### Task 2: A grade da academia como dado

**Files:**
- Create: `alunos/lib/grade.ts`
- Test: `alunos/tests/grade.logica.spec.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `type Sessao = { horario: string; turma: 'Gi' | 'No-Gi' | 'Juvenil'; rotulo: string }`
  - `sessoesDoDia(data: string): Sessao[]` — `data` no formato `YYYY-MM-DD`; devolve `[]` em sábado e domingo, e as sessões do dia em ordem de horário nos outros.

- [ ] **Step 1: Escrever os testes que falham**

Create `alunos/tests/grade.logica.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { sessoesDoDia } from '../lib/grade';

// 2026-09-07 é uma segunda-feira. 08 terça, 09 quarta, 10 quinta,
// 11 sexta, 12 sábado, 13 domingo.

test('segunda tem 08h, 12h e 19:30h', () => {
  expect(sessoesDoDia('2026-09-07').map((s) => s.horario)).toEqual(['08h', '12h', '19:30h']);
});

test('terça troca o 08h pelo juvenil das 17h', () => {
  expect(sessoesDoDia('2026-09-08').map((s) => s.horario)).toEqual(['12h', '17h', '19:30h']);
});

test('quinta tem No-Gi na sessão da noite', () => {
  const noite = sessoesDoDia('2026-09-10').find((s) => s.horario === '19:30h');
  expect(noite?.turma).toBe('No-Gi');
});

test('o 17h de terça é da turma Juvenil', () => {
  const tarde = sessoesDoDia('2026-09-08').find((s) => s.horario === '17h');
  expect(tarde?.turma).toBe('Juvenil');
});

test('sábado e domingo não têm aula', () => {
  expect(sessoesDoDia('2026-09-12')).toEqual([]);
  expect(sessoesDoDia('2026-09-13')).toEqual([]);
});

test('a data é lida como data local, não como UTC', () => {
  // Se `new Date('2026-09-07')` for usado direto, o JS interpreta como
  // meia-noite UTC e no fuso da Bahia (UTC-3) isso vira domingo 21h —
  // a segunda-feira viraria domingo e a grade voltaria vazia.
  expect(sessoesDoDia('2026-09-07').length).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd alunos && npm run test:logica`
Expected: FAIL — `Cannot find module '../lib/grade'`

- [ ] **Step 3: Escrever a grade**

Create `alunos/lib/grade.ts`:

```ts
/**
 * A grade da academia mora aqui, em código, e não numa tabela.
 *
 * Ela muda talvez uma vez por ano. Uma tabela cobraria uma consulta ao
 * banco em toda visita à tela da grade para devolver sempre a mesma
 * resposta. Quando a grade mudar, muda-se este arquivo e sobe.
 *
 * A fonte da verdade visual é a seção #horarios do index.html — os dois
 * precisam contar a mesma história.
 */

export type Turma = 'Gi' | 'No-Gi' | 'Juvenil';

export type Sessao = {
  horario: string;
  turma: Turma;
  /** O que aparece embaixo do horário na tela. */
  rotulo: string;
};

function sessao(horario: string, turma: Turma): Sessao {
  const rotulo =
    turma === 'Gi' ? 'Com kimono' : turma === 'No-Gi' ? 'Sem kimono' : 'Kids e teens';
  return { horario, turma, rotulo };
}

// Índice = dia da semana (0 domingo … 6 sábado).
const SEMANA: Sessao[][] = [
  [], // domingo
  [sessao('08h', 'Gi'), sessao('12h', 'No-Gi'), sessao('19:30h', 'Gi')], // segunda
  [sessao('12h', 'Gi'), sessao('17h', 'Juvenil'), sessao('19:30h', 'Gi')], // terça
  [sessao('08h', 'Gi'), sessao('12h', 'No-Gi'), sessao('19:30h', 'Gi')], // quarta
  [sessao('12h', 'Gi'), sessao('17h', 'Juvenil'), sessao('19:30h', 'No-Gi')], // quinta
  [sessao('08h', 'Gi'), sessao('12h', 'No-Gi'), sessao('19:30h', 'Gi')], // sexta
  [], // sábado — só sob agendamento, fora do app
];

/**
 * Dia da semana de uma data `YYYY-MM-DD`, lida como data local.
 *
 * `new Date('2026-09-07')` seria meia-noite UTC, que na Bahia ainda é o
 * dia anterior. Montar com os três números evita isso.
 */
function diaDaSemana(data: string): number {
  const [ano, mes, dia] = data.split('-').map(Number);
  return new Date(ano, mes - 1, dia).getDay();
}

export function sessoesDoDia(data: string): Sessao[] {
  return SEMANA[diaDaSemana(data)] ?? [];
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `cd alunos && npm run test:logica`
Expected: todos passam.

- [ ] **Step 5: Commit**

```bash
git add alunos/lib/grade.ts alunos/tests/grade.logica.spec.ts
git commit -m "A grade da academia como dado, com teste"
```

---

### Task 3: A regra de "some quando a aula começa"

É a regra que o dono pediu em voz alta: a lista aparece **até a hora do treino**.

**Files:**
- Create: `alunos/lib/sessao.ts`
- Test: `alunos/tests/sessao.logica.spec.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `minutosDoHorario(horario: string): number` — `'19:30h'` → `1170`.
  - `jaComecou(data: string, horario: string, agora: Date): boolean`

- [ ] **Step 1: Escrever os testes que falham**

Create `alunos/tests/sessao.logica.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { minutosDoHorario, jaComecou } from '../lib/sessao';

test('converte o horário em minutos desde a meia-noite', () => {
  expect(minutosDoHorario('08h')).toBe(480);
  expect(minutosDoHorario('12h')).toBe(720);
  expect(minutosDoHorario('17h')).toBe(1020);
  expect(minutosDoHorario('19:30h')).toBe(1170);
});

test('antes da hora, não começou', () => {
  const agora = new Date('2026-09-07T18:00:00-03:00');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(false);
});

test('no minuto exato, já começou', () => {
  const agora = new Date('2026-09-07T19:30:00-03:00');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
});

test('depois da hora, já começou', () => {
  const agora = new Date('2026-09-07T20:00:00-03:00');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
});

test('sessão de ontem sempre já começou', () => {
  const agora = new Date('2026-09-08T07:00:00-03:00');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
});

test('sessão de amanhã nunca começou', () => {
  const agora = new Date('2026-09-07T23:59:00-03:00');
  expect(jaComecou('2026-09-08', '08h', agora)).toBe(false);
});

test('a conta usa o fuso da Bahia, não o do servidor', () => {
  // 2026-09-08T01:00:00Z é ainda 2026-09-07, 22h em Salvador. A sessão
  // das 19:30h de dia 7 já começou; a de dia 8 não. Num servidor rodando
  // em UTC, a leitura ingênua diria que dia 8 começou — e a lista de
  // quem vai ao treino da manhã sumiria na véspera.
  const agora = new Date('2026-09-08T01:00:00Z');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
  expect(jaComecou('2026-09-08', '08h', agora)).toBe(false);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd alunos && npm run test:logica`
Expected: FAIL — `Cannot find module '../lib/sessao'`

- [ ] **Step 3: Escrever a regra**

Create `alunos/lib/sessao.ts`:

```ts
/**
 * Quando uma sessão deixa de aceitar gente.
 *
 * A academia é em Salvador. Se a conta usar o fuso de quem executa o
 * código, a Vercel (que roda em UTC) apagaria a lista de quem vai ao
 * treino três horas antes da hora certa — e ninguém entenderia por quê.
 * Por isso o fuso é fixo e explícito em todo lugar deste arquivo.
 */

const FUSO = 'America/Bahia';

/** `'19:30h'` → 1170. Aceita `'08h'` e `'19:30h'`, que é o que a grade usa. */
export function minutosDoHorario(horario: string): number {
  const limpo = horario.replace('h', '');
  const [hora, minuto = '0'] = limpo.split(':');
  return Number(hora) * 60 + Number(minuto);
}

/** Data e hora do relógio de Salvador, seja qual for o fuso de quem chama. */
function agoraNaBahia(agora: Date): { data: string; minutos: number } {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(agora);

  const p = (tipo: string) => partes.find((x) => x.type === tipo)!.value;
  // en-CA devolve hora 24 como '24' à meia-noite em alguns runtimes.
  const hora = Number(p('hour')) % 24;

  return {
    data: `${p('year')}-${p('month')}-${p('day')}`,
    minutos: hora * 60 + Number(p('minute')),
  };
}

/** A sessão já começou? Se sim, some da grade e vira histórico. */
export function jaComecou(data: string, horario: string, agora: Date): boolean {
  const hoje = agoraNaBahia(agora);
  if (data < hoje.data) return true;
  if (data > hoje.data) return false;
  return hoje.minutos >= minutosDoHorario(horario);
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `cd alunos && npm run test:logica`
Expected: todos passam.

- [ ] **Step 5: Commit**

```bash
git add alunos/lib/sessao.ts alunos/tests/sessao.logica.spec.ts
git commit -m "Regra de corte da sessao no fuso da Bahia, com teste"
```

---

### Task 4: O porteiro no banco

Esta tarefa é a que fecha a porta. Se ela sair errada, tudo em cima vaza.

**Files:**
- Create: `supabase/03-porteiro-descricao-e-foto.sql`

**Interfaces:**
- Consumes: `perfis`, `admins`, `eh_admin()` de `01-perfis-e-admins.sql`; `presencas`, `roster` de `02-presenca-com-dono.sql`.
- Produces:
  - `public.esta_aprovado(uid uuid default auth.uid()) returns boolean`
  - `perfis.descricao`, `perfis.aprovado_em`, `perfis.aprovado_por`
  - `public.perfis_publicos` passa a ter `descricao` e a **esconder quem não foi aprovado**
  - `public.pendentes` — view que a tela do sensei consome
  - bucket `rosto` com política de escrita do próprio aluno

- [ ] **Step 1: Escrever a migração**

Create `supabase/03-porteiro-descricao-e-foto.sql`:

```sql
-- ============================================================
-- Imperial Jiu Jitsu — Área do Aluno
-- Etapa 1: porteiro do sensei, descrição no perfil, foto
--
-- COMO RODAR: painel do Supabase → SQL Editor → cola tudo → Run.
-- Seguro rodar de novo.
-- ============================================================


-- ------------------------------------------------------------
-- 1. O PERFIL GANHA DESCRIÇÃO E ESTADO DE APROVAÇÃO
--
-- `aprovado_em` nulo é o estado inicial de todo mundo: cadastrou,
-- montou o perfil, e está esperando o sensei liberar.
-- ------------------------------------------------------------
alter table public.perfis
  add column if not exists descricao text check (char_length(descricao) <= 200);

alter table public.perfis
  add column if not exists aprovado_em timestamptz;

alter table public.perfis
  add column if not exists aprovado_por uuid references auth.users(id);

comment on column public.perfis.aprovado_em is
  'Nulo = aguardando liberação do sensei. Sem isso o aluno não lê nada além do próprio perfil.';


-- ------------------------------------------------------------
-- 2. A FUNÇÃO DO PORTEIRO
--
-- SECURITY DEFINER porque ela é chamada de dentro das políticas de
-- `perfis` e precisa ler `perfis` sem cair na própria política —
-- senão a política consulta a si mesma e o Postgres estoura com
-- recursão infinita. Mesmo motivo de `eh_admin()`.
-- ------------------------------------------------------------
create or replace function public.esta_aprovado(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = uid and p.aprovado_em is not null
  );
$$;


-- ------------------------------------------------------------
-- 3. LEITURA DE PERFIL: SÓ APROVADO VÊ APROVADO
--
-- A política de leitura de `01-perfis-e-admins.sql` era `using (true)`:
-- qualquer logado lia todo mundo. Com o porteiro, isso não serve mais.
--
-- Três casos, nesta ordem:
--   - o próprio perfil, sempre;
--   - o sensei, que precisa ver a fila de quem espera;
--   - colega aprovado olhando outro colega aprovado.
-- ------------------------------------------------------------
drop policy if exists perfis_leitura on public.perfis;
create policy perfis_leitura on public.perfis
  for select to authenticated
  using (
    id = auth.uid()
    or public.eh_admin()
    or (public.esta_aprovado() and aprovado_em is not null)
  );

-- Só o sensei aprova. Sem isso o aluno se auto-aprova com um UPDATE
-- direto na API — a política antiga de update deixava ele escrever
-- qualquer coluna da própria linha, e `aprovado_em` é uma delas.
drop policy if exists perfis_edita_proprio on public.perfis;
create policy perfis_edita_proprio on public.perfis
  for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and aprovado_em is not distinct from (select p.aprovado_em from public.perfis p where p.id = auth.uid())
    and aprovado_por is not distinct from (select p.aprovado_por from public.perfis p where p.id = auth.uid())
  );

drop policy if exists perfis_admin_aprova on public.perfis;
create policy perfis_admin_aprova on public.perfis
  for update to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());


-- ------------------------------------------------------------
-- 4. A VIEW QUE O APP CONSOME
-- Telefone e nascimento continuam fora. Descrição entra.
-- Quem não foi aprovado não aparece para os colegas.
-- ------------------------------------------------------------
create or replace view public.perfis_publicos
with (security_invoker = true) as
  select id, nome, foto_path, faixa, descricao, criado_em
  from public.perfis
  where aprovado_em is not null;


-- ------------------------------------------------------------
-- 5. A FILA DO SENSEI
-- security_invoker: quem não é admin não enxerga linha nenhuma aqui,
-- porque a política de `perfis` já barra. A view não cria buraco.
-- ------------------------------------------------------------
create or replace view public.pendentes
with (security_invoker = true) as
  select id, nome, foto_path, faixa, descricao, criado_em
  from public.perfis
  where aprovado_em is null
  order by criado_em;


-- ------------------------------------------------------------
-- 6. PRESENÇA SÓ DE QUEM FOI APROVADO
-- A política de `02-presenca-com-dono.sql` deixava qualquer logado
-- marcar. Agora precisa ter passado pelo porteiro.
-- ------------------------------------------------------------
drop policy if exists presencas_marca_propria on public.presencas;
create policy presencas_marca_propria on public.presencas
  for insert to authenticated
  with check (user_id = auth.uid() and public.esta_aprovado());


-- ------------------------------------------------------------
-- 7. A FOTO DO PERFIL
--
-- O bucket `rosto` já existe e já é usado pela landing (as fotos do
-- visitante entram por `/api/presenca`, do servidor). A foto do aluno
-- logado sobe direto do navegador, e por isso precisa de política:
-- cada um escreve só dentro de `perfis/<seu-id>/`.
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('rosto', 'rosto', true)
on conflict (id) do nothing;

drop policy if exists rosto_leitura on storage.objects;
create policy rosto_leitura on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'rosto');

drop policy if exists rosto_aluno_escreve on storage.objects;
create policy rosto_aluno_escreve on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'rosto'
    and (storage.foldername(name))[1] = 'perfis'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists rosto_aluno_troca on storage.objects;
create policy rosto_aluno_troca on storage.objects
  for update to authenticated
  using (
    bucket_id = 'rosto'
    and (storage.foldername(name))[1] = 'perfis'
    and (storage.foldername(name))[2] = auth.uid()::text
  );


-- ------------------------------------------------------------
-- 8. CONFERÊNCIA — rode e compare com o esperado
-- ------------------------------------------------------------
-- (a) as colunas novas existem?
--     select column_name from information_schema.columns
--     where table_name = 'perfis' and column_name in
--       ('descricao','aprovado_em','aprovado_por');
--     ESPERADO: 3 linhas.
--
-- (b) a função responde?
--     select public.esta_aprovado('00000000-0000-0000-0000-000000000000');
--     ESPERADO: false.
--
-- (c) quem está na fila?
--     select nome, criado_em from public.pendentes;
--
-- (d) libera um aluno na mão (o primeiro admin não tem quem o libere):
--     update public.perfis
--        set aprovado_em = now(), aprovado_por = id
--      where id = (select id from auth.users where email = 'seu@email.com');
```

- [ ] **Step 2: Rodar no Supabase**

Cole o arquivo inteiro no SQL Editor do projeto e rode. Não deve haver erro.

- [ ] **Step 3: Conferir o porteiro à mão**

Rode as consultas (a), (b) e (c) do bloco 8. Confira contra o esperado escrito ali.
Depois rode (d) trocando pelo seu e-mail, e confirme que você entrou:

```sql
select nome, aprovado_em from public.perfis where aprovado_em is not null;
```
Esperado: sua linha, com data preenchida.

- [ ] **Step 4: Conferir que o aluno não se auto-aprova**

Ainda no SQL Editor:

```sql
select * from public.perfis_publicos;
```
Esperado: só perfis com `aprovado_em` preenchido. Nenhum pendente aparece.

- [ ] **Step 5: Commit**

```bash
git add supabase/03-porteiro-descricao-e-foto.sql
git commit -m "Porteiro do sensei, descricao e politica de foto no banco"
```

---

### Task 5: Entrar com e-mail e senha

**Files:**
- Modify: `alunos/app/entrar/page.tsx` (arquivo inteiro reescrito)
- Modify: `alunos/app/globals.css`
- Test: `alunos/tests/entrar.tela.spec.ts`

**Interfaces:**
- Consumes: `clienteNavegador()` de `lib/supabase.ts`.
- Produces: nada que outra tarefa importe. A rota `/entrar` passa a ter dois modos, `entrar` e `criar`.

- [ ] **Step 1: Escrever o teste que falha**

Create `alunos/tests/entrar.tela.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('a tela de entrar pede e-mail e senha', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByLabel('Seu e-mail')).toBeVisible();
  await expect(page.getByLabel('Sua senha')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
});

test('dá pra alternar para criar conta', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await expect(page.getByRole('button', { name: 'Criar conta' })).toBeVisible();
});

test('não fala mais em link mágico', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByText(/link de entrada/i)).toHaveCount(0);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd alunos && npx playwright test --project=tela entrar`
Expected: FAIL — não acha o campo de senha.

- [ ] **Step 3: Reescrever a tela**

Replace `alunos/app/entrar/page.tsx` inteiro:

```tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { clienteNavegador } from '@/lib/supabase';

type Modo = 'entrar' | 'criar';

export default function Entrar() {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(null);
    setRecado(null);

    if (modo === 'criar' && senha.length < 8) {
      setErro('A senha precisa de pelo menos 8 caracteres.');
      return;
    }

    setOcupado(true);
    const supabase = clienteNavegador();

    const { error } =
      modo === 'entrar'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
        : await supabase.auth.signUp({ email: email.trim(), password: senha });

    setOcupado(false);

    if (error) {
      // As mensagens do Supabase vêm em inglês e algumas assustam sem
      // motivo. Traduzo as três que aparecem de verdade e mando o resto
      // pro WhatsApp, que é onde tem gente pra ajudar.
      const m = error.message.toLowerCase();
      if (m.includes('invalid login')) setErro('E-mail ou senha não conferem.');
      else if (m.includes('already registered')) setErro('Esse e-mail já tem conta. Tenta entrar.');
      else if (m.includes('rate') || m.includes('seconds')) setErro('Muitas tentativas seguidas. Espera um minuto.');
      else setErro('Não consegui agora. Tenta de novo ou chama no WhatsApp.');
      return;
    }

    router.push('/perfil');
    router.refresh();
  }

  async function esqueci() {
    if (!email.trim()) {
      setErro('Escreve seu e-mail primeiro, que eu mando o link.');
      return;
    }
    setErro(null);
    setOcupado(true);
    await clienteNavegador().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/alunos/auth/callback`,
    });
    setOcupado(false);
    // Sem confirmar se o e-mail existe: dizer "esse e-mail não tem conta"
    // entrega quem é aluno pra qualquer um que ficar testando endereços.
    setRecado('Se existe conta com esse e-mail, o link de troca de senha já saiu.');
  }

  const criando = modo === 'criar';

  return (
    <>
      <h1>
        {criando ? (
          <>
            Cria sua <span className="destaque">conta.</span>
          </>
        ) : (
          <>
            Entra pra ver <span className="destaque">seus treinos.</span>
          </>
        )}
      </h1>

      <p className="apoio">
        {criando
          ? 'Depois de criar, o professor libera seu acesso. Leva o tempo dele ver a notificação.'
          : 'A área é só de aluno da Imperial.'}
      </p>

      {erro && <div className="aviso">{erro}</div>}
      {recado && <div className="aviso ok">{recado}</div>}

      <form onSubmit={enviar}>
        <label htmlFor="email">Seu e-mail</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="voce@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={ocupado}
        />

        <label htmlFor="senha">Sua senha</label>
        <input
          id="senha"
          type="password"
          required
          minLength={8}
          autoComplete={criando ? 'new-password' : 'current-password'}
          placeholder={criando ? 'Pelo menos 8 caracteres' : ''}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          disabled={ocupado}
        />

        <button type="submit" disabled={ocupado || !email.trim() || !senha}>
          {ocupado ? 'Um instante...' : criando ? 'Criar conta' : 'Entrar'}
        </button>
      </form>

      <div className="alternativas">
        <button type="button" className="linkzinho" onClick={() => { setModo(criando ? 'entrar' : 'criar'); setErro(null); setRecado(null); }}>
          {criando ? 'Já tenho conta' : 'Criar minha conta'}
        </button>
        {!criando && (
          <button type="button" className="linkzinho" onClick={esqueci} disabled={ocupado}>
            Esqueci a senha
          </button>
        )}
      </div>

      <p className="rodape-nota">
        A área do aluno é para maiores de 16 anos. A turma Juvenil tem presença
        controlada pelo professor. <a href="/">Voltar para o site</a>
      </p>
    </>
  );
}
```

- [ ] **Step 4: Estilar os botões de texto**

Append to `alunos/app/globals.css`:

```css
/* Botões que parecem link: trocar de modo e recuperar senha não são
   ações de mesmo peso que "Entrar", e não devem competir com ele. */
.alternativas {
  display: flex;
  gap: 18px;
  margin-top: 16px;
}
.linkzinho {
  background: none;
  border: 0;
  padding: 0;
  width: auto;
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.6);
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}
.linkzinho:hover { color: var(--branco); }
```

- [ ] **Step 5: Rodar e ver passar**

Run: `cd alunos && npx playwright test --project=tela entrar`
Expected: 3 passed.

- [ ] **Step 6: Commit**

```bash
git add alunos/app/entrar/page.tsx alunos/app/globals.css alunos/tests/entrar.tela.spec.ts
git commit -m "Entrar com e-mail e senha no lugar do link magico"
```

---

### Task 6: Sala de espera e o porteiro no middleware

**Files:**
- Create: `alunos/app/aguardando/page.tsx`
- Modify: `alunos/middleware.ts`
- Modify: `alunos/lib/supabase.ts`
- Modify: `alunos/app/globals.css`

**Interfaces:**
- Consumes: `esta_aprovado()` (Task 4), `clienteServidor()`.
- Produces: tipo `Perfil` com `descricao: string | null` e `aprovado_em: string | null`. Rota `/aguardando`.

- [ ] **Step 1: Estender o tipo do perfil**

Modify `alunos/lib/supabase.ts` — substitua o `export type Perfil` por:

```ts
export type Perfil = {
  id: string;
  nome: string;
  foto_path: string | null;
  faixa: 'branca' | 'azul' | 'roxa' | 'marrom' | 'preta' | null;
  descricao: string | null;
  telefone: string | null;
  nascimento: string;
  aprovado_em: string | null;
};

/** URL pública de um arquivo do bucket `rosto`. Nulo vira nulo. */
export function urlDaFoto(path: string | null): string | null {
  if (!path) return null;
  return `${URL}/storage/v1/object/public/rosto/${path}`;
}
```

- [ ] **Step 2: Escrever a sala de espera**

Create `alunos/app/aguardando/page.tsx`:

```tsx
import Link from 'next/link';
import { clienteServidor } from '@/lib/supabase-servidor';

export default async function Aguardando() {
  const supabase = await clienteServidor();
  const { data: auth } = await supabase.auth.getUser();

  const { data: perfil } = await supabase
    .from('perfis')
    .select('nome')
    .eq('id', auth.user!.id)
    .maybeSingle();

  return (
    <>
      <h1>
        Falta o professor <span className="destaque">te liberar.</span>
      </h1>
      <p className="apoio">
        {perfil?.nome ? `Seu perfil está montado, ${perfil.nome.split(' ')[0]}. ` : ''}
        A área é só de aluno da Imperial, então cada acesso passa pela mão do
        professor. Assim que ele liberar, a grade, o mural e o ranking abrem
        pra você.
      </p>
      <p className="apoio">
        Se estiver demorando, cutuca no WhatsApp:{' '}
        <a href="https://wa.me/5571992403473">(71) 99240-3473</a>.
      </p>
      <Link className="botao-fantasma" href="/perfil">
        Rever meu perfil
      </Link>
    </>
  );
}
```

- [ ] **Step 3: Estilar o botão fantasma**

Append to `alunos/app/globals.css`:

```css
.botao-fantasma {
  display: block;
  text-align: center;
  padding: 15px;
  border: 1px solid var(--linha);
  color: var(--branco);
  text-decoration: none;
  font-family: var(--mono);
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.botao-fantasma:hover { border-color: var(--vermelho-vivo); }
```

- [ ] **Step 4: Pôr o porteiro no middleware**

Modify `alunos/middleware.ts` — troque a constante `ABERTAS` e o bloco final da função:

```ts
const ABERTAS = ['/entrar', '/auth/callback', '/icon'];

// Rotas que um aluno ainda não liberado pode abrir. Ele precisa poder
// montar o perfil (senão o sensei não tem o que aprovar) e precisa de
// uma tela que explique a espera.
const SEM_APROVACAO = ['/perfil', '/aguardando'];
```

E, depois do bloco `if (data.user && rota === '/entrar')`, acrescente:

```ts
  // O porteiro. A regra de verdade está nas políticas do banco; isto
  // aqui existe para o aluno ver uma tela que explica, em vez de uma
  // grade vazia sem motivo aparente.
  if (data.user && !SEM_APROVACAO.some((r) => rota.startsWith(r))) {
    const { data: aprovado } = await supabase.rpc('esta_aprovado');
    if (!aprovado) {
      const url = req.nextUrl.clone();
      url.pathname = '/aguardando';
      return NextResponse.redirect(url);
    }
  }
```

- [ ] **Step 5: Conferir à mão**

Run: `cd alunos && npm run dev`

Com uma conta **não aprovada**, abra `http://localhost:3000/alunos/grade`.
Esperado: cai em `/aguardando`.
Com a sua conta (aprovada na Task 4, passo 3), a mesma URL não redireciona.

- [ ] **Step 6: Commit**

```bash
git add alunos/app/aguardando/page.tsx alunos/middleware.ts alunos/lib/supabase.ts alunos/app/globals.css
git commit -m "Sala de espera e porteiro no middleware"
```

---

### Task 7: Foto no perfil

**Files:**
- Create: `alunos/lib/foto.ts`
- Create: `alunos/app/perfil/foto.tsx`
- Modify: `alunos/app/globals.css`
- Test: `alunos/tests/foto.logica.spec.ts`

**Interfaces:**
- Consumes: `clienteNavegador()`, `urlDaFoto()` (Task 6), bucket `rosto` (Task 4).
- Produces:
  - `dimensoesReduzidas(largura: number, altura: number, lado: number): { largura: number; altura: number }` em `lib/foto.ts`
  - `reduzir(arquivo: File, lado?: number): Promise<Blob>` em `lib/foto.ts`
  - `<CampoFoto valorInicial={string | null} onMudou={(path: string) => void} />` em `app/perfil/foto.tsx`

**Por que a função é partida em duas:** o desenho da imagem depende de
`canvas` e `createImageBitmap`, que só existem no navegador — testar isso
exigiria subir um browser e ainda assim provaria pouco. Mas a **conta** de
quanto reduzir é aritmética pura, é onde mora o erro de verdade (foto
esticada, foto ampliada, divisão por zero), e essa dá para testar sem nada.
Separo as duas: a conta tem teste, o desenho tem conferência à mão no passo 6.

- [ ] **Step 1: Escrever o teste que falha**

Create `alunos/tests/foto.logica.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { dimensoesReduzidas } from '../lib/foto';

test('foto deitada encolhe pela largura', () => {
  expect(dimensoesReduzidas(1200, 900, 512)).toEqual({ largura: 512, altura: 384 });
});

test('foto em pé encolhe pela altura', () => {
  expect(dimensoesReduzidas(900, 1200, 512)).toEqual({ largura: 384, altura: 512 });
});

test('foto quadrada continua quadrada', () => {
  expect(dimensoesReduzidas(1000, 1000, 512)).toEqual({ largura: 512, altura: 512 });
});

test('foto menor que o limite não é ampliada', () => {
  // Ampliar uma foto de 200px para 512px não cria detalhe nenhum: só
  // gasta bytes e deixa o retrato borrado na tela.
  expect(dimensoesReduzidas(200, 150, 512)).toEqual({ largura: 200, altura: 150 });
});

test('a proporção é preservada em número inteiro de pixels', () => {
  const r = dimensoesReduzidas(1333, 1000, 512);
  expect(Math.max(r.largura, r.altura)).toBe(512);
  expect(Number.isInteger(r.largura) && Number.isInteger(r.altura)).toBe(true);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd alunos && npx playwright test --project=logica foto`
Expected: FAIL — `Cannot find module '../lib/foto'`

- [ ] **Step 3: Escrever a redução**

Create `alunos/lib/foto.ts`:

```ts
/**
 * Reduz a foto no navegador antes de subir.
 *
 * A foto que sai de um celular moderno tem 4 MB e 4000px de lado. Subir
 * isso para mostrar um retrato de 64px na lista de presença gasta o
 * pacote de dados do aluno e o storage da academia sem devolver um
 * pixel de qualidade visível.
 */

const LADO_PADRAO = 512;
const QUALIDADE = 0.82;

/**
 * Quanto a imagem deve encolher para caber num quadrado de `lado`.
 *
 * O `Math.min(..., 1)` é o que impede ampliar foto pequena: sem ele, um
 * retrato de 200px viraria 512px borrado e mais pesado que o original.
 */
export function dimensoesReduzidas(largura: number, altura: number, lado: number) {
  const escala = Math.min(lado / largura, lado / altura, 1);
  return {
    largura: Math.round(largura * escala),
    altura: Math.round(altura * escala),
  };
}

export async function reduzir(arquivo: File, lado = LADO_PADRAO): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const { largura, altura } = dimensoesReduzidas(bitmap.width, bitmap.height, lado);

  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  tela.getContext('2d')!.drawImage(bitmap, 0, 0, largura, altura);
  bitmap.close();

  return new Promise((ok, falha) => {
    tela.toBlob(
      (b) => (b ? ok(b) : falha(new Error('não consegui converter a imagem'))),
      'image/jpeg',
      QUALIDADE
    );
  });
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `cd alunos && npx playwright test --project=logica foto`
Expected: 5 passed.

- [ ] **Step 5: Escrever o campo de foto**

Create `alunos/app/perfil/foto.tsx`:

```tsx
'use client';

import { useRef, useState } from 'react';
import { clienteNavegador, urlDaFoto } from '@/lib/supabase';
import { reduzir } from '@/lib/foto';

export default function CampoFoto({
  valorInicial,
  onMudou,
}: {
  valorInicial: string | null;
  onMudou: (path: string) => void;
}) {
  const [previa, setPrevia] = useState<string | null>(urlDaFoto(valorInicial));
  const [subindo, setSubindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function escolher(ev: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = ev.target.files?.[0];
    if (!arquivo) return;

    setErro(null);
    setSubindo(true);

    try {
      const menor = await reduzir(arquivo);
      const supabase = clienteNavegador();
      const { data: auth } = await supabase.auth.getUser();

      // O nome muda a cada envio de propósito: com nome fixo, o navegador
      // e a CDN continuariam mostrando a foto velha por horas.
      const path = `perfis/${auth.user!.id}/${Date.now()}.jpg`;

      const { error } = await supabase.storage
        .from('rosto')
        .upload(path, menor, { contentType: 'image/jpeg' });

      if (error) throw error;

      setPrevia(urlDaFoto(path));
      onMudou(path);
    } catch {
      setErro('Não consegui subir essa foto. Tenta outra.');
    } finally {
      setSubindo(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="campo-foto">
      <label htmlFor="foto">Sua foto</label>

      <div className="foto-linha">
        <div className="foto-previa" aria-hidden={!previa}>
          {previa ? <img src={previa} alt="Sua foto de perfil" /> : <span>sem foto</span>}
        </div>

        <button
          type="button"
          className="botao-fantasma"
          onClick={() => input.current?.click()}
          disabled={subindo}
        >
          {subindo ? 'Subindo...' : previa ? 'Trocar foto' : 'Escolher foto'}
        </button>
      </div>

      <input
        ref={input}
        id="foto"
        type="file"
        accept="image/*"
        hidden
        onChange={escolher}
      />

      {erro && <div className="aviso">{erro}</div>}
    </div>
  );
}
```

- [ ] **Step 6: Estilar**

Append to `alunos/app/globals.css`:

```css
.campo-foto { margin-bottom: 22px; }
.foto-linha { display: flex; align-items: center; gap: 14px; }
.foto-linha .botao-fantasma { flex: 1; margin: 0; }

.foto-previa {
  width: 72px;
  height: 72px;
  flex: 0 0 72px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--preto-2);
  border: 1px solid var(--linha);
  display: grid;
  place-items: center;
  font-family: var(--mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.4);
}
.foto-previa img { width: 100%; height: 100%; object-fit: cover; }
```

- [ ] **Step 7: Conferir à mão**

Run: `cd alunos && npm run dev`, abra `/alunos/perfil` logado, escolha uma
foto do celular ou do disco. Esperado: a prévia redonda aparece em menos de
dois segundos. Confira no Supabase → Storage → `rosto` → `perfis/<seu-id>/`
que o arquivo tem menos de 600 KB.

- [ ] **Step 8: Commit**

```bash
git add alunos/lib/foto.ts alunos/app/perfil/foto.tsx alunos/app/globals.css alunos/tests/foto.logica.spec.ts
git commit -m "Foto de perfil: reduz no navegador e sobe pro bucket rosto"
```

---

### Task 8: Descrição e foto dentro do formulário do perfil

**Files:**
- Modify: `alunos/app/perfil/formulario.tsx`
- Modify: `alunos/app/perfil/page.tsx`

**Interfaces:**
- Consumes: `CampoFoto` (Task 7), tipo `Perfil` (Task 6).
- Produces: o perfil salvo passa a gravar `descricao` e `foto_path`.

- [ ] **Step 1: Buscar os campos novos no servidor**

Modify `alunos/app/perfil/page.tsx` — troque o `.select(...)` por:

```ts
    .select('id, nome, foto_path, faixa, descricao, telefone, nascimento, aprovado_em')
```

- [ ] **Step 2: Ligar os campos no formulário**

Modify `alunos/app/perfil/formulario.tsx`:

Acrescente o import, junto dos outros:

```tsx
import CampoFoto from './foto';
```

Acrescente dois estados, junto dos que já existem:

```tsx
  const [descricao, setDescricao] = useState(perfil?.descricao ?? '');
  const [fotoPath, setFotoPath] = useState<string | null>(perfil?.foto_path ?? null);
```

No `upsert`, acrescente as duas colunas:

```tsx
    const { error } = await supabase.from('perfis').upsert({
      id: auth.user!.id,
      nome: nome.trim(),
      faixa,
      descricao: descricao.trim() || null,
      foto_path: fotoPath,
      telefone: telefone.trim() || null,
      nascimento,
    });
```

Dentro do `<form>`, **antes** do campo de nome, ponha a foto:

```tsx
        <CampoFoto valorInicial={fotoPath} onMudou={setFotoPath} />
```

E **depois** do campo de faixa, a descrição:

```tsx
        <label htmlFor="descricao">Sua descrição</label>
        <textarea
          id="descricao"
          rows={3}
          maxLength={200}
          placeholder="Treino desde 2022. Gosto de guarda fechada e passo mal a meia-guarda."
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <p className="contador">{descricao.length}/200</p>
```

- [ ] **Step 3: Avisar quem ainda espera liberação**

Ainda em `formulario.tsx`, logo abaixo do `{ok && ...}`, acrescente:

```tsx
      {ok && perfil?.aprovado_em == null && (
        <p className="apoio">
          Perfil salvo. Agora é esperar o professor liberar seu acesso.
        </p>
      )}
```

- [ ] **Step 4: Estilar o textarea e o contador**

Append to `alunos/app/globals.css`:

```css
textarea {
  width: 100%;
  padding: 14px;
  margin-bottom: 6px;
  background: var(--preto-2);
  border: 1px solid var(--linha);
  color: var(--branco);
  font: inherit;
  line-height: 1.5;
  resize: vertical;
}
textarea:focus { outline: none; border-color: var(--vermelho-vivo); }

.contador {
  margin: 0 0 22px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: rgba(255, 255, 255, 0.4);
  text-align: right;
}
```

- [ ] **Step 5: Conferir à mão**

Run: `cd alunos && npm run dev`. Em `/alunos/perfil`: escolha a foto, escreva
a descrição, salve, recarregue a página. Esperado: foto e descrição voltam
preenchidas. Confira no SQL Editor:

```sql
select nome, faixa, descricao, foto_path from public.perfis where id = auth.uid();
```

- [ ] **Step 6: Commit**

```bash
git add alunos/app/perfil/formulario.tsx alunos/app/perfil/page.tsx alunos/app/globals.css
git commit -m "Perfil ganha foto e descricao"
```

---

### Task 9: A fila de liberação do sensei

**Files:**
- Create: `alunos/app/sensei/page.tsx`
- Create: `alunos/app/sensei/fila.tsx`
- Modify: `alunos/app/globals.css`

**Interfaces:**
- Consumes: view `pendentes`, `eh_admin()`, política `perfis_admin_aprova` (Task 4); `urlDaFoto()` (Task 6).
- Produces: rota `/sensei`.

- [ ] **Step 1: Escrever a página do servidor**

Create `alunos/app/sensei/page.tsx`:

```tsx
import { notFound } from 'next/navigation';
import { clienteServidor } from '@/lib/supabase-servidor';
import Fila from './fila';

export default async function Sensei() {
  const supabase = await clienteServidor();
  const { data: ehAdmin } = await supabase.rpc('eh_admin');

  // 404 e não 403: quem não é sensei não precisa saber que esta tela existe.
  if (!ehAdmin) notFound();

  const { data: pendentes } = await supabase
    .from('pendentes')
    .select('id, nome, foto_path, faixa, descricao');

  return <Fila iniciais={pendentes ?? []} />;
}
```

- [ ] **Step 2: Escrever a fila**

Create `alunos/app/sensei/fila.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { clienteNavegador, urlDaFoto } from '@/lib/supabase';

type Pendente = {
  id: string;
  nome: string;
  foto_path: string | null;
  faixa: string | null;
  descricao: string | null;
};

export default function Fila({ iniciais }: { iniciais: Pendente[] }) {
  const [fila, setFila] = useState(iniciais);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function liberar(aluno: Pendente) {
    setErro(null);
    setOcupado(aluno.id);

    const supabase = clienteNavegador();
    const { data: auth } = await supabase.auth.getUser();

    const { error } = await supabase
      .from('perfis')
      .update({ aprovado_em: new Date().toISOString(), aprovado_por: auth.user!.id })
      .eq('id', aluno.id);

    setOcupado(null);

    if (error) {
      setErro(`Não consegui liberar ${aluno.nome}. Tenta de novo.`);
      return;
    }
    setFila((f) => f.filter((x) => x.id !== aluno.id));
  }

  if (fila.length === 0) {
    return (
      <>
        <h1>
          Ninguém na <span className="destaque">fila.</span>
        </h1>
        <p className="apoio">
          Todo mundo que se cadastrou já foi liberado. Quando entrar gente
          nova, aparece aqui.
        </p>
      </>
    );
  }

  return (
    <>
      <h1>
        Liberar <span className="destaque">alunos.</span>
      </h1>
      <p className="apoio">
        {fila.length === 1 ? 'Uma pessoa esperando' : `${fila.length} pessoas esperando`}.
        Libera só quem você reconhece do tatame.
      </p>

      {erro && <div className="aviso">{erro}</div>}

      <ul className="fila">
        {fila.map((aluno) => (
          <li key={aluno.id}>
            <div className="foto-previa">
              {aluno.foto_path ? (
                <img src={urlDaFoto(aluno.foto_path)!} alt="" />
              ) : (
                <span>sem foto</span>
              )}
            </div>

            <div className="fila-quem">
              <b>{aluno.nome}</b>
              <span className="faixa">{aluno.faixa ?? 'sem faixa'}</span>
              {aluno.descricao && <p>{aluno.descricao}</p>}
            </div>

            <button
              type="button"
              onClick={() => liberar(aluno)}
              disabled={ocupado === aluno.id}
            >
              {ocupado === aluno.id ? '...' : 'Liberar'}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
```

- [ ] **Step 3: Estilar a fila**

Append to `alunos/app/globals.css`:

```css
.fila { list-style: none; margin: 0; padding: 0; }
.fila li {
  display: grid;
  grid-template-columns: 72px 1fr;
  gap: 14px;
  align-items: center;
  padding: 18px 0;
  border-top: 1px solid var(--linha);
}
.fila li button { grid-column: 1 / -1; margin: 4px 0 0; }
.fila-quem b { display: block; font-size: 16px; }
.fila-quem p { margin: 6px 0 0; color: var(--texto); font-size: 13px; line-height: 1.5; }

.faixa {
  display: inline-block;
  margin-top: 4px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--vermelho-vivo);
}
```

- [ ] **Step 4: Conferir à mão**

Run: `cd alunos && npm run dev`

1. Com a sua conta de admin, abra `/alunos/sensei`. Esperado: a lista mostra
   quem se cadastrou e ainda não foi liberado.
2. Clique em "Liberar" em alguém. Esperado: a linha some.
3. Confira no SQL Editor:
   ```sql
   select nome, aprovado_em, aprovado_por from public.perfis where aprovado_em is not null;
   ```
4. Com uma conta **que não é admin**, abra `/alunos/sensei`. Esperado: 404.

- [ ] **Step 5: Commit**

```bash
git add alunos/app/sensei alunos/app/globals.css
git commit -m "Tela do sensei: fila de liberacao de aluno novo"
```

---

### Task 10: A grade — avisar que vai

**Files:**
- Create: `alunos/app/grade/page.tsx`
- Create: `alunos/app/grade/sessoes.tsx`
- Modify: `alunos/app/globals.css`
- Test: `alunos/tests/grade.tela.spec.ts`

**Interfaces:**
- Consumes: `sessoesDoDia()` (Task 2), `jaComecou()` (Task 3), `urlDaFoto()` (Task 6), view `roster` e políticas de `presencas` (Tasks 4 e SQL 02).
- Produces: rota `/grade`.

- [ ] **Step 1: Escrever a página do servidor**

Create `alunos/app/grade/page.tsx`:

```tsx
import { clienteServidor } from '@/lib/supabase-servidor';
import { sessoesDoDia } from '@/lib/grade';
import Sessoes from './sessoes';

/** Hoje no fuso de Salvador, em YYYY-MM-DD. */
function hojeNaBahia(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bahia',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export default async function Grade() {
  const hoje = hojeNaBahia();
  const supabase = await clienteServidor();
  const { data: auth } = await supabase.auth.getUser();

  const { data: roster } = await supabase
    .from('roster')
    .select('id, horario, turma, nome, foto_path, faixa, user_id')
    .eq('data_treino', hoje);

  return (
    <Sessoes
      data={hoje}
      sessoes={sessoesDoDia(hoje)}
      roster={roster ?? []}
      eu={auth.user!.id}
    />
  );
}
```

- [ ] **Step 2: Escrever a tela**

Create `alunos/app/grade/sessoes.tsx`:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { clienteNavegador, urlDaFoto } from '@/lib/supabase';
import type { Sessao } from '@/lib/grade';
import { jaComecou } from '@/lib/sessao';

type Presenca = {
  id: string;
  horario: string;
  turma: string;
  nome: string;
  foto_path: string | null;
  faixa: string | null;
  user_id: string | null;
};

export default function Sessoes({
  data,
  sessoes,
  roster,
  eu,
}: {
  data: string;
  sessoes: Sessao[];
  roster: Presenca[];
  eu: string;
}) {
  const [lista, setLista] = useState(roster);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // O relógio precisa andar sozinho: quem deixa a tela aberta às 19:29
  // tem que ver a sessão fechar sem recarregar nada.
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  async function alternar(sessao: Sessao, minha: Presenca | undefined) {
    setErro(null);
    setOcupado(sessao.horario);
    const supabase = clienteNavegador();

    if (minha) {
      const { error } = await supabase.from('presencas').delete().eq('id', minha.id);
      setOcupado(null);
      if (error) return setErro('Não consegui desmarcar. Tenta de novo.');
      setLista((l) => l.filter((p) => p.id !== minha.id));
      return;
    }

    // `nome` é NOT NULL na tabela desde a época do visitante. O roster
    // prefere o nome do perfil, então o que vai aqui só preenche a coluna.
    const { data: perfil } = await supabase
      .from('perfis')
      .select('nome, foto_path, faixa')
      .eq('id', eu)
      .single();

    const { data: nova, error } = await supabase
      .from('presencas')
      .insert({
        user_id: eu,
        nome: perfil?.nome ?? 'Aluno',
        turma: sessao.turma,
        horario: sessao.horario,
        data_treino: data,
        status: 'vou',
      })
      .select('id')
      .single();

    setOcupado(null);
    if (error || !nova) return setErro('Não consegui confirmar. Tenta de novo.');

    setLista((l) => [
      ...l,
      {
        id: nova.id,
        horario: sessao.horario,
        turma: sessao.turma,
        nome: perfil?.nome ?? 'Você',
        foto_path: perfil?.foto_path ?? null,
        faixa: perfil?.faixa ?? null,
        user_id: eu,
      },
    ]);
  }

  const abertas = sessoes.filter((s) => !jaComecou(data, s.horario, agora));

  return (
    <>
      <h1>
        Quem vai <span className="destaque">hoje.</span>
      </h1>

      {sessoes.length === 0 && (
        <p className="apoio">
          Hoje não tem aula. A academia treina de segunda a sexta; sábado é sob
          agendamento, pelo WhatsApp.
        </p>
      )}

      {sessoes.length > 0 && abertas.length === 0 && (
        <p className="apoio">
          As aulas de hoje já começaram. Amanhã a grade abre de novo.
        </p>
      )}

      {erro && <div className="aviso">{erro}</div>}

      {abertas.map((sessao) => {
        const gente = lista.filter((p) => p.horario === sessao.horario && p.turma === sessao.turma);
        const minha = gente.find((p) => p.user_id === eu);

        return (
          <section className="sessao" key={sessao.horario}>
            <header>
              <div>
                <b>{sessao.horario}</b>
                <span className="faixa">
                  {sessao.turma} · {sessao.rotulo}
                </span>
              </div>
              <span className="quantos">
                {gente.length === 0
                  ? 'ninguém ainda'
                  : gente.length === 1
                    ? '1 confirmado'
                    : `${gente.length} confirmados`}
              </span>
            </header>

            {gente.length > 0 && (
              <ul className="quem-vai">
                {gente.map((p) => (
                  <li key={p.id} title={p.nome}>
                    <div className="foto-previa">
                      {p.foto_path ? (
                        <img src={urlDaFoto(p.foto_path)!} alt="" />
                      ) : (
                        <span>{p.nome.slice(0, 1)}</span>
                      )}
                    </div>
                    <small>{p.nome.split(' ')[0]}</small>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              className={minha ? 'botao-fantasma' : ''}
              onClick={() => alternar(sessao, minha)}
              disabled={ocupado === sessao.horario}
            >
              {ocupado === sessao.horario ? '...' : minha ? 'Não vou mais' : 'Eu vou'}
            </button>
          </section>
        );
      })}
    </>
  );
}
```

- [ ] **Step 3: Estilar**

Append to `alunos/app/globals.css`:

```css
.sessao {
  padding: 20px 0;
  border-top: 1px solid var(--linha);
}
.sessao header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 14px;
}
.sessao header b { font-size: 22px; display: block; }
.sessao .quantos {
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.45);
}
.sessao button { margin-bottom: 0; }

/* Rolagem lateral: com 20 confirmados numa sessão cheia, empilhar em
   grade empurraria o botão pra fora da tela do celular. */
.quem-vai {
  list-style: none;
  display: flex;
  gap: 12px;
  margin: 0 0 16px;
  padding: 0 0 6px;
  overflow-x: auto;
}
.quem-vai li { flex: 0 0 auto; text-align: center; width: 56px; }
.quem-vai .foto-previa { width: 56px; height: 56px; flex-basis: 56px; font-size: 18px; }
.quem-vai small {
  display: block;
  margin-top: 6px;
  font-size: 10px;
  color: var(--texto);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

- [ ] **Step 4: Escrever o teste da tela**

Create `alunos/tests/grade.tela.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

// Sem sessão, o middleware manda pra /entrar. É exatamente o que este
// teste confere: a grade não é pública. O caminho com login é conferido
// à mão no passo 5 — semear usuário no Supabase daria mais trabalho que
// valor neste ponto do projeto.
test('a grade não abre pra quem não está logado', async ({ page }) => {
  await page.goto('/grade');
  await expect(page).toHaveURL(/\/entrar/);
});
```

- [ ] **Step 5: Rodar o teste e conferir o resto à mão**

Run: `cd alunos && npx playwright test --project=tela grade`
Expected: 1 passed.

À mão, com `npm run dev` e uma conta aprovada, em `/alunos/grade`:
1. As sessões de hoje aparecem, e só as que ainda não começaram.
2. "Eu vou" faz sua foto aparecer na fileira e o contador subir.
3. "Não vou mais" tira você da fileira.
4. Recarregue: o estado se mantém.
5. Clique duas vezes rápido em "Eu vou": não pode criar duas linhas — o
   índice `presencas_uma_por_treino` barra. Confira:
   ```sql
   select horario, turma, count(*) from public.presencas
   where data_treino = current_date group by 1, 2;
   ```
6. Abra a landing em `/#horarios` e confirme que a grade pública continua
   mostrando os confirmados, como antes.

- [ ] **Step 6: Commit**

```bash
git add alunos/app/grade alunos/app/globals.css alunos/tests/grade.tela.spec.ts
git commit -m "Grade: avisar que vai e ver quem vai, ate a hora da aula"
```

---

### Task 11: Navegação entre as telas e o botão do rodapé

**Files:**
- Modify: `alunos/app/layout.tsx`
- Modify: `alunos/app/globals.css`
- Modify: `index.html`

**Interfaces:**
- Consumes: `clienteServidor()`, `eh_admin()`.
- Produces: nada. Última tarefa do plano.

- [ ] **Step 1: Pôr um menu no layout**

Modify `alunos/app/layout.tsx` — o arquivo inteiro passa a ser:

```tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import { clienteServidor } from '@/lib/supabase-servidor';
import './globals.css';

export const metadata: Metadata = {
  title: 'Imperial · Área do Aluno',
  description: 'Presença, treinos e ranking da Imperial Jiu Jitsu.',
  robots: { index: false, follow: false }, // área privada não vai pro Google
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await clienteServidor();
  const { data: auth } = await supabase.auth.getUser();

  // O menu só existe pra quem passou do porteiro. Quem está esperando
  // liberação não deve ver links que vão dar em redirecionamento.
  const { data: aprovado } = auth.user ? await supabase.rpc('esta_aprovado') : { data: false };
  const { data: ehAdmin } = auth.user ? await supabase.rpc('eh_admin') : { data: false };

  return (
    <html lang="pt-BR">
      <body>
        <div className="envelope">
          <div className="marca">Imperial Jiu Jitsu · Área do Aluno</div>

          {aprovado && (
            <nav className="menu">
              <Link href="/grade">Quem vai</Link>
              <Link href="/perfil">Meu perfil</Link>
              {ehAdmin && <Link href="/sensei">Liberar</Link>}
            </nav>
          )}

          {children}
        </div>
      </body>
    </html>
  );
}
```

- [ ] **Step 2: Estilar o menu**

Append to `alunos/app/globals.css`:

```css
.menu {
  display: flex;
  gap: 18px;
  margin: -14px 0 28px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--linha);
}
.menu a {
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.6);
  text-decoration: none;
}
.menu a:hover { color: var(--vermelho-vivo); }
```

- [ ] **Step 3: Alinhar o rodapé da landing**

Modify `index.html` — na coluna "Navegar" do rodapé, troque:

```html
          <li><a href="/alunos">Área do Aluno</a></li>
```

por:

```html
          <li><a href="/alunos">Sou aluno</a></li>
```

O menu do topo já diz "Sou aluno" (`class="nav-aluno"`) e não muda.

- [ ] **Step 4: Conferir**

Run, na raiz do projeto: `npm test`
Expected: os testes da landing continuam passando — a troca é só de texto,
mas o rodapé é coberto por `tests/layout.spec.ts` e vale conferir.

Run: `cd alunos && npm test`
Expected: tudo passa.

- [ ] **Step 5: Commit**

```bash
git add alunos/app/layout.tsx alunos/app/globals.css index.html
git commit -m "Menu da area do aluno e rodape da landing dizendo Sou aluno"
```

---

## Depois deste plano

O que fica de pé ao final: o aluno cria conta com senha, monta perfil com
foto e descrição, espera o sensei liberar, e então avisa que vai ao treino e
vê quem mais vai — com a lista sumindo quando a aula começa.

O que **não** fica, e vira plano próprio, na ordem do spec §9:

3. Treino, validação e mural
4. Ranking e desafios
5. Castigos

Duas dívidas conhecidas, registradas para não sumirem:

- **As políticas de acesso não têm teste automatizado.** As conferências
  manuais das Tasks 4, 6, 9 e 10 são a única prova de que o porteiro fecha.
  Quando o projeto ganhar um Supabase de teste, elas viram teste de verdade.
- **`api/presenca.js` continua inserindo presença sem `user_id`**, para o
  visitante da aula experimental. Isso é intencional (o índice único ignora
  linhas sem dono), mas significa que a landing e o app escrevem na mesma
  tabela por caminhos diferentes. Se um dia a regra de presença mudar, os
  dois lados precisam mudar juntos.

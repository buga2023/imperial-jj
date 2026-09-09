-- ============================================================
-- Imperial Jiu Jitsu — App de Alunos
-- Etapa 1: contas, perfis e o papel de admin
--
-- COMO RODAR: painel do Supabase → SQL Editor → cola tudo → Run.
-- Roda uma vez só. É seguro rodar de novo (tudo usa IF NOT EXISTS).
--
-- ANTES DE RODAR A PARTE 6, FAÇA BACKUP: ela APAGA as presenças
-- antigas e não tem volta.
-- ============================================================


-- ------------------------------------------------------------
-- 1. PERFIS
-- Um por usuário autenticado. Substitui o nome digitado do zero
-- a cada presença.
-- ------------------------------------------------------------
create table if not exists public.perfis (
  id          uuid primary key references auth.users(id) on delete cascade,
  nome        text not null check (char_length(nome) between 2 and 80),
  foto_path   text,
  faixa       text check (faixa in ('branca','azul','roxa','marrom','preta')),
  telefone    text,
  nascimento  date not null,
  criado_em   timestamptz not null default now(),

  -- A barreira dos 16 anos mora aqui, no banco, não só na tela.
  -- Validação de front-end é conveniência; regra de negócio que
  -- importa se defende no banco, senão basta chamar a API direto.
  constraint maior_de_16 check (nascimento <= (current_date - interval '16 years'))
);

comment on column public.perfis.nascimento is
  'Declarada pelo aluno. Não há verificação documental — a academia conhece seus alunos e pode revisar.';


-- ------------------------------------------------------------
-- 2. ADMINS (o "sensei")
-- Papel concedido, não campo editável pelo próprio usuário.
-- ------------------------------------------------------------
create table if not exists public.admins (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  criado_em   timestamptz not null default now(),
  criado_por  uuid references auth.users(id)
);

-- Usada pelas políticas abaixo. SECURITY DEFINER porque a política
-- de `admins` consulta a própria `admins` — sem isso, recursão infinita.
create or replace function public.eh_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = uid);
$$;


-- ------------------------------------------------------------
-- 3. REGRAS DE ACESSO — perfis
-- ------------------------------------------------------------
alter table public.perfis enable row level security;

-- Aluno logado vê nome, foto e faixa dos colegas (o roster e o
-- ranking dependem disso). Telefone e nascimento ficam fora pela
-- view da parte 5 — nunca exponha `perfis` direto no cliente.
drop policy if exists perfis_leitura on public.perfis;
create policy perfis_leitura on public.perfis
  for select to authenticated
  using (true);

drop policy if exists perfis_insere_proprio on public.perfis;
create policy perfis_insere_proprio on public.perfis
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists perfis_edita_proprio on public.perfis;
create policy perfis_edita_proprio on public.perfis
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Ninguém apaga perfil pelo app. Se precisar, é pelo painel.


-- ------------------------------------------------------------
-- 4. REGRAS DE ACESSO — admins
-- Só admin promove admin. Isso impede escalada de privilégio.
-- ------------------------------------------------------------
alter table public.admins enable row level security;

drop policy if exists admins_leitura on public.admins;
create policy admins_leitura on public.admins
  for select to authenticated
  using (public.eh_admin());

drop policy if exists admins_so_admin_promove on public.admins;
create policy admins_so_admin_promove on public.admins
  for insert to authenticated
  with check (public.eh_admin());

drop policy if exists admins_so_admin_remove on public.admins;
create policy admins_so_admin_remove on public.admins
  for delete to authenticated
  using (public.eh_admin());


-- ------------------------------------------------------------
-- 5. VIEW PÚBLICA DO PERFIL
-- É ISSO que o app consome. Telefone e data de nascimento não
-- saem daqui — um aluno não precisa do telefone do outro.
-- ------------------------------------------------------------
create or replace view public.perfis_publicos
with (security_invoker = true) as
  select id, nome, foto_path, faixa, criado_em
  from public.perfis;


-- ------------------------------------------------------------
-- 6. LIMPEZA DAS PRESENÇAS ANTIGAS
-- Decisão do dono: as linhas sem usuário não valem como histórico.
--
-- >>> FAÇA BACKUP ANTES. NÃO TEM VOLTA. <<<
-- Rode as duas linhas abaixo separadamente, e só quando tiver
-- certeza. Deixei comentado de propósito.
-- ------------------------------------------------------------
-- select count(*) from public.presencas;   -- confere o que vai sumir
-- delete from public.presencas;            -- apaga


-- ------------------------------------------------------------
-- 7. PRESENÇAS GANHAM DONO
-- (preparação para a etapa 2; não muda nada do que já funciona)
-- ------------------------------------------------------------
alter table public.presencas
  add column if not exists user_id uuid references auth.users(id) on delete set null;

alter table public.presencas
  add column if not exists status text not null default 'vou'
  check (status in ('vou','cancelei'));

create index if not exists presencas_user_idx on public.presencas(user_id);


-- ------------------------------------------------------------
-- 8. DEPOIS DE RODAR: vire admin
-- Entre no app uma vez pelo link mágico para criar seu usuário,
-- descubra seu id e rode:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'seu@email.com';
--
-- Esse primeiro insert precisa ser feito pelo SQL Editor, porque
-- a política exige que já exista um admin — e ainda não existe
-- nenhum. É o problema do primeiro ovo, resolvido à mão, uma vez.
-- ------------------------------------------------------------

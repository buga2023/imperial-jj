-- Tabela de leads da aula experimental (usada por /api/aula-experimental).
-- Rode no SQL Editor do Supabase.

create table if not exists public.leads (
  id          bigint generated always as identity primary key,
  nome        text        not null check (char_length(nome) between 2 and 80),
  whatsapp    text        not null,
  turma       text        not null check (turma in ('Kids', 'Iniciante', 'Adulto')),
  origem      text        not null default 'site/aula-experimental',
  criado_em   timestamptz not null default now()
);

create index if not exists leads_criado_em_idx on public.leads (criado_em desc);

-- RLS ligado e SEM policy: só a service_role (usada no serverless) escreve.
alter table public.leads enable row level security;

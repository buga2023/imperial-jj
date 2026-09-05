-- ============================================================
-- MIGRAÇÃO da tabela public.presencas (ela JÁ EXISTE)
-- Rode inteiro, de uma vez, no SQL Editor do Supabase.
-- A ordem importa: limpar → travar → indexar.
-- ============================================================

-- Cria só se ainda não existir (no projeto atual ela existe, com id uuid).
create table if not exists public.presencas (
  id            uuid        primary key default gen_random_uuid(),
  nome          text        not null,
  turma         text        not null,
  horario       text        not null,
  data_treino   date        not null,
  confirmado_em timestamptz not null default now()
);


-- ── PASSO 1 · Limpar o lixo ─────────────────────────────────
-- A tabela está aberta para escrita pública e alguém floodou:
-- ~24.090 linhas em 3 nomes ('BOSTAVO', 'Alfaya', 'teste').
-- Confira antes de apagar:
--     select nome, count(*) from public.presencas group by nome order by 2 desc;

delete from public.presencas
where lower(nome) in ('bostavo', 'alfaya', 'teste');

-- Rede de segurança: qualquer confirmação de treino que já passou
-- não serve para nada no roster e só atrapalha.
delete from public.presencas
where data_treino < current_date - interval '30 days';


-- ── PASSO 2 · Fechar a escrita pública ──────────────────────
-- Hoje um DELETE com a chave anon (que está no HTML, é pública)
-- devolve 204: qualquer visitante consegue apagar a tabela inteira.
-- Com RLS ligado, o anon só faz o que uma policy permitir.

alter table public.presencas enable row level security;

-- Remove qualquer policy permissiva herdada.
do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'presencas'
  loop
    execute format('drop policy %I on public.presencas', p.policyname);
  end loop;
end $$;

-- LEITURA pública: o site mostra a lista de confirmados a quem abre o
-- modal. Só nome/turma/horário ficam expostos — nunca guarde telefone
-- nem e-mail nesta tabela.
create policy "roster legivel publicamente"
  on public.presencas for select
  to anon, authenticated
  using (true);

-- ESCRITA: nenhuma policy de insert/update/delete. Com RLS ligado e sem
-- policy, só a service_role (usada dentro de /api/presenca, no servidor)
-- consegue gravar. O navegador nunca escreve direto.


-- ── PASSO 3 · Índices ───────────────────────────────────────
-- Só depois da limpeza: o índice único falha se houver duplicata.

-- Cobre exatamente a consulta do roster no site.
create index if not exists presencas_sessao_idx
  on public.presencas (data_treino, horario, turma, confirmado_em);

-- Mesma pessoa não entra duas vezes na mesma sessão. Protege contra
-- duplo-clique e reenvio de formulário.
create unique index if not exists presencas_sem_duplicata_idx
  on public.presencas (data_treino, horario, turma, lower(nome));


-- ── Conferência ─────────────────────────────────────────────
-- Deve sobrar pouca coisa e o RLS deve aparecer como ativo:
--     select count(*) from public.presencas;
--     select relrowsecurity from pg_class where relname = 'presencas';

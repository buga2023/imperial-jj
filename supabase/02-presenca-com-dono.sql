-- ============================================================
-- Imperial Jiu Jitsu — App de Alunos
-- Etapa 2: presença com dono (marcar e desmarcar)
--
-- Cola no SQL Editor e roda. Seguro rodar de novo.
-- ============================================================

-- ------------------------------------------------------------
-- 1. A grade da landing precisa continuar lendo sem login.
-- Sem isso o site público para de mostrar quem confirmou.
-- ------------------------------------------------------------
alter table public.presencas enable row level security;

drop policy if exists presencas_leitura_publica on public.presencas;
create policy presencas_leitura_publica on public.presencas
  for select
  to anon, authenticated
  using (true);


-- ------------------------------------------------------------
-- 2. Aluno logado marca a própria presença.
-- O `user_id = auth.uid()` é o que impede alguém de confirmar
-- presença no nome de outro.
-- ------------------------------------------------------------
drop policy if exists presencas_marca_propria on public.presencas;
create policy presencas_marca_propria on public.presencas
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists presencas_edita_propria on public.presencas;
create policy presencas_edita_propria on public.presencas
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists presencas_apaga_propria on public.presencas;
create policy presencas_apaga_propria on public.presencas
  for delete to authenticated
  using (user_id = auth.uid());


-- ------------------------------------------------------------
-- 3. Uma presença por aluno, por treino.
-- Sem isso, dois toques no botão criam duas linhas e a contagem
-- de vagas mente.
--
-- O índice ignora linhas sem dono de propósito: as do visitante
-- da aula experimental, que entram pela API e não têm user_id.
-- ------------------------------------------------------------
create unique index if not exists presencas_uma_por_treino
  on public.presencas (user_id, data_treino, horario, turma)
  where user_id is not null;


-- ------------------------------------------------------------
-- 4. Quem confirmou, com o perfil junto.
-- A grade da landing hoje lê `nome` da própria linha. Para o
-- aluno logado o nome certo é o do perfil — se ele corrigir o
-- nome, o roster acompanha em vez de guardar o nome antigo.
-- ------------------------------------------------------------
create or replace view public.roster
with (security_invoker = true) as
  select
    p.id,
    p.data_treino,
    p.horario,
    p.turma,
    p.confirmado_em,
    p.user_id,
    coalesce(pf.nome, p.nome)            as nome,
    coalesce(pf.foto_path, p.foto_path)  as foto_path,
    pf.faixa                             as faixa
  from public.presencas p
  left join public.perfis pf on pf.id = p.user_id
  where p.status = 'vou';

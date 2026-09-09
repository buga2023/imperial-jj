-- ============================================================
-- Imperial Jiu Jitsu — Área do Aluno
-- Etapa 1: porteiro do sensei, descrição no perfil, foto
--
-- COMO RODAR: painel do Supabase → SQL Editor → cola tudo → Run.
-- Seguro rodar de novo.
--
-- PRÉ-REQUISITO: 01-perfis-e-admins.sql e 02-presenca-com-dono.sql
-- já rodados neste projeto.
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
-- A política de leitura de 01-perfis-e-admins.sql era `using (true)`:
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


-- ------------------------------------------------------------
-- 4. O ALUNO NÃO SE AUTO-APROVA
--
-- A política antiga de update deixava o aluno escrever qualquer
-- coluna da própria linha — e `aprovado_em` é uma delas. Um UPDATE
-- direto na API abriria a porta sozinho.
--
-- O gatilho é mais seguro que um WITH CHECK aqui: a política de
-- update não consegue comparar o valor novo com o antigo sem uma
-- subconsulta na própria tabela, e o gatilho tem OLD e NEW na mão.
-- ------------------------------------------------------------
create or replace function public.trava_aprovacao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Admin manda. Fora isso, os campos de aprovação são intocáveis.
  if public.eh_admin() then
    return new;
  end if;

  if new.aprovado_em is distinct from old.aprovado_em
     or new.aprovado_por is distinct from old.aprovado_por then
    raise exception 'quem libera acesso e o professor';
  end if;

  return new;
end;
$$;

drop trigger if exists perfis_trava_aprovacao on public.perfis;
create trigger perfis_trava_aprovacao
  before update on public.perfis
  for each row execute function public.trava_aprovacao();

-- Perfil novo nasce sempre pendente, seja lá o que o cliente mandar.
create or replace function public.nasce_pendente()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.eh_admin() then
    new.aprovado_em := null;
    new.aprovado_por := null;
  end if;
  return new;
end;
$$;

drop trigger if exists perfis_nasce_pendente on public.perfis;
create trigger perfis_nasce_pendente
  before insert on public.perfis
  for each row execute function public.nasce_pendente();

-- O update do próprio perfil continua permitido; o gatilho acima é
-- quem decide o que dentro da linha pode mudar.
drop policy if exists perfis_edita_proprio on public.perfis;
create policy perfis_edita_proprio on public.perfis
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists perfis_admin_aprova on public.perfis;
create policy perfis_admin_aprova on public.perfis
  for update to authenticated
  using (public.eh_admin())
  with check (public.eh_admin());


-- ------------------------------------------------------------
-- 5. A VIEW QUE O APP CONSOME
-- Telefone e nascimento continuam fora. Descrição entra.
-- Quem não foi aprovado não aparece para os colegas.
--
-- DROP antes do CREATE porque `create or replace view` só aceita
-- acrescentar coluna no fim da lista, e `descricao` entra no meio.
-- Derrubar é seguro: view não guarda dado, e nada no banco depende
-- desta (o app é o único consumidor).
-- ------------------------------------------------------------
drop view if exists public.perfis_publicos;
create view public.perfis_publicos
with (security_invoker = true) as
  select id, nome, foto_path, faixa, descricao, criado_em
  from public.perfis
  where aprovado_em is not null;


-- ------------------------------------------------------------
-- 6. A FILA DO SENSEI
-- security_invoker: quem não é admin não enxerga linha nenhuma aqui,
-- porque a política de `perfis` já barra. A view não cria buraco.
-- ------------------------------------------------------------
drop view if exists public.pendentes;
create view public.pendentes
with (security_invoker = true) as
  select id, nome, foto_path, faixa, descricao, criado_em
  from public.perfis
  where aprovado_em is null;


-- ------------------------------------------------------------
-- 7. PRESENÇA SÓ DE QUEM FOI APROVADO
-- A política de 02-presenca-com-dono.sql deixava qualquer logado
-- marcar. Agora precisa ter passado pelo porteiro.
-- ------------------------------------------------------------
drop policy if exists presencas_marca_propria on public.presencas;
create policy presencas_marca_propria on public.presencas
  for insert to authenticated
  with check (user_id = auth.uid() and public.esta_aprovado());


-- ------------------------------------------------------------
-- 8. A FOTO DO PERFIL
--
-- O bucket `rosto` já existe e já é usado pela landing (as fotos do
-- visitante entram por /api/presenca, do servidor). A foto do aluno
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


-- ============================================================
-- CONFERÊNCIA — rode e compare com o esperado
-- ============================================================
--
-- (a) as três colunas novas existem?  ESPERADO: 3 linhas.
--     select column_name from information_schema.columns
--      where table_name = 'perfis'
--        and column_name in ('descricao','aprovado_em','aprovado_por');
--
-- (b) a função responde?  ESPERADO: false.
--     select public.esta_aprovado('00000000-0000-0000-0000-000000000000');
--
-- (c) quem está na fila esperando liberação?
--     select nome, criado_em from public.perfis where aprovado_em is null;
--
-- (d) a view pública só mostra aprovado?  ESPERADO: nenhum pendente aqui.
--     select id, nome from public.perfis_publicos;
--
--
-- ============================================================
-- DEPOIS DE RODAR: vire admin e libere a si mesmo
-- ============================================================
-- O primeiro admin não tem quem o promova nem quem o libere. É o
-- problema do primeiro ovo, resolvido à mão, uma vez.
--
-- 1) Entre no app uma vez (crie a conta em /alunos/entrar e monte o
--    perfil), pra que seu usuário exista.
--
-- 2) Troque o e-mail abaixo pelo seu e rode as duas linhas:
--
--     insert into public.admins (user_id)
--     select id from auth.users where email = 'seu@email.com'
--     on conflict do nothing;
--
--     update public.perfis
--        set aprovado_em = now(), aprovado_por = id
--      where id = (select id from auth.users where email = 'seu@email.com');
--
-- 3) Confira:  ESPERADO: sua linha, com data preenchida.
--     select p.nome, p.aprovado_em, (a.user_id is not null) as e_admin
--       from public.perfis p
--       left join public.admins a on a.user_id = p.id;

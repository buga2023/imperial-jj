-- ============================================================
-- Fotos do roster + atualização automática da lista
-- Rode DEPOIS de sql/presencas.sql, no SQL Editor do Supabase.
-- ============================================================

-- ── 1 · Coluna da foto ──────────────────────────────────────
-- Guarda só o caminho no Storage, nunca o binário. Nada de e-mail
-- ou telefone nesta tabela: ela é lida publicamente pelo site.
alter table public.presencas
  add column if not exists foto_path text;


-- ── 2 · Realtime ────────────────────────────────────────────
-- Sem isso o site só atualiza a lista quando alguém recarrega a página.
-- Com a publicação ligada, cada INSERT chega em todo mundo que está
-- com o modal aberto.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'presencas'
  ) then
    alter publication supabase_realtime add table public.presencas;
  end if;
end $$;

-- REPLICA IDENTITY FULL faz o payload do realtime trazer a linha inteira.
alter table public.presencas replica identity full;


-- ── 3 · Bucket das fotos ────────────────────────────────────
-- Público para leitura (a foto aparece na lista de confirmados),
-- escrita só pelo servidor via service_role.
insert into storage.buckets (id, name, public)
values ('rosto', 'rosto', true)
on conflict (id) do update set public = true;

-- Limpa policies antigas do bucket antes de recriar.
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname like 'rosto %'
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- LEITURA pública: é o que faz a foto aparecer no roster.
create policy "rosto leitura publica"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'rosto');

-- Sem policy de insert/update/delete: só a service_role escreve, pelo
-- /api/presenca. O navegador nunca sobe arquivo direto pro bucket —
-- senão qualquer um enche seu Storage.


-- ── Conferência ─────────────────────────────────────────────
--   select column_name from information_schema.columns
--    where table_name = 'presencas';
--   select tablename from pg_publication_tables
--    where pubname = 'supabase_realtime';

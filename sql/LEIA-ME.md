# Banco — o que rodar, na ordem

Tudo no **SQL Editor** do Supabase, projeto `hemventterwovmirfohx`.
A ordem importa: o passo 1 limpa o lixo antes do 2 criar o índice único, e
o 3 depende da tabela já existir.

| # | Arquivo | Por quê |
|---|---|---|
| 1 | `presencas.sql` | Apaga ~24 mil linhas de spam, **fecha a escrita pública** e cria os índices |
| 2 | `leads.sql` | Cria a tabela que a API de aula grátis grava — hoje ela não existe e **todo lead se perde** |
| 3 | `avatares.sql` | Coluna da foto, Realtime ligado e bucket `rosto` |

## Por que o passo 1 é urgente

Testado em 05/09/2026: um `DELETE` na tabela `presencas` usando a chave
pública (a mesma que está no HTML, visível no DevTools) devolveu **HTTP 204**.
Qualquer visitante consegue apagar a tabela inteira. E já abusaram: 24.090
linhas em três nomes (`BOSTAVO`, `Alfaya`, `teste`).

O `presencas.sql` liga a RLS e deixa só o `SELECT` liberado. A escrita passa
a exigir a `service_role`, que vive apenas no servidor, dentro de
`/api/presenca`.

## O que cada coisa faz no site

**Realtime (`avatares.sql`)** — com a publicação ligada, quem está com o
modal de um treino aberto vê a lista crescer sozinha quando outra pessoa
confirma. Sem isso, só atualiza recarregando a página.

**Bucket `rosto`** — leitura pública (a foto aparece na lista), escrita
bloqueada para o anon. O navegador nunca sobe arquivo direto: manda a
imagem para `/api/presenca`, que redimensiona no cliente para 512px e
sobe pelo servidor. Se o upload falhar, a presença entra sem foto.

## Verificação depois de rodar

```sql
-- deve sobrar pouca coisa
select count(*) from public.presencas;

-- deve ser true
select relrowsecurity from pg_class where relname = 'presencas';

-- deve listar presencas
select tablename from pg_publication_tables where pubname = 'supabase_realtime';

-- deve existir
select column_name from information_schema.columns
 where table_name = 'presencas' and column_name = 'foto_path';
```

E o teste que importa: tente apagar com a chave pública. Depois do passo 1
isso precisa falhar.

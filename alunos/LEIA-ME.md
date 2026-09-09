# Área do Aluno — como rodar e como publicar

Aplicação Next.js que vive em `/alunos`, no mesmo domínio da landing.
A landing continua sendo o `index.html` estático da raiz.

## Rodar na sua máquina

```bash
cd alunos
npm install
npm run dev        # http://localhost:3000/alunos
npm test           # 28 testes (lógica + tela)
```

O `.env.local` já tem a URL e a chave `anon` do Supabase. As duas são
públicas por natureza — vão para o navegador de qualquer visitante e já
aparecem no `index.html` da landing. **Quem protege os dados são as
políticas de acesso (RLS), não o segredo da chave.**

## O que já funciona

- Entrada por **e-mail e senha** (`/entrar`), com recuperação por e-mail.
- **Porteiro:** quem cria conta fica em `/aguardando` até o sensei liberar.
  A regra mora no banco (`esta_aprovado()`), não só na tela.
- Perfil com **foto, descrição, nome, faixa, nascimento e WhatsApp**
  (`/perfil`). A foto é reduzida para 512px no navegador antes de subir.
- Bloqueio de menores de 16, validado **no banco**.
- **Grade** (`/grade`): o aluno avisa que vai, desmarca até a aula começar,
  e vê quem mais vai com foto e faixa. A sessão some da grade no horário
  de início — a conta usa o fuso `America/Bahia`, não o do servidor.
- **Tela do sensei** (`/sensei`): fila de liberação de aluno novo.
  Dá 404 para quem não é admin.
- Proteção de rota no middleware: tudo é privado por padrão; só `/entrar` e
  `/auth/callback` são abertos. Página nova nasce protegida.

## O que ainda não existe

Treino com foto validada, mural, ranking, desafios e castigos. São as
etapas 3 a 5 do spec em
`docs/superpowers/specs/2026-09-09-area-do-aluno-design.md`.

## Banco

Três arquivos em `supabase/`, rodados em ordem no SQL Editor:

1. `01-perfis-e-admins.sql` — perfis, admins, papel do sensei
2. `02-presenca-com-dono.sql` — presença com dono, view `roster`
3. `03-porteiro-descricao-e-foto.sql` — aprovação, descrição, bucket da foto

### O primeiro admin

O primeiro sensei não tem quem o promova nem quem o libere. Depois de
criar sua conta pelo app, rode no SQL Editor, com o seu e-mail:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'seu@email.com'
on conflict do nothing;

update public.perfis
   set aprovado_em = now(), aprovado_por = id
 where id = (select id from auth.users where email = 'seu@email.com');
```

## Publicar

O app é um **projeto próprio** na Vercel (`imperial-alunos`), com Root
Directory `alunos`. A landing (`imperial-jj`) tem o rewrite em
`vercel.json` que liga `/alunos` a ele.

```bash
cd alunos && npx vercel deploy --prod    # o app
cd ..     && npx vercel deploy --prod    # a landing
```

**Cuidado:** o rewrite precisa estar commitado. Um deploy disparado pelo
GitHub usa o que está no repositório, não o que está na sua máquina — com
o rewrite só local, `/alunos` volta 404 em produção.

## Limites conhecidos

- **O domínio `imperialjiujitsu.com` não aponta para a Vercel.** Hoje ele é
  servido por Apache/WordPress. O que está no ar pela Vercel responde em
  `imperial-jj.vercel.app`. Enquanto o DNS não mudar, o aluno precisa desse
  endereço.
- **As políticas de acesso não têm teste automatizado.** Não há Supabase de
  teste no projeto. As conferências manuais estão no fim de cada arquivo
  SQL — faça-as ao mexer em política.
- **Confirmação de e-mail.** Se estiver ligada no Supabase, o aluno precisa
  clicar num link antes de entrar, e o SMTP compartilhado do plano gratuito
  cai em spam. Para soltar aos alunos, ou desligue a confirmação, ou
  configure SMTP próprio em **Authentication → Emails → SMTP** (Resend e
  Brevo têm plano gratuito suficiente).

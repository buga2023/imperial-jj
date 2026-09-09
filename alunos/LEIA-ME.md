# Área do Aluno — como rodar e como publicar

Aplicação Next.js que vive em `/alunos`, no mesmo domínio da landing.
A landing continua sendo o `index.html` estático da raiz e não foi tocada.

## Rodar na sua máquina

```bash
cd alunos
npm install
npm run dev        # http://localhost:3000/alunos
```

O arquivo `.env.local` já está preenchido com a URL e a chave `anon` do
Supabase. As duas são públicas por natureza — vão para o navegador de
qualquer visitante e já aparecem no `index.html` da landing. **Quem protege
os dados são as políticas de acesso (RLS), não o segredo da chave.**

## O que já funciona

- Entrada por link mágico, sem senha (`/alunos/entrar`).
- Retorno do link e criação da sessão em cookie (`/alunos/auth/callback`).
- Perfil com nome, faixa, nascimento e WhatsApp (`/alunos/perfil`).
- Bloqueio de menores de 16, validado **no banco** e não só na tela.
- Proteção de rota no middleware: tudo é privado por padrão; só `/entrar` e
  `/auth/callback` são abertos. Página nova nasce protegida sem ninguém
  precisar lembrar de protegê-la.

## O que ainda não existe

Presença com dono, envio de foto de treino, fila de validação do admin,
grupos e ranking. São as etapas 2 a 4 da especificação em
`docs/superpowers/specs/2026-09-08-app-alunos-design.md`.

## Publicar na Vercel

O app é um **projeto próprio** na Vercel, separado do site:

1. Novo projeto na Vercel apontando para este repositório.
2. **Root Directory:** `alunos`
3. **Environment Variables:** `NEXT_PUBLIC_SUPABASE_URL` e
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (os mesmos valores do `.env.local`).
4. No **projeto do site** (a landing), acrescente o rewrite abaixo ao
   `vercel.json`, trocando pela URL real do projeto do app:

```json
"rewrites": [
  { "source": "/alunos", "destination": "https://SEU-APP.vercel.app/alunos" },
  { "source": "/alunos/:caminho*", "destination": "https://SEU-APP.vercel.app/alunos/:caminho*" }
]
```

Não coloquei esse trecho no `vercel.json` agora porque a URL do projeto do
app ainda não existe — um rewrite apontando para um endereço inventado
derrubaria `/alunos` em produção.

## Antes de soltar para os alunos

O Supabase gratuito envia e-mail por um servidor compartilhado, com limite
baixo e alta chance de cair em spam. Com vários alunos entrando ao mesmo
tempo, o link não chega e ninguém consegue entrar.

Configure um SMTP próprio em **Authentication → Emails → SMTP**. Resend e
Brevo têm plano gratuito suficiente. Isso não trava o teste, mas trava o
lançamento.

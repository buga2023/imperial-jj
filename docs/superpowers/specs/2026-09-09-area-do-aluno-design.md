# Área do Aluno — Imperial Jiu Jitsu

**Data:** 2026-09-09
**Status:** aprovado pelo dono
**Substitui:** `2026-09-08-app-alunos-design.md`

---

## 1. O que é

Uma área fechada em `/alunos`, no mesmo domínio da landing, onde o aluno
matriculado tem perfil com foto, avisa que vai ao treino, comprova o treino
com foto validada pelo sensei, aparece no mural da academia e compete no
ranking de quem mais treina.

O mecanismo central é emprestado do Gym Rats: **treino só conta depois que o
sensei valida a foto**. Isso resolve dois problemas de uma vez — o aluno
marcando "treinei" de casa, e a moderação do que é postado. Nada entra no
mural sozinho.

## 2. O que mudou em relação ao desenho de 08/09

O dono revisou o escopo. Quatro decisões novas, todas registradas aqui porque
contradizem o documento anterior:

| Antes | Agora | Por quê |
|---|---|---|
| "Não é uma rede social" | **Tem mural** da academia | O dono quer a "rede social do treino". O mural só mostra treino já validado, então a moderação vem junto |
| Login por link mágico | **E-mail e senha** | O link mágico depende do e-mail chegar; o SMTP gratuito do Supabase cai em spam. Senha entra na hora |
| Grupos e ranking por grupo | **Sem grupos.** A academia é o grupo | Enquanto o mural for único, grupo é tabela a mais sem ninguém pedindo |
| Qualquer e-mail entra | **Sensei aprova cada aluno novo** | Com foto e rotina dos alunos lá dentro, precisa de porteiro |

Adiciona também o campo **descrição** no perfil e o **castigo** aplicado pelo
sensei, que não existiam.

## 3. O que não é

- **Não é para a turma Juvenil.** Restrito a maiores de 16 anos. Presença das
  crianças continua pela mão do professor, fora do app.
- **Não é para o visitante.** Quem vem do Instagram para a aula experimental
  continua no fluxo atual (nome + WhatsApp, sem conta). Exigir login antes de
  conhecer a academia mataria a conversão.
- **Não é aberto.** Não há perfil público indexável, não há descoberta de
  pessoas, não há como entrar sem o sensei liberar.

## 4. Decisões fixas

| Decisão | Escolha | Por quê |
|---|---|---|
| Idade mínima | 16+ | Evita a classe inteira de problemas de consentimento de menor em feed de fotos |
| Autenticação | E-mail e senha | Não depende de entrega de e-mail; e-mail só para recuperar senha |
| Porteiro | Aprovação do sensei | Um toque por aluno novo; ninguém de fora passa |
| Banco | Mesmo Supabase da landing | Reaproveita `presencas`, storage e a grade que já funciona |
| Isolamento | Regras de acesso (RLS) | Isolamento lógico basta; dois bancos dobrariam custo e manutenção |
| Front-end | App Next.js própria em `/alunos` | O `index.html` da landing já tem 7.000 linhas e não deve carregar o peso do app |
| Prova de treino | Foto validada pelo sensei | Torna o número real e embute a moderação no fluxo |
| Mural | Só treino validado | Nada aparece sem passar pelo sensei |
| Castigo | Só marcação, sem prova | O sensei aplica e o sensei quita. Simples de propósito |

## 5. Arquitetura

```
imperialjiujitsu.com/          -> index.html estático (landing)
                                  + botão "Sou aluno" no menu e no rodapé
imperialjiujitsu.com/alunos    -> aplicação Next.js (área fechada)
                                  /entrar      (e-mail + senha)
                                  /perfil
                                  /grade
                                  /treinos
                                  /mural
                                  /ranking
                                  /sensei      (restrito)
                     /api/*     -> funções serverless atuais (visitante)
                                  Supabase (mesmo projeto)
```

A landing continua estática e rápida. O visitante do Instagram nunca carrega
um byte do app.

### Ponto de contato com a landing

A grade de `#horarios` já lê `presencas` e mostra quem confirmou. **Continua
funcionando igual**, e continua pública. A diferença: as linhas passam a ter
dono, e o aluno logado pode desmarcar a própria presença.

Foto, faixa e descrição do aluno **não** aparecem na landing. Só dentro de
`/alunos`, e só para quem foi liberado.

## 6. Modelo de dados

### Já existe e não muda

`presencas` (com `user_id` e `status`), a view `roster`, e as políticas —
tudo em `supabase/01-perfis-e-admins.sql` e `02-presenca-com-dono.sql`.

### `perfis` — ganha duas coisas

- `descricao` text, até 200 caracteres, opcional.
- `aprovado_em` timestamptz e `aprovado_por` uuid. Nulo = aguardando liberação.
- A foto passa a ser gravada de fato, no bucket `rosto`, em `perfis/{id}`.

### `treinos` — o comprovante

| campo | nota |
|---|---|
| `id` | uuid |
| `user_id` | dono |
| `foto_path` | bucket novo, `treinos` |
| `legenda` | opcional, curta |
| `data_treino` | date |
| `status` | `pendente`, `validado`, `recusado` |
| `validado_por`, `validado_em` | qual sensei, quando |

**Só linha com `status = 'validado'` conta em contagem, ranking ou mural.**
É a regra que sustenta a confiança no número.

### `curtidas` e `comentarios`

Presas a um treino. Uma curtida por aluno por treino (índice único).
Comentário tem texto curto, autor e data. Ambos só existem sobre treino
validado.

### `desafios`

Nome, início, fim, criado por um admin. O ranking do desafio é a contagem de
treinos validados de cada aluno dentro do período. Semana e mês são o mesmo
cálculo com outro intervalo — não precisam de tabela.

### `castigos`

| campo | nota |
|---|---|
| `id` | uuid |
| `user_id` | quem pagou o castigo |
| `descricao` | "10 flexões" |
| `aplicado_por`, `aplicado_em` | qual sensei, quando |
| `pago_em`, `pago_marcado_por` | nulo enquanto não pagou |

Sem foto e sem fila, por decisão do dono. Fica na palavra do sensei, que é
como já funciona no tatame.

## 7. Regras de acesso

É a parte que não pode sair errada, porque é o que impede um aluno de mexer
no que é do outro.

- **Aluno não aprovado não lê nada** além do próprio perfil. Mural, roster,
  ranking e treinos alheios exigem `aprovado_em` preenchido. Essa checagem
  mora no banco, numa função `esta_aprovado()`, e não só na tela — senão
  basta chamar a API direto.
- **`perfis`** — aluno aprovado lê nome, foto, faixa e descrição dos colegas.
  Telefone e nascimento **nunca** saem, nem para colegas: o app consome a
  view `perfis_publicos`, nunca a tabela.
- **`presencas`** — leitura pública (a grade da landing depende disso).
  Escrita e alteração só do dono.
- **`treinos`** — o aluno lê e escreve os próprios. O sensei lê e valida os de
  todos. Um aluno **não vê o treino pendente de outro** — só os validados.
- **`curtidas` / `comentarios`** — aluno aprovado lê tudo e escreve o próprio;
  apaga só o próprio. O sensei apaga qualquer um.
- **`castigos`** — o aluno lê os próprios. Só admin cria e só admin quita.
- **`desafios`** — aluno aprovado lê; só admin cria.

O papel de sensei fica na tabela `admins`, que já existe, nunca num campo que
o próprio usuário edite. Só admin promove admin.

## 8. Os fluxos

### Entrar

E-mail e senha, na mesma tela (criar conta e entrar). Sem senha esquecida no
dia 1 — o link de recuperação do Supabase resolve, e o volume é baixo.

### Primeiro acesso

Monta o perfil: nome, foto, faixa, descrição, nascimento. Menor de 16 é
barrado com mensagem explicando o motivo e apontando o WhatsApp da academia.
Depois de salvar, cai numa tela de **aguardando liberação** e para por aí.

### Liberar (sensei)

Lista de quem se cadastrou e ainda não foi liberado: foto, nome, faixa. Um
botão libera. Um botão recusa.

### Avisar que vai

Na grade, o aluno toca num horário e confirma. Pode desmarcar até o início da
aula. A lista de quem vai mostra foto e faixa, e **some da grade quando o
horário começa** — a partir daí é histórico, não convocação.

### Comprovar o treino

Depois de treinar, escolhe a data e manda a foto com legenda opcional. Entra
como **pendente**: não conta em nada, não aparece para ninguém.

### Validar (sensei)

Uma tela desenhada para ser usada de pé, no tatame, com uma mão: fila de
fotos pendentes, foto grande, nome do aluno, e dois botões grandes — validar
ou recusar. **Se validar der trabalho, o sensei para de validar e o produto
inteiro morre.** É a peça mais crítica do sistema e merece o maior cuidado
de design.

### Mural

Feed único da academia com os treinos validados, do mais novo pro mais
velho: foto, autor, faixa, legenda, curtir e comentar.

### Ranking

Treinos validados por aluno, em três recortes: semana, mês e desafio com
prazo. Mostra posição, foto, nome e o número.

### Castigo

Na tela do sensei, escolhe o aluno e escreve o castigo. Aparece como
pendência no perfil do aluno. O sensei marca como pago quando for pago.

## 9. Ordem de construção

Cada etapa entrega algo que funciona sozinho e pode ir ao ar.

1. **Conta, porteiro e perfil** — login com senha, perfil com foto e
   descrição, barreira dos 16, aprovação do sensei, botão "Sou aluno" na
   landing. Sem isso nada em cima existe.
2. **Grade e lista de quem vai** — marcar, desmarcar, lista com foto e faixa
   até a hora da aula.
3. **Treino, validação e mural** — envio da foto, fila do sensei, feed com
   curtida e comentário. Aqui o produto passa a ter graça.
4. **Ranking e desafios** — semana, mês, desafio com prazo.
5. **Castigos** — aplicar e quitar.

## 10. Riscos e limites conhecidos

- **A idade é declarada.** Um menor pode informar data falsa. Mitigação: a
  academia conhece seus alunos, e agora o sensei aprova cada entrada — o
  porteiro cobre boa parte disso.
- **A validação depende de uma pessoa.** Se o sensei sumir uma semana, a fila
  entope, o mural congela e o ranking para. Vale um aviso quando a fila passar
  de um certo tamanho.
- **Foto de treino tem custo de storage.** Cresce todo mês e nunca diminui
  sozinha. Decidir a retenção (ex.: apagar validada com mais de 6 meses)
  **antes** de virar conta, não depois.
- **Ranking pode desmotivar quem começa.** Quem treina 2x por semana fica
  sempre atrás de quem treina 6x. O desafio com prazo alivia isso, porque
  zera o placar de tempos em tempos.
- **Comentário é texto livre entre alunos.** O mural é fechado e todo mundo
  se conhece do tatame, então o risco é baixo — mas o sensei precisa poder
  apagar comentário, e pode.

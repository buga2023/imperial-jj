/**
 * A grade da academia mora aqui, em código, e não numa tabela.
 *
 * Ela muda talvez uma vez por ano. Uma tabela cobraria uma consulta ao
 * banco em toda visita à tela da grade para devolver sempre a mesma
 * resposta. Quando a grade mudar, muda-se este arquivo e sobe.
 *
 * A fonte da verdade visual é a seção #horarios do index.html — os dois
 * precisam contar a mesma história.
 */

export type Turma = 'Gi' | 'No-Gi' | 'Juvenil';

export type Sessao = {
  horario: string;
  turma: Turma;
  /** O que aparece embaixo do horário na tela. */
  rotulo: string;
};

function sessao(horario: string, turma: Turma): Sessao {
  const rotulo =
    turma === 'Gi' ? 'Com kimono' : turma === 'No-Gi' ? 'Sem kimono' : 'Kids e teens';
  return { horario, turma, rotulo };
}

// Índice = dia da semana (0 domingo … 6 sábado).
const SEMANA: Sessao[][] = [
  [], // domingo
  [sessao('08h', 'Gi'), sessao('12h', 'No-Gi'), sessao('19:30h', 'Gi')], // segunda
  [sessao('12h', 'Gi'), sessao('17h', 'Juvenil'), sessao('19:30h', 'Gi')], // terça
  [sessao('08h', 'Gi'), sessao('12h', 'No-Gi'), sessao('19:30h', 'Gi')], // quarta
  [sessao('12h', 'Gi'), sessao('17h', 'Juvenil'), sessao('19:30h', 'No-Gi')], // quinta
  [sessao('08h', 'Gi'), sessao('12h', 'No-Gi'), sessao('19:30h', 'Gi')], // sexta
  [], // sábado — só sob agendamento, fora do app
];

/**
 * Dia da semana de uma data `YYYY-MM-DD`, lida como data local.
 *
 * `new Date('2026-09-07')` seria meia-noite UTC, que num fuso negativo
 * ainda é o dia anterior. Montar com os três números evita isso.
 */
function diaDaSemana(data: string): number {
  const [ano, mes, dia] = data.split('-').map(Number);
  return new Date(ano, mes - 1, dia).getDay();
}

export function sessoesDoDia(data: string): Sessao[] {
  return SEMANA[diaDaSemana(data)] ?? [];
}

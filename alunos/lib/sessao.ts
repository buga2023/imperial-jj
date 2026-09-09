/**
 * Quando uma sessão deixa de aceitar gente.
 *
 * A academia é em Salvador. Se a conta usar o fuso de quem executa o
 * código, a Vercel (que roda em UTC) apagaria a lista de quem vai ao
 * treino três horas antes da hora certa — e ninguém entenderia por quê.
 * Por isso o fuso é fixo e explícito em todo lugar deste arquivo.
 */

const FUSO = 'America/Bahia';

/** `'19:30h'` → 1170. Aceita `'08h'` e `'19:30h'`, que é o que a grade usa. */
export function minutosDoHorario(horario: string): number {
  const limpo = horario.replace('h', '');
  const [hora, minuto = '0'] = limpo.split(':');
  return Number(hora) * 60 + Number(minuto);
}

/** Data e hora do relógio de Salvador, seja qual for o fuso de quem chama. */
function agoraNaBahia(agora: Date): { data: string; minutos: number } {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(agora);

  const p = (tipo: string) => partes.find((x) => x.type === tipo)!.value;
  // Alguns runtimes devolvem '24' para a meia-noite neste formato.
  const hora = Number(p('hour')) % 24;

  return {
    data: `${p('year')}-${p('month')}-${p('day')}`,
    minutos: hora * 60 + Number(p('minute')),
  };
}

/** Hoje em Salvador, no formato `YYYY-MM-DD`. */
export function hojeNaBahia(agora: Date = new Date()): string {
  return agoraNaBahia(agora).data;
}

/** A sessão já começou? Se sim, some da grade e vira histórico. */
export function jaComecou(data: string, horario: string, agora: Date): boolean {
  const hoje = agoraNaBahia(agora);
  if (data < hoje.data) return true;
  if (data > hoje.data) return false;
  return hoje.minutos >= minutosDoHorario(horario);
}

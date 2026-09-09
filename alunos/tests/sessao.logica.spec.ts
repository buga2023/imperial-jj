import { test, expect } from '@playwright/test';
import { minutosDoHorario, jaComecou } from '../lib/sessao';

test('converte o horário em minutos desde a meia-noite', () => {
  expect(minutosDoHorario('08h')).toBe(480);
  expect(minutosDoHorario('12h')).toBe(720);
  expect(minutosDoHorario('17h')).toBe(1020);
  expect(minutosDoHorario('19:30h')).toBe(1170);
});

test('antes da hora, não começou', () => {
  const agora = new Date('2026-09-07T18:00:00-03:00');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(false);
});

test('no minuto exato, já começou', () => {
  const agora = new Date('2026-09-07T19:30:00-03:00');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
});

test('depois da hora, já começou', () => {
  const agora = new Date('2026-09-07T20:00:00-03:00');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
});

test('sessão de ontem sempre já começou', () => {
  const agora = new Date('2026-09-08T07:00:00-03:00');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
});

test('sessão de amanhã nunca começou', () => {
  const agora = new Date('2026-09-07T23:59:00-03:00');
  expect(jaComecou('2026-09-08', '08h', agora)).toBe(false);
});

test('a conta usa o fuso da Bahia, não o de quem roda o código', () => {
  // 2026-09-08T01:00:00Z é ainda 2026-09-07, 22h em Salvador. A sessão
  // das 19:30h de dia 7 já começou; a de dia 8 não. Num servidor rodando
  // em UTC, a leitura ingênua diria que dia 8 começou — e a lista de
  // quem vai ao treino da manhã sumiria na véspera.
  const agora = new Date('2026-09-08T01:00:00Z');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
  expect(jaComecou('2026-09-08', '08h', agora)).toBe(false);
});

test('meia-noite na Bahia não confunde o dia', () => {
  // 2026-09-08T03:00:00Z é exatamente meia-noite em Salvador, já dia 8.
  const agora = new Date('2026-09-08T03:00:00Z');
  expect(jaComecou('2026-09-07', '19:30h', agora)).toBe(true);
  expect(jaComecou('2026-09-08', '08h', agora)).toBe(false);
});

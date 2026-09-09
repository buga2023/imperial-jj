import { test, expect } from '@playwright/test';
import { sessoesDoDia } from '../lib/grade';

// 2026-09-07 é uma segunda-feira. 08 terça, 09 quarta, 10 quinta,
// 11 sexta, 12 sábado, 13 domingo.

test('segunda tem 08h, 12h e 19:30h', () => {
  expect(sessoesDoDia('2026-09-07').map((s) => s.horario)).toEqual(['08h', '12h', '19:30h']);
});

test('terça troca o 08h pelo juvenil das 17h', () => {
  expect(sessoesDoDia('2026-09-08').map((s) => s.horario)).toEqual(['12h', '17h', '19:30h']);
});

test('quinta tem No-Gi na sessão da noite', () => {
  const noite = sessoesDoDia('2026-09-10').find((s) => s.horario === '19:30h');
  expect(noite?.turma).toBe('No-Gi');
});

test('o 17h de terça é da turma Juvenil', () => {
  const tarde = sessoesDoDia('2026-09-08').find((s) => s.horario === '17h');
  expect(tarde?.turma).toBe('Juvenil');
});

test('sábado e domingo não têm aula', () => {
  expect(sessoesDoDia('2026-09-12')).toEqual([]);
  expect(sessoesDoDia('2026-09-13')).toEqual([]);
});

test('a data é lida como data local, não como UTC', () => {
  // Se `new Date('2026-09-07')` for usado direto, o JS interpreta como
  // meia-noite UTC e num fuso negativo isso vira domingo 21h — a
  // segunda-feira viraria domingo e a grade voltaria vazia.
  expect(sessoesDoDia('2026-09-07').length).toBeGreaterThan(0);
});

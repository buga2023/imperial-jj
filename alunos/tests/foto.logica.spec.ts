import { test, expect } from '@playwright/test';
import { dimensoesReduzidas } from '../lib/foto';

// Só a conta é testada aqui. O desenho depende de `canvas` e
// `createImageBitmap`, que só existem no navegador — e é a conta, não o
// desenho, onde mora o erro de verdade: foto esticada, foto ampliada,
// divisão por zero.

test('foto deitada encolhe pela largura', () => {
  expect(dimensoesReduzidas(1200, 900, 512)).toEqual({ largura: 512, altura: 384 });
});

test('foto em pé encolhe pela altura', () => {
  expect(dimensoesReduzidas(900, 1200, 512)).toEqual({ largura: 384, altura: 512 });
});

test('foto quadrada continua quadrada', () => {
  expect(dimensoesReduzidas(1000, 1000, 512)).toEqual({ largura: 512, altura: 512 });
});

test('foto menor que o limite não é ampliada', () => {
  // Ampliar uma foto de 200px para 512px não cria detalhe nenhum: só
  // gasta bytes e deixa o retrato borrado na tela.
  expect(dimensoesReduzidas(200, 150, 512)).toEqual({ largura: 200, altura: 150 });
});

test('a proporção é preservada em número inteiro de pixels', () => {
  const r = dimensoesReduzidas(1333, 1000, 512);
  expect(Math.max(r.largura, r.altura)).toBe(512);
  expect(Number.isInteger(r.largura) && Number.isInteger(r.altura)).toBe(true);
});

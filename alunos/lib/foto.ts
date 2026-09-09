/**
 * Reduz a foto no navegador antes de subir.
 *
 * A foto que sai de um celular moderno tem 4 MB e 4000px de lado. Subir
 * isso para mostrar um retrato de 64px na lista de presença gasta o
 * pacote de dados do aluno e o storage da academia sem devolver um
 * pixel de qualidade visível.
 */

const LADO_PADRAO = 512;
const QUALIDADE = 0.82;

/**
 * Quanto a imagem deve encolher para caber num quadrado de `lado`.
 *
 * O `Math.min(..., 1)` é o que impede ampliar foto pequena: sem ele, um
 * retrato de 200px viraria 512px borrado e mais pesado que o original.
 */
export function dimensoesReduzidas(largura: number, altura: number, lado: number) {
  const escala = Math.min(lado / largura, lado / altura, 1);
  return {
    largura: Math.round(largura * escala),
    altura: Math.round(altura * escala),
  };
}

export async function reduzir(arquivo: File, lado = LADO_PADRAO): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const { largura, altura } = dimensoesReduzidas(bitmap.width, bitmap.height, lado);

  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  tela.getContext('2d')!.drawImage(bitmap, 0, 0, largura, altura);
  bitmap.close();

  return new Promise((ok, falha) => {
    tela.toBlob(
      (b) => (b ? ok(b) : falha(new Error('não consegui converter a imagem'))),
      'image/jpeg',
      QUALIDADE
    );
  });
}

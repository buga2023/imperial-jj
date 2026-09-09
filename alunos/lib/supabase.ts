import { createBrowserClient } from '@supabase/ssr';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** Cliente do navegador. Usado nos componentes 'use client'. */
export function clienteNavegador() {
  return createBrowserClient(URL, ANON);
}

export type Faixa = 'branca' | 'azul' | 'roxa' | 'marrom' | 'preta';

export type Perfil = {
  id: string;
  nome: string;
  foto_path: string | null;
  faixa: Faixa | null;
  descricao: string | null;
  telefone: string | null;
  nascimento: string;
  aprovado_em: string | null;
};

/** URL pública de um arquivo do bucket `rosto`. Nulo vira nulo. */
export function urlDaFoto(path: string | null): string | null {
  if (!path) return null;
  return `${URL}/storage/v1/object/public/rosto/${path}`;
}

import { createBrowserClient } from '@supabase/ssr';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** Cliente do navegador. Usado nos componentes 'use client'. */
export function clienteNavegador() {
  return createBrowserClient(URL, ANON);
}

export type Perfil = {
  id: string;
  nome: string;
  foto_path: string | null;
  faixa: 'branca' | 'azul' | 'roxa' | 'marrom' | 'preta' | null;
  telefone: string | null;
  nascimento: string;
};

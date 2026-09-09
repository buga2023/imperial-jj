import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Cliente do servidor. Fica num arquivo separado de propósito: `next/headers`
 * só existe no servidor, e importá-lo junto do cliente do navegador quebra
 * o build inteiro.
 *
 * Escrever cookie falha dentro de um Server Component — o Next não permite.
 * Quem renova a sessão é o middleware, então o catch vazio é correto aqui.
 */
export async function clienteServidor() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (lista: { name: string; value: string; options?: Record<string, unknown> }[]) => {
          try {
            lista.forEach(({ name, value, options }) => jar.set(name, value, options));
          } catch {
            /* renovação fica a cargo do middleware */
          }
        },
      },
    }
  );
}

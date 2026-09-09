import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Ponto de chegada do link mágico. Troca o código da URL por uma sessão
 * em cookie e manda a pessoa pro perfil.
 *
 * Precisa ser Route Handler (e não página) porque só aqui dá para gravar
 * cookie de resposta antes do redirect.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const destino = new URL('/alunos/perfil', url.origin);

  if (!code) {
    // Link sem código: expirado, já usado, ou aberto direto.
    const erro = new URL('/alunos/entrar', url.origin);
    erro.searchParams.set('erro', 'link');
    return NextResponse.redirect(erro);
  }

  const res = NextResponse.redirect(destino);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (lista: { name: string; value: string; options?: Record<string, unknown> }[]) =>
          lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options)),
      },
    }
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const falha = new URL('/alunos/entrar', url.origin);
    falha.searchParams.set('erro', 'sessao');
    return NextResponse.redirect(falha);
  }

  return res;
}

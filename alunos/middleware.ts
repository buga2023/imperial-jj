import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Renova a sessão a cada request e barra quem não está logado.
 *
 * A proteção mora aqui e não em cada página porque esquecer de proteger
 * uma página nova é fácil demais. Aqui a regra é: tudo é privado, exceto
 * o que estiver na lista de rotas abertas.
 */
// /icon entra aqui e nao no matcher: com basePath, o padrao do matcher e
// avaliado contra /alunos/icon, entao a exclusao por prefixo nunca casa.
const ABERTAS = ['/entrar', '/auth/callback', '/icon'];

// Rotas que um aluno ainda não liberado pode abrir. Ele precisa poder
// montar o perfil (senão o sensei não tem o que aprovar) e precisa de
// uma tela que explique a espera.
const SEM_APROVACAO = ['/perfil', '/aguardando'];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (lista: { name: string; value: string; options?: Record<string, unknown> }[]) => {
          lista.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );

  // getUser() valida o token no servidor. getSession() só lê o cookie e
  // acredita nele — daria pra forjar. A diferença importa.
  const { data } = await supabase.auth.getUser();
  const rota = req.nextUrl.pathname;
  const aberta = ABERTAS.some((r) => rota.startsWith(r));

  if (!data.user && !aberta) {
    const url = req.nextUrl.clone();
    url.pathname = '/entrar';
    return NextResponse.redirect(url);
  }

  if (data.user && rota === '/entrar') {
    const url = req.nextUrl.clone();
    url.pathname = '/perfil';
    return NextResponse.redirect(url);
  }

  // O porteiro. A regra de verdade está nas políticas do banco; isto
  // aqui existe para o aluno ver uma tela que explica, em vez de uma
  // grade vazia sem motivo aparente.
  //
  // Custa uma consulta por request nas rotas protegidas. Aceitável no
  // tamanho desta academia; se um dia pesar, o lugar de resolver é um
  // cookie assinado com o estado de aprovação, não tirar a checagem.
  if (data.user && !aberta && !SEM_APROVACAO.some((r) => rota.startsWith(r))) {
    const { data: aprovado } = await supabase.rpc('esta_aprovado');
    if (!aprovado) {
      const url = req.nextUrl.clone();
      url.pathname = '/aguardando';
      return NextResponse.redirect(url);
    }
  }

  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|icon|apple-icon|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)'],
};

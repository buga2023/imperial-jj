import type { Metadata } from 'next';
import Link from 'next/link';
import { clienteServidor } from '@/lib/supabase-servidor';
import './globals.css';

export const metadata: Metadata = {
  title: 'Imperial · Área do Aluno',
  description: 'Presença, treinos e ranking da Imperial Jiu Jitsu.',
  robots: { index: false, follow: false }, // área privada não vai pro Google
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await clienteServidor();
  const { data: auth } = await supabase.auth.getUser();

  // O menu só existe pra quem passou do porteiro. Quem está esperando
  // liberação não deve ver links que só vão dar em redirecionamento.
  const aprovado = auth.user ? Boolean((await supabase.rpc('esta_aprovado')).data) : false;
  const ehAdmin = auth.user ? Boolean((await supabase.rpc('eh_admin')).data) : false;

  return (
    <html lang="pt-BR">
      <body>
        <div className="envelope">
          <div className="marca">Imperial Jiu Jitsu · Área do Aluno</div>

          {aprovado && (
            <nav className="menu">
              <Link href="/grade">Quem vai</Link>
              <Link href="/perfil">Meu perfil</Link>
              {ehAdmin && <Link href="/sensei">Liberar</Link>}
            </nav>
          )}

          {children}
        </div>
      </body>
    </html>
  );
}

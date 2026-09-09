import Link from 'next/link';
import { clienteServidor } from '@/lib/supabase-servidor';

export default async function Aguardando() {
  const supabase = await clienteServidor();
  const { data: auth } = await supabase.auth.getUser();

  const { data: perfil } = await supabase
    .from('perfis')
    .select('nome')
    .eq('id', auth.user!.id)
    .maybeSingle();

  const primeiroNome = perfil?.nome?.split(' ')[0];

  return (
    <>
      <h1>
        Falta o professor <span className="destaque">te liberar.</span>
      </h1>

      <p className="apoio">
        {primeiroNome ? `Seu perfil está montado, ${primeiroNome}. ` : ''}
        A área é só de aluno da Imperial, então cada acesso passa pela mão do
        professor. Assim que ele liberar, a grade abre pra você.
      </p>

      {!perfil && (
        <div className="aviso">
          Você ainda não montou seu perfil. Sem ele o professor não tem o que
          liberar.
        </div>
      )}

      <Link className="botao-fantasma" href="/perfil">
        {perfil ? 'Rever meu perfil' : 'Montar meu perfil'}
      </Link>

      <p className="rodape-nota">
        Se estiver demorando, cutuca no WhatsApp:{' '}
        <a href="https://wa.me/5571992403473">(71) 99240-3473</a>.
      </p>
    </>
  );
}

import { clienteServidor } from '@/lib/supabase-servidor';
import FormularioPerfil from './formulario';

export default async function Perfil() {
  const supabase = await clienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user!; // o middleware já garantiu que existe

  const { data: perfil } = await supabase
    .from('perfis')
    .select('id, nome, foto_path, faixa, descricao, telefone, nascimento, aprovado_em')
    .eq('id', user.id)
    .maybeSingle();

  const { data: ehAdmin } = await supabase.rpc('eh_admin');

  return (
    <FormularioPerfil
      email={user.email ?? ''}
      perfil={perfil ?? null}
      admin={Boolean(ehAdmin)}
    />
  );
}

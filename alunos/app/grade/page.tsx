import { clienteServidor } from '@/lib/supabase-servidor';
import { sessoesDoDia } from '@/lib/grade';
import { hojeNaBahia } from '@/lib/sessao';
import Sessoes from './sessoes';

export default async function Grade() {
  const hoje = hojeNaBahia();
  const supabase = await clienteServidor();
  const { data: auth } = await supabase.auth.getUser();

  const { data: roster } = await supabase
    .from('roster')
    .select('id, horario, turma, nome, foto_path, faixa, user_id')
    .eq('data_treino', hoje);

  return (
    <Sessoes
      data={hoje}
      sessoes={sessoesDoDia(hoje)}
      roster={roster ?? []}
      eu={auth.user!.id}
    />
  );
}

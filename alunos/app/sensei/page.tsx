import { notFound } from 'next/navigation';
import { clienteServidor } from '@/lib/supabase-servidor';
import Fila from './fila';

export default async function Sensei() {
  const supabase = await clienteServidor();
  const { data: ehAdmin } = await supabase.rpc('eh_admin');

  // 404 e não 403: quem não é sensei não precisa saber que esta tela existe.
  if (!ehAdmin) notFound();

  const { data: pendentes } = await supabase
    .from('pendentes')
    .select('id, nome, foto_path, faixa, descricao')
    .order('criado_em');

  return <Fila iniciais={pendentes ?? []} />;
}

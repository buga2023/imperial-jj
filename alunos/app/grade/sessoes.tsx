'use client';

import { useEffect, useState } from 'react';
import { clienteNavegador, urlDaFoto } from '@/lib/supabase';
import type { Sessao } from '@/lib/grade';
import { jaComecou } from '@/lib/sessao';

type Presenca = {
  id: string;
  horario: string;
  turma: string;
  nome: string;
  foto_path: string | null;
  faixa: string | null;
  user_id: string | null;
};

export default function Sessoes({
  data,
  sessoes,
  roster,
  eu,
}: {
  data: string;
  sessoes: Sessao[];
  roster: Presenca[];
  eu: string;
}) {
  const [lista, setLista] = useState(roster);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // O relógio precisa andar sozinho: quem deixa a tela aberta às 19:29
  // tem que ver a sessão fechar sem recarregar nada.
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => {
    setAgora(new Date());
    const t = setInterval(() => setAgora(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  async function alternar(sessao: Sessao, minha: Presenca | undefined) {
    setErro(null);
    setOcupado(sessao.horario);
    const supabase = clienteNavegador();

    if (minha) {
      const { error } = await supabase.from('presencas').delete().eq('id', minha.id);
      setOcupado(null);
      if (error) return setErro('Não consegui desmarcar. Tenta de novo.');
      setLista((l) => l.filter((p) => p.id !== minha.id));
      return;
    }

    // `nome` é NOT NULL na tabela desde a época do visitante. O roster
    // prefere o nome do perfil, então o que vai aqui só preenche a coluna.
    const { data: perfil } = await supabase
      .from('perfis')
      .select('nome, foto_path, faixa')
      .eq('id', eu)
      .single();

    const { data: nova, error } = await supabase
      .from('presencas')
      .insert({
        user_id: eu,
        nome: perfil?.nome ?? 'Aluno',
        turma: sessao.turma,
        horario: sessao.horario,
        data_treino: data,
        status: 'vou',
      })
      .select('id')
      .single();

    setOcupado(null);
    if (error || !nova) return setErro('Não consegui confirmar. Tenta de novo.');

    setLista((l) => [
      ...l,
      {
        id: nova.id,
        horario: sessao.horario,
        turma: sessao.turma,
        nome: perfil?.nome ?? 'Você',
        foto_path: perfil?.foto_path ?? null,
        faixa: perfil?.faixa ?? null,
        user_id: eu,
      },
    ]);
  }

  // Antes do primeiro tique do relógio, o servidor e o cliente precisam
  // desenhar a mesma coisa — senão o React reclama de hidratação. Só
  // depois de montar é que as sessões começam a sumir.
  const abertas = agora ? sessoes.filter((s) => !jaComecou(data, s.horario, agora)) : sessoes;

  return (
    <>
      <h1>
        Quem vai <span className="destaque">hoje.</span>
      </h1>

      {sessoes.length === 0 && (
        <p className="apoio">
          Hoje não tem aula. A academia treina de segunda a sexta; sábado é sob
          agendamento, pelo WhatsApp.
        </p>
      )}

      {sessoes.length > 0 && abertas.length === 0 && (
        <p className="apoio">
          As aulas de hoje já começaram. Amanhã a grade abre de novo.
        </p>
      )}

      {erro && <div className="aviso">{erro}</div>}

      {abertas.map((sessao) => {
        const gente = lista.filter(
          (p) => p.horario === sessao.horario && p.turma === sessao.turma
        );
        const minha = gente.find((p) => p.user_id === eu);

        return (
          <section className="sessao" key={sessao.horario}>
            <header>
              <div>
                <b>{sessao.horario}</b>
                <span className="faixa">
                  {sessao.turma} · {sessao.rotulo}
                </span>
              </div>
              <span className="quantos">
                {gente.length === 0
                  ? 'ninguém ainda'
                  : gente.length === 1
                    ? '1 confirmado'
                    : `${gente.length} confirmados`}
              </span>
            </header>

            {gente.length > 0 && (
              <ul className="quem-vai">
                {gente.map((p) => (
                  <li key={p.id} title={p.nome}>
                    <div className="foto-previa">
                      {p.foto_path ? (
                        <img src={urlDaFoto(p.foto_path)!} alt="" />
                      ) : (
                        <span>{p.nome.slice(0, 1).toUpperCase()}</span>
                      )}
                    </div>
                    <small>{p.nome.split(' ')[0]}</small>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              className={minha ? 'botao-fantasma' : undefined}
              onClick={() => alternar(sessao, minha)}
              disabled={ocupado === sessao.horario}
            >
              {ocupado === sessao.horario ? '...' : minha ? 'Não vou mais' : 'Eu vou'}
            </button>
          </section>
        );
      })}
    </>
  );
}

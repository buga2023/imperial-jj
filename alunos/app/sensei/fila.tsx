'use client';

import { useState } from 'react';
import { clienteNavegador, urlDaFoto } from '@/lib/supabase';

type Pendente = {
  id: string;
  nome: string;
  foto_path: string | null;
  faixa: string | null;
  descricao: string | null;
};

export default function Fila({ iniciais }: { iniciais: Pendente[] }) {
  const [fila, setFila] = useState(iniciais);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function liberar(aluno: Pendente) {
    setErro(null);
    setOcupado(aluno.id);

    const supabase = clienteNavegador();
    const { data: auth } = await supabase.auth.getUser();

    const { error } = await supabase
      .from('perfis')
      .update({ aprovado_em: new Date().toISOString(), aprovado_por: auth.user!.id })
      .eq('id', aluno.id);

    setOcupado(null);

    if (error) {
      setErro(`Não consegui liberar ${aluno.nome}. Tenta de novo.`);
      return;
    }
    setFila((f) => f.filter((x) => x.id !== aluno.id));
  }

  if (fila.length === 0) {
    return (
      <>
        <h1>
          Ninguém na <span className="destaque">fila.</span>
        </h1>
        <p className="apoio">
          Todo mundo que se cadastrou já foi liberado. Quando entrar gente
          nova, aparece aqui.
        </p>
      </>
    );
  }

  return (
    <>
      <h1>
        Liberar <span className="destaque">alunos.</span>
      </h1>
      <p className="apoio">
        {fila.length === 1 ? 'Uma pessoa esperando' : `${fila.length} pessoas esperando`}.
        Libera só quem você reconhece do tatame.
      </p>

      {erro && <div className="aviso">{erro}</div>}

      <ul className="fila">
        {fila.map((aluno) => (
          <li key={aluno.id}>
            <div className="foto-previa">
              {aluno.foto_path ? (
                <img src={urlDaFoto(aluno.foto_path)!} alt="" />
              ) : (
                <span>sem foto</span>
              )}
            </div>

            <div className="fila-quem">
              <b>{aluno.nome}</b>
              <span className="faixa">{aluno.faixa ?? 'sem faixa'}</span>
              {aluno.descricao && <p>{aluno.descricao}</p>}
            </div>

            <button type="button" onClick={() => liberar(aluno)} disabled={ocupado === aluno.id}>
              {ocupado === aluno.id ? '...' : 'Liberar'}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

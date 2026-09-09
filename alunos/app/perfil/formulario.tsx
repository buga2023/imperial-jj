'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { clienteNavegador, type Perfil } from '@/lib/supabase';
import CampoFoto from './foto';

const FAIXAS = ['branca', 'azul', 'roxa', 'marrom', 'preta'] as const;

/** Idade em anos completos. A conta é local: nada de fuso do servidor. */
function idadeEm(nascimento: string): number {
  const n = new Date(nascimento + 'T00:00:00');
  const hoje = new Date();
  let anos = hoje.getFullYear() - n.getFullYear();
  const m = hoje.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < n.getDate())) anos--;
  return anos;
}

export default function FormularioPerfil({
  email,
  perfil,
  admin,
}: {
  email: string;
  perfil: Perfil | null;
  admin: boolean;
}) {
  const primeiroAcesso = perfil === null;
  const router = useRouter();

  const [nome, setNome] = useState(perfil?.nome ?? '');
  const [faixa, setFaixa] = useState<string>(perfil?.faixa ?? 'branca');
  const [descricao, setDescricao] = useState(perfil?.descricao ?? '');
  const [fotoPath, setFotoPath] = useState<string | null>(perfil?.foto_path ?? null);
  const [telefone, setTelefone] = useState(perfil?.telefone ?? '');
  const [nascimento, setNascimento] = useState(perfil?.nascimento ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const esperandoLiberacao = perfil?.aprovado_em == null;

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(null);
    setOk(false);

    // A mesma regra existe como CHECK no banco. Aqui ela existe só para
    // dar uma mensagem decente antes de gastar uma ida ao servidor.
    if (idadeEm(nascimento) < 16) {
      setErro(
        'A área do aluno é para maiores de 16 anos. Se você treina na turma Juvenil, ' +
          'sua presença é registrada pelo professor.'
      );
      return;
    }

    setSalvando(true);
    const supabase = clienteNavegador();
    const { data: auth } = await supabase.auth.getUser();

    const { error } = await supabase.from('perfis').upsert({
      id: auth.user!.id,
      nome: nome.trim(),
      faixa,
      descricao: descricao.trim() || null,
      foto_path: fotoPath,
      telefone: telefone.trim() || null,
      nascimento,
    });

    setSalvando(false);

    if (error) {
      setErro(
        error.message.includes('maior_de_16')
          ? 'A área do aluno é para maiores de 16 anos.'
          : 'Não consegui salvar. Tenta de novo.'
      );
      return;
    }
    setOk(true);
    router.refresh();
  }

  async function sair() {
    await clienteNavegador().auth.signOut();
    router.push('/entrar');
    router.refresh();
  }

  return (
    <>
      <h1>
        {primeiroAcesso ? (
          <>
            Monta seu <span className="destaque">perfil.</span>
          </>
        ) : (
          <>
            Seu <span className="destaque">perfil.</span>
          </>
        )}
      </h1>

      <p className="apoio">
        {primeiroAcesso
          ? 'Primeira vez por aqui. Preenche isso uma vez e não precisa mais digitar seu nome a cada treino.'
          : `Entrou como ${email}.`}
        {admin && ' Você tem permissão de liberar alunos.'}
      </p>

      {erro && <div className="aviso">{erro}</div>}
      {ok && <div className="aviso ok">Perfil salvo.</div>}
      {ok && esperandoLiberacao && (
        <p className="apoio">Agora é esperar o professor liberar seu acesso.</p>
      )}

      <form onSubmit={salvar}>
        <CampoFoto valorInicial={fotoPath} onMudou={setFotoPath} />

        <label htmlFor="nome">Nome completo</label>
        <input
          id="nome"
          required
          minLength={2}
          maxLength={80}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />

        <label htmlFor="faixa">Faixa</label>
        <select id="faixa" value={faixa} onChange={(e) => setFaixa(e.target.value)}>
          {FAIXAS.map((f) => (
            <option key={f} value={f}>
              {f[0].toUpperCase() + f.slice(1)}
            </option>
          ))}
        </select>

        <label htmlFor="descricao">Sua descrição</label>
        <textarea
          id="descricao"
          rows={3}
          maxLength={200}
          placeholder="Treino desde 2022. Gosto de guarda fechada e passo mal a meia-guarda."
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <p className="contador">{descricao.length}/200</p>

        <label htmlFor="nascimento">Data de nascimento</label>
        <input
          id="nascimento"
          type="date"
          required
          value={nascimento}
          onChange={(e) => setNascimento(e.target.value)}
        />

        <label htmlFor="telefone">WhatsApp (opcional)</label>
        <input
          id="telefone"
          type="tel"
          inputMode="tel"
          placeholder="(71) 9 9999-9999"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
        />

        <button type="submit" disabled={salvando}>
          {salvando ? 'Salvando...' : primeiroAcesso ? 'Criar meu perfil' : 'Salvar'}
        </button>
      </form>

      <p className="rodape-nota">
        Seu telefone e sua data de nascimento não aparecem para os outros
        alunos.{' '}
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            sair();
          }}
        >
          Sair da conta
        </a>
      </p>
    </>
  );
}

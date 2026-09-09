'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { clienteNavegador } from '@/lib/supabase';

type Modo = 'entrar' | 'criar';

export default function Entrar() {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);

  const criando = modo === 'criar';

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(null);
    setRecado(null);

    if (criando && senha.length < 8) {
      setErro('A senha precisa de pelo menos 8 caracteres.');
      return;
    }

    setOcupado(true);
    const supabase = clienteNavegador();

    const { data, error } = criando
      ? await supabase.auth.signUp({ email: email.trim(), password: senha })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });

    setOcupado(false);

    if (error) {
      // As mensagens do Supabase vêm em inglês e algumas assustam sem
      // motivo. Traduzo as que aparecem de verdade e mando o resto pro
      // WhatsApp, que é onde tem gente pra ajudar.
      const m = error.message.toLowerCase();
      // "Email not confirmed" precisa vir antes de "invalid login": o
      // Supabase às vezes devolve as duas coisas com a mesma cara, e
      // dizer "senha errada" pra quem só não confirmou o e-mail manda a
      // pessoa trocar a senha sem necessidade.
      if (m.includes('not confirmed') || m.includes('email_not_confirmed'))
        setErro('Sua conta existe, mas o e-mail ainda não foi confirmado. Procura o e-mail da Imperial, inclusive no spam.');
      else if (m.includes('invalid login')) setErro('E-mail ou senha não conferem.');
      else if (m.includes('already registered')) setErro('Esse e-mail já tem conta. Tenta entrar.');
      else if (m.includes('rate') || m.includes('seconds')) setErro('Muitas tentativas seguidas. Espera um minuto.');
      else if (m.includes('password')) setErro('Essa senha é fraca demais. Usa pelo menos 8 caracteres.');
      else setErro('Não consegui agora. Tenta de novo ou chama no WhatsApp.');
      return;
    }

    // Com "confirmar e-mail" ligado no Supabase, o signUp devolve usuário
    // mas nenhuma sessão. Mandar pro /perfil nesse caso daria um pingue-
    // pongue de redirecionamento até cair de volta aqui, sem explicação.
    if (criando && !data.session) {
      setRecado('Conta criada. Confirma o e-mail que acabou de chegar e volta aqui pra entrar.');
      setModo('entrar');
      setSenha('');
      return;
    }

    router.push('/perfil');
    router.refresh();
  }

  async function esqueci() {
    if (!email.trim()) {
      setErro('Escreve seu e-mail primeiro, que eu mando o link.');
      return;
    }
    setErro(null);
    setOcupado(true);
    await clienteNavegador().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/alunos/auth/callback`,
    });
    setOcupado(false);
    // Sem confirmar se o e-mail existe: dizer "esse e-mail não tem conta"
    // entrega quem é aluno pra qualquer um que fique testando endereços.
    setRecado('Se existe conta com esse e-mail, o link de troca de senha já saiu.');
  }

  return (
    <>
      <h1>
        {criando ? (
          <>
            Cria sua <span className="destaque">conta.</span>
          </>
        ) : (
          <>
            Entra pra ver <span className="destaque">seus treinos.</span>
          </>
        )}
      </h1>

      <p className="apoio">
        {criando
          ? 'Depois de criar, o professor libera seu acesso. Leva o tempo dele ver.'
          : 'A área é só de aluno da Imperial.'}
      </p>

      {erro && <div className="aviso">{erro}</div>}
      {recado && <div className="aviso ok">{recado}</div>}

      <form onSubmit={enviar}>
        <label htmlFor="email">Seu e-mail</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="voce@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={ocupado}
        />

        <label htmlFor="senha">Sua senha</label>
        <input
          id="senha"
          type="password"
          required
          minLength={8}
          autoComplete={criando ? 'new-password' : 'current-password'}
          placeholder={criando ? 'Pelo menos 8 caracteres' : ''}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          disabled={ocupado}
        />

        <button type="submit" disabled={ocupado || !email.trim() || !senha}>
          {ocupado ? 'Um instante...' : criando ? 'Criar conta' : 'Entrar'}
        </button>
      </form>

      <div className="alternativas">
        <button
          type="button"
          className="linkzinho"
          onClick={() => {
            setModo(criando ? 'entrar' : 'criar');
            setErro(null);
            setRecado(null);
          }}
        >
          {criando ? 'Já tenho conta' : 'Criar minha conta'}
        </button>
        {!criando && (
          <button type="button" className="linkzinho" onClick={esqueci} disabled={ocupado}>
            Esqueci a senha
          </button>
        )}
      </div>

      <p className="rodape-nota">
        A área do aluno é para maiores de 16 anos. A turma Juvenil tem presença
        controlada pelo professor. <a href="/">Voltar para o site</a>
      </p>
    </>
  );
}

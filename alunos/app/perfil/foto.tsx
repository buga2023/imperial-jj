'use client';

import { useRef, useState } from 'react';
import { clienteNavegador, urlDaFoto } from '@/lib/supabase';
import { reduzir } from '@/lib/foto';

export default function CampoFoto({
  valorInicial,
  onMudou,
}: {
  valorInicial: string | null;
  onMudou: (path: string) => void;
}) {
  const [previa, setPrevia] = useState<string | null>(urlDaFoto(valorInicial));
  const [subindo, setSubindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function escolher(ev: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = ev.target.files?.[0];
    if (!arquivo) return;

    setErro(null);
    setSubindo(true);

    try {
      const menor = await reduzir(arquivo);
      const supabase = clienteNavegador();
      const { data: auth } = await supabase.auth.getUser();

      // O nome muda a cada envio de propósito: com nome fixo, o navegador
      // e a CDN continuariam mostrando a foto velha por horas.
      const path = `perfis/${auth.user!.id}/${Date.now()}.jpg`;

      const { error } = await supabase.storage
        .from('rosto')
        .upload(path, menor, { contentType: 'image/jpeg' });

      if (error) throw error;

      setPrevia(urlDaFoto(path));
      onMudou(path);
    } catch {
      setErro('Não consegui subir essa foto. Tenta outra.');
    } finally {
      setSubindo(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="campo-foto">
      <label htmlFor="foto">Sua foto</label>

      <div className="foto-linha">
        <div className="foto-previa">
          {previa ? <img src={previa} alt="Sua foto de perfil" /> : <span>sem foto</span>}
        </div>

        <button
          type="button"
          className="botao-fantasma"
          onClick={() => input.current?.click()}
          disabled={subindo}
        >
          {subindo ? 'Subindo...' : previa ? 'Trocar foto' : 'Escolher foto'}
        </button>
      </div>

      <input ref={input} id="foto" type="file" accept="image/*" hidden onChange={escolher} />

      {erro && <div className="aviso">{erro}</div>}
    </div>
  );
}

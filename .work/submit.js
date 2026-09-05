    function linkWhats(nome, whats, turma) {
      // As hashtags no fim viram etiqueta no WhatsApp Business: a equipe sabe
      // de onde a pessoa veio sem precisar perguntar.
      const l = (typeof lead === 'object' && lead) || {};
      const tags = ['#site'];
      if (l.origem) tags.push('#' + String(l.origem).replace(/[^a-z0-9-]/gi, ''));
      if (l.utm && l.utm.utm_source) tags.push('#' + String(l.utm.utm_source).replace(/[^a-z0-9-]/gi, ''));

      let msg = 'Olá! Quero agendar minha aula experimental no Imperial Jiu Jitsu.' + '\n' + '\n' +
        '*Nome:* ' + nome + '\n' +
        '*WhatsApp:* ' + whats + '\n' +
        '*Turma:* ' + turma;
      if (l.dia && l.hora) msg += '\n' + '*Horário:* ' + l.dia + ' às ' + l.hora;
      if (l.plano) msg += '\n' + '*Plano de interesse:* ' + l.plano;
      msg += '\n' + '\n' + tags.join(' ');
      return 'https://wa.me/' + WHATS_ACADEMIA + '?text=' + encodeURIComponent(msg);
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!valida()) return;

      const nome = document.getElementById('nome').value.trim();
      const whats = inputWhats.value.trim();
      const turma = document.getElementById('turma').value;
      if (typeof setLead === 'function') setLead({ turma: turma });
      const url = linkWhats(nome, whats, turma);

      btn.disabled = true;
      btn.innerHTML = 'Enviando...';
      setStatus('loading', 'Reservando sua vaga...');

      let salvo = false;
      try {
        const r = await fetch('/api/aula-experimental', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome: nome, whatsapp: whats, turma: turma }),
        });
        const data = await r.json().catch(() => ({}));
        if (r.ok && data.ok) salvo = true;
        else if (r.status === 400) {
          setStatus('error', data.error || 'Confira os dados e tente de novo.');
          btn.disabled = false; btn.innerHTML = btnHTML;
          return;
        }
      } catch (_) { /* rede fora: segue pro WhatsApp mesmo assim */ }

      const origem = (typeof lead === 'object' && lead && lead.origem) || 'aula';
      if (typeof track === 'function') {
        track('lead_submit', { turma: turma, origem: origem });
        track('whatsapp_open', { turma: turma });
      }

      // abre o WhatsApp; se o popup for bloqueado, a página de obrigado mostra
      // o mesmo link em destaque.
      const win = window.open(url, '_blank');
      const abriu = !!win;

      setStatus(
        'success',
        (salvo ? '<b>Vaga registrada!</b> ' : '<b>Pedido pronto!</b> ') +
          (abriu
            ? 'Abrimos o WhatsApp da academia para você confirmar.'
            : 'Toque abaixo para confirmar no WhatsApp:') +
          '<br/><a href="' + url + '" target="_blank" rel="noopener">Confirmar no WhatsApp →</a>' +
          '<br/><a class="guia-link" href="assets/guia-primeiro-treino.pdf" download>' +
          '↓ Baixar o guia: o que levar pro primeiro treino (PDF)</a>'
      );

      form.reset();
      btn.disabled = false;
      btn.innerHTML = btnHTML;

      // A página de obrigado existe pra medir conversão num pageview limpo,
      // sem depender de evento JS, e pra montar público de remarketing.
      const q = new URLSearchParams({ turma: turma, origem: origem, wa: abriu ? '1' : '0' });
      setTimeout(function () { location.href = 'obrigado.html?' + q.toString(); }, 900);
    });

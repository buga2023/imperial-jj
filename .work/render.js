
  /* ============================================================
     RENDER DAS SEÇÕES NOVAS (prova, FAQ, planos)
     ============================================================ */
  const WHATS_NUM = '5571992403473';

  (function renderProof() {
    const grid = document.getElementById('proofGrid');
    if (!grid) return;
    grid.innerHTML = PROOF_NUMBERS.map(function (n) {
      return '<div class="proof-item"><strong>' + escapeHtml(n.value) + '</strong>' +
             '<span>' + escapeHtml(n.label) + '</span></div>';
    }).join('');
    const hero = document.getElementById('heroProof');
    if (hero) hero.textContent = HERO_PROOF;
  })();

  (function renderFaq() {
    const list = document.getElementById('faqList');
    if (!list) return;
    // <details name> abre um por vez sem uma linha de JS.
    list.innerHTML = FAQ_ITEMS.map(function (f) {
      return '<details class="faq-item" name="faq">' +
        '<summary>' + escapeHtml(f.q) + '</summary>' +
        '<div class="faq-a"><p>' + escapeHtml(f.a) + '</p>' +
        (f.cta ? '<a href="#aula" data-origem="duvidas">Quero minha aula grátis &#8594;</a>' : '') +
        '</div></details>';
    }).join('');
    list.addEventListener('toggle', function (e) {
      const d = e.target;
      if (d.tagName === 'DETAILS' && d.open) {
        track('faq_open', { pergunta: d.querySelector('summary').textContent });
      }
    }, true);
  })();

  (function renderPlans() {
    const grid = document.getElementById('plansGrid');
    if (!grid) return;

    function priceHtml(p) {
      if (p.price === null || p.price === undefined) {
        return '<div class="price consult">Consultar<br/>no WhatsApp</div>';
      }
      return '<div class="price">R$ ' + p.price + '<small>/mês</small></div>';
    }

    function ctaHtml(p, origem, label) {
      // Sem preço confirmado, o CTA vira consulta no WhatsApp em vez de
      // empurrar a pessoa pro formulário sem saber quanto custa.
      if (p.price === null || p.price === undefined) {
        const msg = 'Oi! Quero saber o valor do plano ' + p.name + '.';
        return '<a class="btn btn-secondary" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?phone=' +
          WHATS_NUM + '&text=' + encodeURIComponent(msg) + '">Consultar no WhatsApp</a>';
      }
      return '<a class="btn btn-primary" href="#aula" data-origem="' + origem +
        '" data-plano="' + escapeHtml(p.name) + '">' + (label || 'Experimentar grátis antes') +
        ' <span class="arrow"></span></a>';
    }

    grid.innerHTML = PLANS.map(function (p) {
      return '<article class="plan ' + (p.featured ? 'is-featured' : '') + '">' +
        (p.badge ? '<span class="badge">' + escapeHtml(p.badge) + '</span>' : '') +
        '<h3>' + escapeHtml(p.name) + '</h3>' +
        priceHtml(p) +
        '<p class="note">' + escapeHtml(p.note || '') + '</p>' +
        '<ul>' + (p.items || []).map(function (i) { return '<li>' + escapeHtml(i) + '</li>'; }).join('') + '</ul>' +
        ctaHtml(p, 'planos') +
        '</article>';
    }).join('');

    const kidsWrap = document.getElementById('planKids');
    if (kidsWrap) {
      const k = PLAN_KIDS;
      kidsWrap.innerHTML = '<article class="plan plan-kids" data-turma="Kids">' +
        '<div class="plan-kids-info">' +
          '<span class="badge">' + escapeHtml(k.badge) + '</span>' +
          '<h3>' + escapeHtml(k.name) + '</h3>' +
          '<ul>' + k.items.map(function (i) { return '<li>' + escapeHtml(i) + '</li>'; }).join('') + '</ul>' +
        '</div>' +
        '<div class="plan-kids-buy">' + priceHtml(k) +
          '<p class="note">' + escapeHtml(k.note || '') + '</p>' +
          ctaHtml(k, 'planos', 'Aula grátis pro meu filho') +
        '</div></article>';
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { track('plan_view', {}); io.disconnect(); }
        });
      }, { threshold: 0.4 });
      io.observe(grid);
    }
    const sec = document.getElementById('planos');
    if (sec) sec.addEventListener('click', function (e) {
      const c = e.target.closest('.plan');
      if (c) track('plan_click', { plano: (c.querySelector('h3') || {}).textContent || '' });
    });
  })();


  /* ============================================================
     ESTADO DE LEAD + TRACKING (spec §6 e §8)
     ============================================================ */
  // IDs vazios: os snippets de pixel/GA4 só são injetados quando existirem.
  // Sem ID, track() ainda empurra tudo pro dataLayer — nada se perde.
  const META_PIXEL_ID = '';
  const GA4_ID = '';
  const GADS_CONVERSION = '';

  function track(event, params) {
    params = params || {};
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: event }, params, { ts: Date.now() }));
    if (window.fbq) {
      // lead_submit é a conversão-mãe: vai como evento padrão, não custom.
      if (event === 'lead_submit') fbq('track', 'Lead', { content_category: params.turma || '' });
      else fbq('trackCustom', event, params);
    }
    if (window.gtag) {
      if (event === 'lead_submit') gtag('event', 'generate_lead', { origem: params.origem || '' });
      else gtag('event', event, params);
    }
  }

  // sessionStorage: sobrevive ao reload, morre ao fechar a aba. É o que a
  // pessoa escolheu nesta visita, não um perfil que a gente guarda.
  const LEAD_KEY = 'imperial_lead';
  const lead = { turma: null, dia: null, hora: null, tipo: null, plano: null, origem: null, utm: null };

  function loadLead() {
    try {
      const raw = sessionStorage.getItem(LEAD_KEY);
      if (raw) Object.assign(lead, JSON.parse(raw));
    } catch (_) {}
    const q = new URLSearchParams(location.search);
    const utm = {};
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) {
      if (q.get(k)) utm[k] = q.get(k);
    });
    if (Object.keys(utm).length) lead.utm = Object.assign({}, lead.utm, utm);
  }

  function setLead(patch) {
    Object.assign(lead, patch || {});
    try { sessionStorage.setItem(LEAD_KEY, JSON.stringify(lead)); } catch (_) {}
    syncLeadUI();
    track('lead_intent', patch || {});
  }

  function syncLeadUI() {
    const sel = document.getElementById('turma');
    if (sel && lead.turma) {
      const has = Array.from(sel.options).some(function (o) { return o.value === lead.turma; });
      if (has) sel.value = lead.turma;
    }
  }

  // Um listener delegado cobre todo CTA da página, inclusive o que a Fase 3
  // ainda vai criar — nada de re-registrar handler por seção.
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-origem]');
    if (!el) return;
    const patch = { origem: el.dataset.origem };
    if (el.dataset.turma) patch.turma = el.dataset.turma;
    if (el.dataset.plano) patch.plano = el.dataset.plano;
    setLead(patch);
    track('cta_click', patch);
  });

  // view_section: uma vez por seção, quando 50% dela entra na tela.
  (function viewSections() {
    if (!('IntersectionObserver' in window)) return;
    const vistas = new Set();
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        const id = en.target.id;
        if (en.isIntersecting && id && !vistas.has(id)) {
          vistas.add(id);
          track('view_section', { section: id });
        }
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('section[id]').forEach(function (s) { io.observe(s); });
  })();

  loadLead();
  syncLeadUI();

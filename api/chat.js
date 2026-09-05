// Serverless proxy do chatbot Imperial.
//
// Suporta dois provedores, escolhidos por variável de ambiente:
//
//   1) OLLAMA  — se OLLAMA_URL estiver definida. Modelo padrão: qwen2.5.
//                Endpoint nativo /api/chat. Serve pra rodar local
//                (`vercel dev` + `ollama serve`) ou apontar pra um host
//                seu que exponha o Ollama publicamente.
//   2) GROQ    — se GROQ_API_KEY estiver definida (fallback).
//
// ATENÇÃO: um deploy na Vercel NÃO enxerga o Ollama da sua máquina.
// `localhost` dentro da função é a própria função. Pra usar Qwen 2.5 em
// produção, OLLAMA_URL precisa ser um endereço alcançável pela internet
// (túnel tipo Cloudflare/ngrok, ou um VPS rodando o Ollama).

const OLLAMA_URL = process.env.OLLAMA_URL;
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5';
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

const MAX_TOKENS = 280;
const TEMPERATURE = 0.6;

// Corta a espera antes do limite da função — melhor devolver erro rápido e
// deixar o front cair na FAQ curada do que segurar o visitante olhando os
// três pontinhos.
const TIMEOUT_MS = Number(process.env.CHAT_TIMEOUT_MS || 20000);

function withTimeout(ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  return { signal: c.signal, done: () => clearTimeout(t) };
}

async function callOllama(messages) {
  const base = OLLAMA_URL.replace(/\/+$/, '');
  const t = withTimeout(TIMEOUT_MS);
  try {
    const r = await fetch(base + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: t.signal,
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: messages,
        stream: false,
        options: {
          temperature: TEMPERATURE,
          top_p: 0.9,
          num_predict: MAX_TOKENS,
        },
      }),
    });
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      const e = new Error('ollama_error');
      e.status = r.status;
      e.detail = detail.slice(0, 300);
      throw e;
    }
    const data = await r.json();
    return (data && data.message && data.message.content) || '';
  } finally {
    t.done();
  }
}

async function callGroq(messages, apiKey) {
  const t = withTimeout(TIMEOUT_MS);
  try {
    const r = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: t.signal,
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: messages,
        temperature: TEMPERATURE,
        top_p: 0.9,
        max_tokens: MAX_TOKENS,
        stream: false,
      }),
    });
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      const e = new Error('groq_error');
      e.status = r.status;
      e.detail = detail.slice(0, 300);
      throw e;
    }
    const data = await r.json();
    return (
      (data &&
        data.choices &&
        data.choices[0] &&
        data.choices[0].message &&
        data.choices[0].message.content) ||
      ''
    );
  } finally {
    t.done();
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const groqKey = process.env.GROQ_API_KEY;
  if (!OLLAMA_URL && !groqKey) {
    // Sem provedor configurado. 503 é o sinal pro front usar a FAQ curada
    // em vez de mostrar erro de conexão pro visitante.
    return res.status(503).json({
      error: 'Nenhum provedor de IA configurado',
      fallback: 'faq',
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  const incoming = body && body.messages;
  const prompt = body && body.prompt;
  const hasMessages = Array.isArray(incoming) && incoming.length > 0;
  if (!hasMessages && (!prompt || typeof prompt !== 'string')) {
    return res.status(400).json({ error: 'Missing "messages" array or "prompt" string' });
  }

  // Só os campos que o modelo precisa, com teto de tamanho: o corpo vem do
  // navegador e não deve virar canal pra enfiar payload gigante no provedor.
  const messages = (hasMessages ? incoming : [{ role: 'user', content: prompt }])
    .filter((m) => m && typeof m.content === 'string')
    .slice(-16)
    .map((m) => ({
      role: m.role === 'system' ? 'system' : m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content.slice(0, 4000),
    }));

  if (!messages.length) {
    return res.status(400).json({ error: 'Empty messages' });
  }

  const provider = OLLAMA_URL ? 'ollama' : 'groq';

  try {
    const text = OLLAMA_URL
      ? await callOllama(messages)
      : await callGroq(messages, groqKey);
    return res.status(200).json({ text: text || '', provider: provider });
  } catch (err) {
    const aborted = err && err.name === 'AbortError';
    // Detalhe do upstream fica no log do servidor, não na resposta.
    console.error('[chat] provider=%s %s', provider, aborted ? 'timeout' : (err && err.detail) || err);
    return res.status(502).json({
      error: aborted ? 'Tempo esgotado' : 'Provedor indisponível',
      fallback: 'faq',
    });
  }
}

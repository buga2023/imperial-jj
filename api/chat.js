// Serverless proxy for the Imperial AI chatbot.
// Calls Groq (OpenAI-compatible) using GROQ_API_KEY from the host environment.
// Deploy on Vercel / Netlify (Edge or Node). Never inline the key in the client.

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GROQ_API_KEY not configured on the server' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const incomingMessages = body && body.messages;
  const prompt = body && body.prompt;
  const hasMessages = Array.isArray(incomingMessages) && incomingMessages.length > 0;
  if (!hasMessages && (!prompt || typeof prompt !== 'string')) {
    return res.status(400).json({ error: 'Missing "messages" array or "prompt" string' });
  }
  const messages = hasMessages ? incomingMessages : [{ role: 'user', content: prompt }];

  try {
    const upstream = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        messages: messages,
        temperature: 0.6,
        top_p: 0.9,
        max_tokens: 280,
        stream: false
      })
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      return res.status(502).json({ error: 'Upstream error', status: upstream.status, detail });
    }

    const data = await upstream.json();
    const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return res.status(200).json({ text: text || '' });
  } catch (err) {
    return res.status(500).json({ error: String(err && err.message || err) });
  }
}

// Serverless proxy: browser → Supabase REST (insere em `presencas`).
// Usa SUPABASE_SERVICE_ROLE_KEY no servidor — RLS bloqueia INSERT do anon.
// Deploy: Vercel / Netlify. Nunca expor a service_role key no cliente.

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const TURMAS_VALIDAS = new Set(["Gi", "No-Gi", "Juvenil", "Kids"]);
const NOME_MAX = 80;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({
      error: "Supabase env vars não configuradas (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)",
    });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  body = body || {};

  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  const turma = typeof body.turma === "string" ? body.turma.trim() : "";
  const horario = typeof body.horario === "string" ? body.horario.trim() : "";
  const data_treino = typeof body.data_treino === "string" ? body.data_treino.trim() : "";

  if (!nome || nome.length < 2 || nome.length > NOME_MAX) {
    return res.status(400).json({ error: "Nome inválido" });
  }
  if (!TURMAS_VALIDAS.has(turma)) {
    return res.status(400).json({ error: "Turma inválida" });
  }
  if (!horario) {
    return res.status(400).json({ error: "Horário obrigatório" });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data_treino)) {
    return res.status(400).json({ error: "Data inválida (formato YYYY-MM-DD)" });
  }

  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/presencas`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({ nome, turma, horario, data_treino }),
    });

    if (!r.ok) {
      const detail = await r.text().catch(() => "");
      return res.status(502).json({
        error: "Supabase REST error",
        status: r.status,
        detail: detail.slice(0, 400),
      });
    }

    const data = await r.json();
    return res.status(200).json({
      ok: true,
      row: Array.isArray(data) ? data[0] : data,
    });
  } catch (err) {
    return res.status(500).json({ error: String((err && err.message) || err) });
  }
}

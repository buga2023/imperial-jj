// Serverless proxy: browser → Supabase REST (insere em `leads`).
// Mesmo padrão do /api/presenca: service_role fica só no servidor.
// Se o Supabase não estiver configurado, responde 503 com fallback:"whatsapp"
// para o front seguir direto pro WhatsApp em vez de quebrar a inscrição.

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const TURMAS_VALIDAS = new Set(["Kids", "Iniciante", "Adulto"]);
const NOME_MAX = 80;

// Aceita (71) 99240-3473, 71992403473, +55 71 99240-3473 → 5571992403473
function normalizaWhats(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return "55" + d;
  if (d.length === 12 || d.length === 13) return d.startsWith("55") ? d : "";
  return "";
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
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
  const whatsapp = normalizaWhats(body.whatsapp);

  if (!nome || nome.length < 2 || nome.length > NOME_MAX) {
    return res.status(400).json({ error: "Nome inválido" });
  }
  if (!TURMAS_VALIDAS.has(turma)) {
    return res.status(400).json({ error: "Turma inválida" });
  }
  if (!whatsapp) {
    return res.status(400).json({ error: "WhatsApp inválido" });
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({
      error: "Supabase não configurado",
      fallback: "whatsapp",
    });
  }

  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/leads`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        nome,
        whatsapp,
        turma,
        origem: "site/aula-experimental",
      }),
    });

    if (!r.ok) {
      const detail = await r.text().catch(() => "");
      return res.status(502).json({
        error: "Supabase REST error",
        status: r.status,
        detail: detail.slice(0, 400),
        fallback: "whatsapp",
      });
    }

    const data = await r.json();
    return res.status(200).json({
      ok: true,
      row: Array.isArray(data) ? data[0] : data,
    });
  } catch (err) {
    return res.status(500).json({
      error: String((err && err.message) || err),
      fallback: "whatsapp",
    });
  }
}

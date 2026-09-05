// Serverless proxy: browser → Supabase REST (insere em `presencas`).
// Usa SUPABASE_SERVICE_ROLE_KEY no servidor — RLS bloqueia INSERT do anon.
// Deploy: Vercel / Netlify. Nunca expor a service_role key no cliente.
//
// Aceita uma foto opcional (data URL) e sobe pro bucket `rosto` daqui, do
// servidor. O navegador nunca fala direto com o Storage: se falasse, com a
// chave pública, qualquer um encheria o bucket.

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const TURMAS_VALIDAS = new Set(["Gi", "No-Gi", "Juvenil", "Kids"]);
const NOME_MAX = 80;
const NOME_RE = /^[A-Za-zÀ-ÿ' .-]{2,80}$/;

// 600 KB já cobre um retrato de 512px em JPEG. O front reduz antes de enviar;
// o teto aqui existe pra quem chamar a API direto.
const FOTO_MAX_BYTES = 600 * 1024;
const TIPOS_FOTO = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function parseDataUrl(v) {
  if (typeof v !== "string") return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(v.trim());
  if (!m) return null;
  const buf = Buffer.from(m[2], "base64");
  if (!buf.length || buf.length > FOTO_MAX_BYTES) return null;
  return { mime: m[1], ext: TIPOS_FOTO[m[1]], buf };
}

async function subirFoto(foto) {
  const nome = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${foto.ext}`;
  const path = `roster/${nome}`;
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/rosto/${path}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": foto.mime,
      "x-upsert": "false",
    },
    body: foto.buf,
  });
  if (!r.ok) return null; // foto é opcional: falhou, a presença entra sem ela
  return path;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    // Mensagem genérica: o corpo do erro vai pro navegador do visitante e
    // não deve nomear a infraestrutura que está faltando.
    return res.status(503).json({ error: "Serviço indisponível", fallback: "whatsapp" });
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

  const nome = typeof body.nome === "string" ? body.nome.trim().replace(/\s+/g, " ") : "";
  const turma = typeof body.turma === "string" ? body.turma.trim() : "";
  const horario = typeof body.horario === "string" ? body.horario.trim() : "";
  const data_treino = typeof body.data_treino === "string" ? body.data_treino.trim() : "";

  if (!NOME_RE.test(nome)) {
    return res.status(400).json({ error: "Nome inválido" });
  }
  if (!TURMAS_VALIDAS.has(turma)) {
    return res.status(400).json({ error: "Turma inválida" });
  }
  if (!horario || horario.length > 12) {
    return res.status(400).json({ error: "Horário obrigatório" });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data_treino)) {
    return res.status(400).json({ error: "Data inválida (formato YYYY-MM-DD)" });
  }

  let foto_path = null;
  const foto = parseDataUrl(body.foto);
  if (body.foto && !foto) {
    return res.status(400).json({ error: "Foto inválida (use JPEG, PNG ou WebP até 600KB)" });
  }
  if (foto) {
    try {
      foto_path = await subirFoto(foto);
    } catch {
      foto_path = null;
    }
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
      body: JSON.stringify({ nome, turma, horario, data_treino, foto_path }),
    });

    if (!r.ok) {
      const detail = await r.text().catch(() => "");
      // 23505 = índice único: a pessoa já está nessa sessão. Não é erro
      // pro visitante — a vaga dela já está garantida.
      if (r.status === 409 || detail.includes("23505")) {
        return res.status(200).json({ ok: true, duplicado: true });
      }
      console.error("[presenca] supabase %s %s", r.status, detail.slice(0, 200));
      return res.status(502).json({ error: "Não foi possível confirmar agora", fallback: "whatsapp" });
    }

    const data = await r.json();
    return res.status(200).json({ ok: true, row: Array.isArray(data) ? data[0] : data });
  } catch (err) {
    console.error("[presenca]", (err && err.message) || err);
    return res.status(500).json({ error: "Não foi possível confirmar agora", fallback: "whatsapp" });
  }
}

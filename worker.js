/* Jâmes Core — text conversation gateway, versioned contract */
const ORIGIN = "https://systemjames01-ship-it.github.io";
const MODEL = "gemini-3.8-flash";
const REQUEST_TIMEOUT_MS = 90000;
const MAX_MESSAGE_CHARS = 12000;
const MAX_HISTORY_ITEMS = 20;
const MAX_HISTORY_CHARS = 3000;
const SESSION_RE = /^[a-zA-Z0-9_-]{8,80}$/;

const cors = origin => ({
  "Access-Control-Allow-Origin": origin === ORIGIN ? ORIGIN : ORIGIN,
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Vary": "Origin"
});
const json = (data, status = 200, origin = ORIGIN) => new Response(JSON.stringify(data), {
  status, headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8" }
});
const cleanHistory = history => Array.isArray(history)
  ? history.slice(-MAX_HISTORY_ITEMS).map(item => ({
      role: item?.role === "model" ? "model" : "user",
      parts: [{ text: String(item?.text ?? item?.content ?? "").slice(0, MAX_HISTORY_CHARS) }]
    })).filter(item => item.parts[0].text.trim())
  : [];

async function loadHistory(db, sessionId) {
  if (!db) return [];
  const result = await db.prepare(
    "SELECT role, content FROM james_conversation_messages_v21 WHERE session_id = ? ORDER BY id DESC LIMIT ?"
  ).bind(sessionId, MAX_HISTORY_ITEMS).all();
  return (result.results || []).reverse().map(row => ({
    role: row.role === "model" ? "model" : "user",
    parts: [{ text: String(row.content || "").slice(0, MAX_HISTORY_CHARS) }]
  }));
}
async function saveMessage(db, sessionId, role, content) {
  if (!db || !content) return false;
  await db.prepare(
    "INSERT INTO james_conversation_messages_v21 (session_id, role, content) VALUES (?, ?, ?)"
  ).bind(sessionId, role, content.slice(0, MAX_MESSAGE_CHARS)).run();
  return true;
}
function parseImageAttachments(value) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 3) throw new Error("Envie no máximo três imagens por mensagem.");
  return value.map(item => {
    const dataUrl = String(item?.dataUrl || "");
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) throw new Error("Formato de imagem inválido. Use JPG, PNG ou WebP.");
    const encoded = match[2];
    if (encoded.length > 7_000_000) throw new Error("Cada imagem deve ter no máximo 5 MB.");
    return { inlineData: { mimeType: match[1], data: encoded } };
  });
}
function extractText(event) {
  const data = event.split("\n").filter(line => line.startsWith("data:"))
    .map(line => line.slice(5).trim()).join("\n");
  if (!data || data === "[DONE]") return "";
  try {
    const packet = JSON.parse(data);
    return (packet?.candidates?.[0]?.content?.parts || [])
      .map(part => typeof part.text === "string" ? part.text : "").join("");
  } catch { return ""; }
}
function streamWithPersistence(upstream, db, sessionId, userMessage) {
  const decoder = new TextDecoder();
  let buffer = "";
  let answer = "";
  const transform = new TransformStream({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      buffer += decoder.decode(chunk, { stream: true }).replace(/\r\n/g, "\n");
      const events = buffer.split("\n\n");
      buffer = events.pop() || "";
      for (const event of events) answer += extractText(event);
    },
    async flush() {
      buffer += decoder.decode();
      if (buffer.trim()) answer += extractText(buffer);
      if (answer.trim()) {
        try { await saveMessage(db, sessionId, "user", userMessage); await saveMessage(db, sessionId, "model", answer); }
        catch (error) { console.error("JAMES_D1_WRITE_FAILED", error?.message || "unknown"); }
      }
    }
  });
  return upstream.pipeThrough(transform);
}

async function handleChat(request, env, origin) {
  if (!env.GEMINI_API_KEY) return json({
    ok: false, errorCode: "NO_API_KEY",
    reply: "O núcleo de IA ainda não está configurado no Worker."
  }, 503, origin);
  let body;
  try { body = await request.json(); }
  catch { return json({ ok: false, errorCode: "INVALID_JSON", error: "JSON inválido." }, 400, origin); }

  const message = String(body?.message || "").trim();
  if (!message) return json({ ok: false, errorCode: "EMPTY_MESSAGE", error: "Mensagem vazia." }, 400, origin);
  if (message.length > MAX_MESSAGE_CHARS) return json({ ok: false, errorCode: "MESSAGE_TOO_LARGE", error: "A mensagem excede o limite permitido." }, 413, origin);

  const sessionId = String(body?.sessionId || "").trim();
  if (sessionId && !SESSION_RE.test(sessionId)) return json({
    ok: false, errorCode: "INVALID_SESSION", error: "Identificador de sessão inválido."
  }, 400, origin);

  let history = cleanHistory(body?.history);
  let persisted = false;
  if (env.DB && sessionId) {
    try {
      history = await loadHistory(env.DB, sessionId);
      persisted = true;
    } catch (error) {
      console.error("JAMES_D1_READ_WRITE_FAILED", error?.message || "unknown");
      // Keep the current browser-supplied context; never fail a conversation solely because D1 is unavailable.
    }
  }

  let imageParts;
  try { imageParts = parseImageAttachments(body?.attachments); }
  catch (error) { return json({ ok: false, errorCode: "INVALID_ATTACHMENT", error: error.message }, 400, origin); }
  const contents = [...history, { role: "user", parts: [{ text: message }, ...imageParts] }];
  const system = "Você é Jâmes, o assistente pessoal de Jamerson Ramos. Responda em português do Brasil por padrão. Seja natural, inteligente, objetivo e útil. Ajude a decompor objetivos em etapas, mas não afirme que executou ações externas sem confirmação verificável. Não invente acesso a dispositivos, câmera, arquivos, internet ou memória persistente. Se uma capacidade não estiver conectada nesta conversa, explique isso claramente.";
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":streamGenerateContent?alt=sse";

  try {
    const upstream = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { thinkingConfig: { thinkingLevel: "medium" } }
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (!upstream.ok) {
      const details = await upstream.json().catch(() => ({}));
      const code = String(details?.error?.status || details?.error?.code || upstream.status);
      return json({
        ok: false, errorCode: code,
        reply: "O serviço de IA não conseguiu concluir a solicitação (" + code + ")."
      }, upstream.status, origin);
    }
    if (!upstream.body) return json({
      ok: false, errorCode: "EMPTY_STREAM", reply: "O serviço de IA não iniciou a resposta."
    }, 502, origin);

    const stream = env.DB && sessionId
      ? streamWithPersistence(upstream.body, env.DB, sessionId, message)
      : upstream.body;
    return new Response(stream, {
      status: 200,
      headers: {
        ...cors(origin),
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
        "X-James-Memory": persisted ? "d1" : "browser-context",\n        "X-James-Vision": imageParts.length ? "image-input" : "off"
      }
    });
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return json({
      ok: false,
      errorCode: timeout ? "AI_TIMEOUT" : "NETWORK_ERROR",
      reply: timeout ? "A conexão com a IA excedeu o limite de 90 segundos." : "Não foi possível conectar ao serviço de IA."
    }, timeout ? 504 : 502, origin);
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || ORIGIN;
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method === "GET") {
      const databaseConfigured = Boolean(env.DB);
      let databaseReady = false;
      if (databaseConfigured) {
        try {
          await env.DB.prepare("SELECT 1 AS ok FROM james_conversation_messages_v21 LIMIT 1").first();
          databaseReady = true;
        } catch { databaseReady = false; }
      }
      return json({
        status: "online",
        service: "Jâmes AI Worker",
        aiConfigured: Boolean(env.GEMINI_API_KEY),
        databaseConfigured,
        databaseReady,
        capabilities: [
          "text_chat",
          "browser_conversation_context",
          ...(databaseReady ? ["persistent_conversation_memory"] : [])
        ]
      }, 200, origin);
    }
    if (request.method !== "POST") return json({ ok: false, errorCode: "METHOD_NOT_ALLOWED" }, 405, origin);
    return handleChat(request, env, origin);
  }
};

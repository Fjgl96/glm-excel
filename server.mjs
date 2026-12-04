// Servidor local del complemento:
//  - sirve los archivos del panel por HTTPS,
//  - reenvía las llamadas al modelo (proxy) con streaming en vivo,
//  - guarda la memoria de preferencias y sirve las skills.
// La API key se lee de .env y nunca llega al navegador ni al libro de Excel.
import https from "node:https";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = path.join(ROOT, "src");
const SKILLS_DIR = path.join(ROOT, "skills");
const ESFUERZOS = new Set(["none", "minimal", "low", "medium", "high", "xhigh", "max"]);
const IDLE_MS = 120_000; // si el proveedor no envía nada en 2 min, se corta
const MAX_MEMORIA = 20_000;

// ---------- Configuración ----------
export function loadEnv(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[line.slice(0, i).trim()] = v;
  }
  return out;
}

export function getConfig(env = { ...loadEnv(path.join(ROOT, ".env")), ...process.env }) {
  const baseUrl = (env.LLM_BASE_URL || "https://api.z.ai/api/paas/v4").replace(/\/+$/, "");
  const host = new URL(baseUrl).host;
  const esZai = /(^|\.)z\.ai$|bigmodel\.cn$/.test(host);
  const bool = (v, def) => (v === undefined || v === "" ? def : /^(1|true|si|sí|yes)$/i.test(v));
  return {
    baseUrl,
    host,
    apiKey: env.LLM_API_KEY || "",
    model: env.LLM_MODEL || (esZai ? "glm-5.4" : "gpt-4o-mini"),
    port: Number(env.PORT || 3000),
    maxTokens: Number(env.LLM_MAX_TOKENS || 32768),
    // Esfuerzo por defecto si el panel no indica uno (las funciones de celda usan "low").
    reasoningEffort: ESFUERZOS.has(env.LLM_REASONING_EFFORT) ? env.LLM_REASONING_EFFORT : "",
    // Solo se envía reasoning_effort / tool_stream a proveedores que lo entienden.
    sendEffort: bool(env.LLM_SEND_EFFORT, esZai || Boolean(env.LLM_REASONING_EFFORT)),
    toolStream: bool(env.LLM_TOOL_STREAM, esZai),
    // GLM-5.x piensa siempre. clear_thinking=true: el proveedor descarta el razonamiento de turnos
    // anteriores (el panel solo reenvía el del turno en curso), lo que reduce mucho la entrada.
    thinking: env.LLM_THINKING || (esZai ? "enabled" : ""),
    clearThinking: bool(env.LLM_CLEAR_THINKING, esZai),
    // Sin temperatura fija: se usa la recomendada por el proveedor salvo que se indique.
    temperature: env.LLM_TEMPERATURE === undefined || env.LLM_TEMPERATURE === "" ? null : Number(env.LLM_TEMPERATURE),
    memoriaFile: env.MEMORIA_FILE || path.join(ROOT, "memoria.md"),
  };
}

// ---------- Skills: carpetas skills/<nombre>/SKILL.md con frontmatter (name, description) ----------
export function listarSkills(dir = SKILLS_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => {
    const f = path.join(dir, d.name, "SKILL.md");
    if (!fs.existsSync(f)) return null;
    const txt = fs.readFileSync(f, "utf8");
    const m = /^---\s*\r?\n([\s\S]*?)\r?\n---/.exec(txt);
    const meta = {};
    if (m) for (const l of m[1].split(/\r?\n/)) { const i = l.indexOf(":"); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
    return { nombre: meta.name || d.name, descripcion: meta.description || "", carpeta: d.name };
  }).filter(Boolean);
}

// ---------- Memoria de preferencias (persistente entre sesiones) ----------
export function leerMemoria(file) {
  try { return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : ""; } catch { return ""; }
}
export function agregarMemoria(file, texto) {
  const limpio = String(texto || "").replace(/\s+/g, " ").trim().slice(0, 500);
  if (!limpio) throw new Error("Texto vacío");
  const actual = leerMemoria(file);
  if (actual.length + limpio.length > MAX_MEMORIA) throw new Error("La memoria está llena; edita memoria.md a mano.");
  const fecha = new Date().toISOString().slice(0, 10);
  fs.appendFileSync(file, (actual && !actual.endsWith("\n") ? "\n" : "") + `- ${limpio} (${fecha})\n`, "utf8");
  return leerMemoria(file);
}

// ---------- Utilidades HTTP ----------
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".svg": "image/svg+xml",
};
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" };

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", ...CORS });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 8_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new Error("Cuerpo demasiado grande")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function construirPayload(cfg, input) {
  const payload = {
    model: input.model || cfg.model,
    messages: input.messages,
    max_tokens: Math.min(Number(input.max_tokens) || cfg.maxTokens, 131072),
  };
  if (input.temperature != null) payload.temperature = input.temperature;
  else if (cfg.temperature != null && !Number.isNaN(cfg.temperature)) payload.temperature = cfg.temperature;
  const esfuerzo = ESFUERZOS.has(input.reasoning_effort) ? input.reasoning_effort : cfg.reasoningEffort;
  if (cfg.sendEffort && esfuerzo) payload.reasoning_effort = esfuerzo;
  if (cfg.thinking) {
    payload.thinking = { type: cfg.thinking };
    if (cfg.clearThinking && cfg.thinking === "enabled") payload.thinking.clear_thinking = true;
  }
  if (Array.isArray(input.tools) && input.tools.length) { payload.tools = input.tools; payload.tool_choice = "auto"; }
  if (input.stream) {
    payload.stream = true;
    if (cfg.toolStream && payload.tools) payload.tool_stream = true;
  }
  return payload;
}

// Lee un stream SSE para el registro (tokens, motivo de fin) sin modificarlo.
function crearMedidor() {
  let resto = "";
  const m = { usage: null, finish: null };
  return {
    m,
    feed(texto) {
      resto += texto;
      const lineas = resto.split(/\r?\n/);
      resto = lineas.pop();
      for (const l of lineas) {
        if (!l.startsWith("data:")) continue;
        const d = l.slice(5).trim();
        if (!d || d === "[DONE]") continue;
        try {
          const j = JSON.parse(d);
          if (j.usage) m.usage = j.usage;
          const f = j.choices?.[0]?.finish_reason;
          if (f) m.finish = f;
        } catch { /* fragmento incompleto */ }
      }
    },
  };
}

const k = (n) => (n == null ? "?" : n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n));
function registrar(payload, t0, usage, finish, extra = "") {
  const seg = ((Date.now() - t0) / 1000).toFixed(1);
  const razon = usage?.completion_tokens_details?.reasoning_tokens;
  const hora = new Date().toLocaleTimeString();
  console.log(`[${hora}] ${payload.model} · esfuerzo ${payload.reasoning_effort || "-"} · ${seg} s · entrada ${k(usage?.prompt_tokens)} · salida ${k(usage?.completion_tokens)}${razon != null ? ` (razonamiento ${k(razon)})` : ""} · fin ${finish || "?"}${extra}`);
}

// ---------- Handler ----------
export function createHandler(cfg, fetchImpl = globalThis.fetch, skillsDir = SKILLS_DIR) {
  async function llamarProveedor(payload, signal) {
    const pedir = (p) => fetchImpl(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify(p),
      signal,
    });
    let r = await pedir(payload);
    // Si el proveedor no acepta tool_stream o reasoning_effort, reintenta sin ellos.
    if (r.status === 400 && (payload.tool_stream || payload.reasoning_effort || payload.thinking)) {
      const texto = await r.text();
      if (/tool_stream|reasoning_effort|clear_thinking|thinking|unrecognized|unknown|not support|invalid param/i.test(texto)) {
        const p2 = { ...payload };
        delete p2.tool_stream;
        if (/reasoning_effort/i.test(texto)) delete p2.reasoning_effort;
        if (/thinking/i.test(texto)) delete p2.thinking;
        console.log("Aviso: el proveedor rechazó un parámetro opcional; reintento sin él.");
        r = await pedir(p2);
      } else {
        return { ok: false, status: 400, detalle: texto };
      }
    }
    if (!r.ok) return { ok: false, status: r.status, detalle: (await r.text()).slice(0, 2000) };
    return { ok: true, resp: r };
  }

  return async function handler(req, res) {
    try {
      const url = new URL(req.url, "https://localhost");
      if (req.method === "OPTIONS") return send(res, 204, "");

      if (url.pathname === "/api/config" && req.method === "GET") {
        return send(res, 200, { model: cfg.model, provider: cfg.host, hasKey: Boolean(cfg.apiKey), effort: cfg.sendEffort, maxTokens: cfg.maxTokens });
      }

      if (url.pathname === "/api/skills" && req.method === "GET") {
        return send(res, 200, listarSkills(skillsDir).map(({ nombre, descripcion }) => ({ nombre, descripcion })));
      }
      if (url.pathname.startsWith("/api/skills/") && req.method === "GET") {
        const nombre = decodeURIComponent(url.pathname.slice("/api/skills/".length));
        const sk = listarSkills(skillsDir).find((x) => x.nombre === nombre || x.carpeta === nombre);
        if (!sk) return send(res, 404, { error: "Skill no encontrada" });
        return send(res, 200, fs.readFileSync(path.join(skillsDir, sk.carpeta, "SKILL.md"), "utf8"), "text/markdown; charset=utf-8");
      }

      if (url.pathname === "/api/memoria") {
        if (req.method === "GET") return send(res, 200, { texto: leerMemoria(cfg.memoriaFile) });
        if (req.method === "POST") {
          const input = JSON.parse((await readBody(req, 10_000)) || "{}");
          try { return send(res, 200, { texto: agregarMemoria(cfg.memoriaFile, input.agregar) }); }
          catch (e) { return send(res, 400, { error: e.message }); }
        }
      }

      if (url.pathname === "/api/chat" && req.method === "POST") {
        if (!cfg.apiKey) return send(res, 500, { error: "Falta LLM_API_KEY en el archivo .env" });
        const input = JSON.parse(await readBody(req));
        const payload = construirPayload(cfg, input);
        const t0 = Date.now();
        const ctrl = new AbortController();
        // Si el panel cancela (botón Detener) o se cierra, se corta también la llamada al proveedor.
        res.on("close", () => { if (!res.writableEnded) ctrl.abort(); });

        if (!payload.stream) {
          const timer = setTimeout(() => ctrl.abort(), 300_000);
          try {
            const r = await llamarProveedor(payload, ctrl.signal);
            if (!r.ok) return send(res, r.status, { error: `El proveedor respondió ${r.status}`, detail: r.detalle });
            const text = await r.resp.text();
            try { const j = JSON.parse(text); registrar(payload, t0, j.usage, j.choices?.[0]?.finish_reason); } catch { /* ignore */ }
            return send(res, 200, text);
          } finally { clearTimeout(timer); }
        }

        // Streaming: se reenvía el SSE del proveedor tal cual, con corte por inactividad.
        let idle = setTimeout(() => ctrl.abort(new Error("inactividad")), IDLE_MS);
        const r = await llamarProveedor(payload, ctrl.signal);
        if (!r.ok) { clearTimeout(idle); return send(res, r.status, { error: `El proveedor respondió ${r.status}`, detail: r.detalle }); }
        res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive", ...CORS });
        const medidor = crearMedidor();
        const dec = new TextDecoder();
        try {
          const reader = r.resp.body.getReader();
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            clearTimeout(idle);
            idle = setTimeout(() => ctrl.abort(new Error("inactividad")), IDLE_MS);
            medidor.feed(dec.decode(value, { stream: true }));
            res.write(value);
          }
          registrar(payload, t0, medidor.m.usage, medidor.m.finish);
        } catch (err) {
          const motivo = ctrl.signal.aborted && res.destroyed ? "cancelado por el panel" : String(err?.message || err);
          registrar(payload, t0, medidor.m.usage, medidor.m.finish, ` · cortado: ${motivo}`);
          if (!res.destroyed) res.write(`data: ${JSON.stringify({ error: `Se interrumpió la respuesta del proveedor (${motivo}).` })}\n\n`);
        } finally {
          clearTimeout(idle);
          if (!res.destroyed) res.end();
        }
        return;
      }

      // Archivos estáticos
      let rel = decodeURIComponent(url.pathname);
      if (rel === "/") rel = "/taskpane.html";
      const file = path.normalize(path.join(STATIC_DIR, rel));
      if (!file.startsWith(STATIC_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, { error: "No encontrado" });
      return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || "application/octet-stream");
    } catch (err) {
      if (res.headersSent) { try { res.end(); } catch { /* ignore */ } return; }
      return send(res, 500, { error: String(err?.message || err) });
    }
  };
}

function loadCerts() {
  const dir = path.join(os.homedir(), ".office-addin-dev-certs");
  const key = path.join(dir, "localhost.key"), cert = path.join(dir, "localhost.crt");
  if (fs.existsSync(key) && fs.existsSync(cert)) return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
  return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Un error inesperado se registra pero no tumba el servidor.
  process.on("uncaughtException", (e) => console.error("Error no controlado:", e?.message || e));
  process.on("unhandledRejection", (e) => console.error("Promesa rechazada:", e?.message || e));
  const cfg = getConfig();
  const certs = loadCerts();
  const handler = createHandler(cfg);
  const server = certs ? https.createServer(certs, handler) : http.createServer(handler);
  server.on("error", (e) => {
    if (e.code === "EADDRINUSE") console.error(`El puerto ${cfg.port} ya está en uso: probablemente el servidor ya está abierto en otra ventana.`);
    else console.error(e);
    process.exit(1);
  });
  server.listen(cfg.port, "127.0.0.1", () => {
    const scheme = certs ? "https" : "http";
    console.log(`Asistente GLM listo en ${scheme}://localhost:${cfg.port}`);
    console.log(`Proveedor: ${cfg.host} · modelo: ${cfg.model} · máx. salida ${cfg.maxTokens} · key ${cfg.apiKey ? "cargada" : "FALTA (edita .env)"}`);
    if (!certs) console.log("Aviso: sin certificados HTTPS. Ejecuta 'npm run certs' (Excel exige HTTPS).");
    console.log("Deja esta ventana abierta mientras uses el complemento. Aquí verás el tiempo y los tokens de cada llamada.");
  });
}

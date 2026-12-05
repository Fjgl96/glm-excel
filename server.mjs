// Servidor local del complemento: sirve los archivos del panel por HTTPS
// y reenvía las llamadas al modelo (proxy). La API key se lee de .env y
// nunca llega al navegador ni al libro de Excel.
import https from "node:https";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = path.join(ROOT, "src");
const SKILLS_DIR = path.join(ROOT, "skills");
const GUIAS_DIR = path.join(ROOT, "conocimiento");

function leerFrontmatter(txt) {
  const m = /^---\s*\r?\n([\s\S]*?)\r?\n---/.exec(txt);
  if (!m) return null;
  const meta = {};
  for (const l of m[1].split(/\r?\n/)) { const i = l.indexOf(":"); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  return meta;
}

// Skills (procedimientos): carpetas skills/<nombre>/SKILL.md con frontmatter (name, description).
export function listarSkills(dir = SKILLS_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => {
    const f = path.join(dir, d.name, "SKILL.md");
    if (!fs.existsSync(f)) return null;
    const meta = leerFrontmatter(fs.readFileSync(f, "utf8")) || {};
    return { nombre: meta.name || d.name, descripcion: meta.description || "" , carpeta: d.name };
  }).filter(Boolean);
}

// Guías (conocimiento de Excel): archivos conocimiento/<nombre>.md con frontmatter.
// Los .md sin frontmatter (p. ej. README.md) no se listan.
export function listarGuias(dir = GUIAS_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isFile() && d.name.endsWith(".md")).map((d) => {
    const meta = leerFrontmatter(fs.readFileSync(path.join(dir, d.name), "utf8"));
    if (!meta) return null;
    return { nombre: meta.name || d.name.slice(0, -3), descripcion: meta.description || "", archivo: d.name };
  }).filter(Boolean);
}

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
  return {
    baseUrl: (env.LLM_BASE_URL || "https://api.z.ai/api/paas/v4").replace(/\/+$/, ""),
    apiKey: env.LLM_API_KEY || "",
    model: env.LLM_MODEL || "glm-5.3",
    port: Number(env.PORT || 3000),
    maxTokens: Number(env.LLM_MAX_TOKENS || 16384),
    reasoningEffort: env.LLM_REASONING_EFFORT || "",
    thinking: env.LLM_THINKING || "",
  };
}

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".svg": "image/svg+xml",
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 5_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new Error("Cuerpo demasiado grande")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function createHandler(cfg, fetchImpl = globalThis.fetch, skillsDir = SKILLS_DIR, guiasDir = GUIAS_DIR) {
  return async function handler(req, res) {
    try {
      const url = new URL(req.url, "https://localhost");
      if (req.method === "OPTIONS") return send(res, 204, "");

      if (url.pathname === "/api/config" && req.method === "GET") {
        return send(res, 200, { model: cfg.model, provider: new URL(cfg.baseUrl).host, hasKey: Boolean(cfg.apiKey) });
      }

      if (url.pathname === "/api/skills" && req.method === "GET") {
        return send(res, 200, listarSkills(skillsDir).map(({ nombre, descripcion }) => ({ nombre, descripcion })));
      }
      if (url.pathname.startsWith("/api/skills/") && req.method === "GET") {
        const nombre = decodeURIComponent(url.pathname.slice("/api/skills/".length));
        const k = listarSkills(skillsDir).find((x) => x.nombre === nombre || x.carpeta === nombre);
        if (!k) return send(res, 404, { error: "Skill no encontrada" });
        return send(res, 200, fs.readFileSync(path.join(skillsDir, k.carpeta, "SKILL.md"), "utf8"), "text/markdown; charset=utf-8");
      }

      if (url.pathname === "/api/guias" && req.method === "GET") {
        return send(res, 200, listarGuias(guiasDir).map(({ nombre, descripcion }) => ({ nombre, descripcion })));
      }
      if (url.pathname.startsWith("/api/guias/") && req.method === "GET") {
        const nombre = decodeURIComponent(url.pathname.slice("/api/guias/".length));
        const g = listarGuias(guiasDir).find((x) => x.nombre === nombre || x.archivo === nombre);
        if (!g) return send(res, 404, { error: "Guía no encontrada" });
        return send(res, 200, fs.readFileSync(path.join(guiasDir, g.archivo), "utf8"), "text/markdown; charset=utf-8");
      }

      if (url.pathname === "/api/chat" && req.method === "POST") {
        if (!cfg.apiKey) return send(res, 500, { error: "Falta LLM_API_KEY en el archivo .env" });
        const input = JSON.parse(await readBody(req));
        const payload = {
          model: input.model || cfg.model,
          messages: input.messages,
          max_tokens: input.max_tokens || cfg.maxTokens,
          temperature: input.temperature ?? 0.2,
        };
        if (cfg.reasoningEffort) payload.reasoning_effort = cfg.reasoningEffort;
        if (cfg.thinking) payload.thinking = { type: cfg.thinking };
        if (Array.isArray(input.tools) && input.tools.length) { payload.tools = input.tools; payload.tool_choice = "auto"; }
        const upstream = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(300_000),
        });
        const text = await upstream.text();
        if (!upstream.ok) return send(res, upstream.status, { error: `El proveedor respondió ${upstream.status}`, detail: text.slice(0, 2000) });
        return send(res, 200, text);
      }

      // Archivos estáticos
      let rel = decodeURIComponent(url.pathname);
      if (rel === "/") rel = "/taskpane.html";
      const file = path.normalize(path.join(STATIC_DIR, rel));
      if (!file.startsWith(STATIC_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, { error: "No encontrado" });
      return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || "application/octet-stream");
    } catch (err) {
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
  const cfg = getConfig();
  const certs = loadCerts();
  const handler = createHandler(cfg);
  const server = certs ? https.createServer(certs, handler) : http.createServer(handler);
  server.listen(cfg.port, "127.0.0.1", () => {
    const scheme = certs ? "https" : "http";
    console.log(`Complemento GLM listo en ${scheme}://localhost:${cfg.port}`);
    console.log(`Proveedor: ${new URL(cfg.baseUrl).host} · modelo: ${cfg.model} · key ${cfg.apiKey ? "cargada" : "FALTA (edita .env)"}`);
    if (!certs) console.log("Aviso: sin certificados HTTPS. Ejecuta 'npm run certs' (Excel exige HTTPS).");
  });
}

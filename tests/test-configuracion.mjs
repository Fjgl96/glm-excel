// Conectar el modelo desde el panel: escribir el .env, validar lo que llega y probar la conexión.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHandler, getConfig, loadEnv, escribirEnv, validarConfigPanel, probarProveedor, validarAvanzado, cambiosAvanzado, modoEsfuerzo, construirPayload } from "../server.mjs";

const fetchReal = globalThis.fetch;
function levantar(cfg, fetchImpl) {
  return new Promise((ok) => { const s = http.createServer(createHandler(cfg, fetchImpl)); s.listen(0, "127.0.0.1", () => ok(s)); });
}
const base = (s) => `http://127.0.0.1:${s.address().port}`;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "yupana-cfg-"));
const post = (url, body, headers = {}) => fetchReal(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const respuesta = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

test("escribirEnv cambia solo las líneas activas y respeta comentarios, otras variables y CRLF", () => {
  const d = tmp();
  const f = path.join(d, ".env");
  fs.writeFileSync(f, "# comentario\r\nLLM_BASE_URL=https://api.z.ai/api/paas/v4\r\nLLM_API_KEY=\r\n# LLM_BASE_URL=https://openrouter.ai/api/v1\r\nPORT=3000\r\n");
  escribirEnv(f, { LLM_BASE_URL: "https://api.deepseek.com/v1", LLM_API_KEY: "sk-1", LLM_MODEL: "deepseek-chat" });
  const t = fs.readFileSync(f, "utf8");
  assert.match(t, /^# comentario\r\n/);
  assert.match(t, /\r\nLLM_BASE_URL=https:\/\/api\.deepseek\.com\/v1\r\n/);
  assert.match(t, /# LLM_BASE_URL=https:\/\/openrouter\.ai\/api\/v1/, "el ejemplo comentado no se toca");
  assert.match(t, /PORT=3000/);
  const env = loadEnv(f);
  assert.equal(env.LLM_API_KEY, "sk-1");
  assert.equal(env.LLM_MODEL, "deepseek-chat", "una variable que faltaba se agrega");
  assert.ok(!t.includes("\n\n\n"));
});

test("escribirEnv crea el .env desde la plantilla si no existe y rechaza saltos de línea", () => {
  const d = tmp();
  const plantilla = path.join(d, ".env.example");
  fs.writeFileSync(plantilla, "# plantilla\nLLM_API_KEY=\nLLM_MODEL=glm-5.4\nPORT=3000\n");
  const f = path.join(d, ".env");
  escribirEnv(f, { LLM_API_KEY: "k", LLM_MODEL: "glm-5.3" }, plantilla);
  assert.equal(loadEnv(f).LLM_MODEL, "glm-5.3");
  assert.equal(loadEnv(f).PORT, "3000");
  assert.throws(() => escribirEnv(f, { LLM_MODEL: "x\nPYTHON_PATH=malo" }), /no válido/);
  assert.ok(!fs.readFileSync(f, "utf8").includes("PYTHON_PATH"));
});

test("validarConfigPanel: URL https o local, modelo sin espacios, key sin espacios", () => {
  assert.deepEqual(validarConfigPanel({ baseUrl: "https://api.deepseek.com/v1/", model: "deepseek-chat", apiKey: " sk-x " }),
    { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-x", host: "api.deepseek.com" });
  assert.throws(() => validarConfigPanel({ baseUrl: "http://ejemplo.com/v1", model: "m", apiKey: "k" }), /https/);
  assert.throws(() => validarConfigPanel({ baseUrl: "no es url", model: "m", apiKey: "k" }), /URL/);
  assert.throws(() => validarConfigPanel({ baseUrl: "https://a.com", model: "glm 5", apiKey: "k" }), /modelo/);
  assert.throws(() => validarConfigPanel({ baseUrl: "https://a.com", model: "m", apiKey: "a b" }), /key/);
  assert.throws(() => validarConfigPanel({ baseUrl: "https://a.com", model: "m" }), /key/);
  // Sin key: se mantiene la guardada solo si es el mismo proveedor; un modelo local no la necesita.
  assert.equal(validarConfigPanel({ baseUrl: "https://a.com/v1", model: "m2" }, { apiKey: "guardada", baseUrl: "https://a.com/v1" }).apiKey, "guardada");
  assert.throws(() => validarConfigPanel({ baseUrl: "https://b.com/v1", model: "m" }, { apiKey: "guardada", baseUrl: "https://a.com/v1" }), /key/);
  assert.equal(validarConfigPanel({ baseUrl: "http://localhost:11434/v1", model: "qwen2.5:14b" }).apiKey, "ollama");
});

test("POST /api/config guarda en .env, cambia el modelo en caliente y nunca devuelve la key", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "# mío\nLLM_API_KEY=\nLOG_NIVEL=info\n");
  let llamada;
  const fakeFetch = async (url, init) => { llamada = { url, init }; return respuesta(200, { choices: [{ finish_reason: "stop", message: { role: "assistant", content: "hola" } }] }); };
  const cfg = { ...getConfig({}), envFile };
  const s = await levantar(cfg, fakeFetch);
  try {
    let c = await (await fetchReal(base(s) + "/api/config")).json();
    assert.equal(c.hasKey, false);
    assert.equal(c.baseUrl, "https://api.z.ai/api/paas/v4");
    const r = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-secreta" });
    assert.equal(r.status, 200);
    const j = await r.text();
    assert.ok(!j.includes("sk-secreta"));
    assert.equal(JSON.parse(j).model, "deepseek-chat");
    assert.equal(loadEnv(envFile).LLM_API_KEY, "sk-secreta");
    assert.match(fs.readFileSync(envFile, "utf8"), /^# mío\n/);
    c = await (await fetchReal(base(s) + "/api/config")).text();
    assert.ok(!c.includes("sk-secreta"));
    assert.equal(JSON.parse(c).hasKey, true);
    assert.equal(JSON.parse(c).provider, "api.deepseek.com");
    // El chat ya usa el proveedor nuevo sin reiniciar el servidor.
    await post(base(s) + "/api/chat", { messages: [{ role: "user", content: "hi" }] });
    assert.equal(llamada.url, "https://api.deepseek.com/v1/chat/completions");
    assert.equal(llamada.init.headers.Authorization, "Bearer sk-secreta");
    assert.equal(JSON.parse(llamada.init.body).model, "deepseek-chat");
    // Cambiar solo el modelo, sin volver a pegar la key.
    const r2 = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-reasoner" });
    assert.equal(r2.status, 200);
    assert.equal(loadEnv(envFile).LLM_API_KEY, "sk-secreta");
    assert.equal(loadEnv(envFile).LLM_MODEL, "deepseek-reasoner");
  } finally { s.close(); }
});

test("POST /api/config rechaza datos malos y pedidos de otra página sin tocar el .env", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_API_KEY=original\n");
  const s = await levantar({ ...getConfig({ LLM_API_KEY: "original" }), envFile }, async () => { throw new Error("no debería llamar"); });
  try {
    const malo = await post(base(s) + "/api/config", { baseUrl: "https://a.com/v1", model: "m", apiKey: "k\nPYTHON_PATH=x" });
    assert.equal(malo.status, 400);
    const otraPagina = await post(base(s) + "/api/config", { baseUrl: "https://a.com/v1", model: "m", apiKey: "k" }, { Origin: "https://sitio-malo.com" });
    assert.equal(otraPagina.status, 403);
    assert.equal(fs.readFileSync(envFile, "utf8"), "LLM_API_KEY=original\n");
  } finally { s.close(); }
});

test("POST /api/config/probar usa la key guardada, explica los errores y no escribe nada", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  let recibido, siguiente = respuesta(200, { choices: [{ message: { content: "ok" } }] });
  const fakeFetch = async (url, init) => { recibido = { url, init }; return siguiente; };
  const s = await levantar({ ...getConfig({ LLM_API_KEY: "sk-guardada", LLM_BASE_URL: "https://api.z.ai/api/paas/v4" }), envFile }, fakeFetch);
  try {
    let j = await (await post(base(s) + "/api/config/probar", { baseUrl: "https://api.z.ai/api/paas/v4", model: "glm-5.4" })).json();
    assert.equal(j.ok, true);
    assert.match(j.mensaje, /glm-5\.4/);
    assert.equal(recibido.init.headers.Authorization, "Bearer sk-guardada");
    assert.deepEqual(JSON.parse(recibido.init.body).thinking, { type: "disabled" });
    siguiente = respuesta(401, { error: { message: "Invalid key sk-otra" } });
    j = await (await post(base(s) + "/api/config/probar", { baseUrl: "https://api.z.ai/api/paas/v4", model: "glm-5.4", apiKey: "sk-otra" })).json();
    assert.equal(j.ok, false);
    assert.match(j.error, /rechazó la key/);
    assert.ok(!j.error.includes("sk-otra"), "el error no repite la key");
    siguiente = respuesta(404, {});
    j = await (await post(base(s) + "/api/config/probar", { baseUrl: "https://api.z.ai/api/paas/v4", model: "glm-inventado" })).json();
    assert.match(j.error, /modelo/);
    assert.equal(fs.existsSync(envFile), false);
  } finally { s.close(); }
});

test("probarProveedor avisa cuando no hay conexión", async () => {
  const r = await probarProveedor(async () => { throw Object.assign(new Error("fetch failed"), { cause: { code: "ENOTFOUND" } }); },
    { baseUrl: "https://no-existe.test/v1", model: "m", apiKey: "k", host: "no-existe.test" });
  assert.equal(r.ok, false);
  assert.match(r.error, /No pude conectar con no-existe\.test: ENOTFOUND/);
});

test("el instalador de Windows apunta a archivos que existen y se lee bien en Windows PowerShell", () => {
  const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const cmd = fs.readFileSync(path.join(raiz, "Instalar-Yupana.cmd"), "utf8");
  assert.match(cmd, /scripts\\instalar\.ps1/);
  const bytes = fs.readFileSync(path.join(raiz, "scripts/instalar.ps1"));
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], "con BOM, para que Windows PowerShell 5.1 lea bien las tildes");
  const ps = bytes.toString("utf8");
  for (const f of ["Abrir-Asistente-GLM.cmd", ".env.example", "src\\yupana.ico"]) {
    assert.ok(ps.includes(f), "el instalador usa " + f);
    assert.ok(fs.existsSync(path.join(raiz, f.replace(/\\/g, "/"))), "existe " + f);
  }
  assert.ok(!/LLM_API_KEY/.test(ps), "el instalador no pide ni escribe la key");
  const abre = (ps.match(/\{/g) || []).length, cierra = (ps.match(/\}/g) || []).length;
  assert.equal(abre, cierra, "llaves balanceadas");
});

test("el paquete de Windows junta Excel, Word y PowerPoint con nombres que el instalador reconoce", () => {
  const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const ps = fs.readFileSync(path.join(raiz, "scripts/instalar.ps1"), "utf8");
  const sh = fs.readFileSync(path.join(raiz, "scripts/armar-paquete.sh"), "utf8");
  const cmd = fs.readFileSync(path.join(raiz, "scripts/paquete/Instalar-Yupana.cmd"), "utf8");
  // El instalador busca Word y PowerPoint en carpetas hermanas; el paquete las crea con esos mismos nombres.
  assert.ok(ps.includes("glm-word\\Abrir-Yupana-Word.cmd") && sh.includes("glm-word/Abrir-Yupana-Word.cmd"), "Word: mismo nombre en instalador y paquete");
  assert.ok(ps.includes("glm-ppt\\Abrir-GLM-PowerPoint.cmd") && sh.includes("glm-ppt/Abrir-GLM-PowerPoint.cmd"), "PowerPoint: mismo nombre en instalador y paquete");
  assert.match(cmd, /glm-excel\\Instalar-Yupana\.cmd/, "el instalador de arriba llama al de Excel");
  assert.match(sh, /git -C "\$raiz" archive/, "Excel sale de git, sin .env ni logs");
  assert.ok(!/LLM_API_KEY/.test(sh + cmd), "el paquete no toca la key");
});

test("probarProveedor no espera el cuerpo de una respuesta 2xx lenta", async () => {
  const lento = new ReadableStream({ start(c) { setTimeout(() => { try { c.enqueue(new TextEncoder().encode("{}")); c.close(); } catch { /* cancelado */ } }, 10_000); } });
  const t0 = Date.now();
  const r = await probarProveedor(async () => new Response(lento, { status: 200 }), { baseUrl: "https://a.test/v1", model: "m", apiKey: "k", host: "a.test" });
  assert.equal(r.ok, true);
  assert.ok(Date.now() - t0 < 2000, "responde sin esperar el cuerpo");
});

test("Avanzado: valida temperatura, máximo de tokens y esfuerzo, y vacío es «por defecto»", () => {
  assert.deepEqual(validarAvanzado({ temperatura: "0,3", maxTokens: "16384", esfuerzo: "high" }), { temperatura: "0.3", maxTokens: "16384", esfuerzo: "high" });
  assert.deepEqual(validarAvanzado({}), { temperatura: "", maxTokens: "", esfuerzo: "" });
  for (const malo of [{ temperatura: "3" }, { temperatura: "-1" }, { temperatura: "alta" }, { maxTokens: "500" }, { maxTokens: "200000" }, { maxTokens: "1e5" }, { esfuerzo: "extremo" }]) {
    assert.throws(() => validarAvanzado(malo), undefined, JSON.stringify(malo));
  }
  // Ida y vuelta: lo que se guarda en el .env se lee igual en el panel.
  for (const modo of ["", "auto", "low", "medium", "high", "no"]) {
    const env = cambiosAvanzado({ temperatura: "", maxTokens: "", esfuerzo: modo });
    assert.equal(modoEsfuerzo(env), modo, modo);
  }
  assert.deepEqual(cambiosAvanzado({ temperatura: "", maxTokens: "", esfuerzo: "no" }), { LLM_TEMPERATURE: "", LLM_MAX_TOKENS: "", LLM_REASONING_EFFORT: "", LLM_SEND_EFFORT: "false" });
});

test("Avanzado: un esfuerzo fijo manda sobre «Velocidad» y en OpenRouter va como reasoning.effort", () => {
  const zai = getConfig({ LLM_API_KEY: "k" });
  assert.equal(construirPayload(zai, { messages: [], reasoning_effort: "low" }).reasoning_effort, "low", "por defecto: el del paso");
  const fijo = getConfig({ LLM_API_KEY: "k", LLM_REASONING_EFFORT: "high" });
  assert.equal(construirPayload(fijo, { messages: [], reasoning_effort: "low" }).reasoning_effort, "high", "fijo: manda");
  const or = getConfig({ LLM_BASE_URL: "https://openrouter.ai/api/v1", LLM_API_KEY: "k", LLM_MODEL: "deepseek/x", LLM_SEND_EFFORT: "true" });
  const p = construirPayload(or, { messages: [], reasoning_effort: "low" });
  assert.deepEqual(p.reasoning, { effort: "low" });
  assert.equal(p.reasoning_effort, undefined, "OpenRouter no lee reasoning_effort");
  assert.deepEqual(construirPayload(getConfig({ LLM_BASE_URL: "https://openrouter.ai/api/v1", LLM_API_KEY: "k", LLM_MODEL: "moonshotai/kimi-k3.2-flash" }), { messages: [], reasoning_effort: "low" }).reasoning, { effort: "low" }, "OpenRouter: por defecto, el del paso");
  const sinEnvio = getConfig({ LLM_BASE_URL: "https://otro.test/v1", LLM_API_KEY: "k", LLM_MODEL: "m" });
  const q = construirPayload(sinEnvio, { messages: [], reasoning_effort: "low" });
  assert.equal(q.reasoning, undefined); assert.equal(q.reasoning_effort, undefined);
  const t = getConfig({ LLM_API_KEY: "k", LLM_TEMPERATURE: "0.2", LLM_MAX_TOKENS: "16384" });
  const r = construirPayload(t, { messages: [] });
  assert.equal(r.temperature, 0.2); assert.equal(r.max_tokens, 16384);
});

test("POST /api/config guarda Avanzado en el .env, lo aplica en caliente y vuelve a los valores por defecto", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "# mío\nLLM_API_KEY=k\n");
  const llamadas = [];
  const modelos = { data: [{ id: "deepseek/deepseek-v4.1-flash-1214", reasoning: { supported_efforts: ["low", "medium", "high"] } }, { id: "otro/sin-razonar" }] };
  const fakeFetch = async (url, init) => {
    if (String(url).endsWith("/models")) return respuesta(200, modelos);
    llamadas.push(JSON.parse(init.body));
    return respuesta(200, { choices: [{ finish_reason: "stop", message: { role: "assistant", content: "hola" } }] });
  };
  const cfg = { ...getConfig({ LLM_API_KEY: "k" }), envFile };
  const s = await levantar(cfg, fakeFetch);
  const config = { baseUrl: "https://openrouter.ai/api/v1", model: "deepseek/deepseek-v4.1-flash-1214", apiKey: "sk-or" };
  try {
    let r = await (await post(base(s) + "/api/config", { ...config, avanzado: { temperatura: "0.3", maxTokens: "16384", esfuerzo: "high" } })).json();
    assert.equal(r.ok, true);
    assert.deepEqual(r.avanzado, { temperatura: "0.3", maxTokens: "16384", esfuerzo: "high" });
    assert.equal(r.avisoEsfuerzo, undefined, "el modelo acepta el esfuerzo alto");
    const env = loadEnv(envFile);
    assert.equal(env.LLM_TEMPERATURE, "0.3"); assert.equal(env.LLM_MAX_TOKENS, "16384");
    assert.equal(env.LLM_REASONING_EFFORT, "high"); assert.equal(env.LLM_SEND_EFFORT, "true");
    await post(base(s) + "/api/chat", { messages: [{ role: "user", content: "hi" }], reasoning_effort: "low" });
    let p = llamadas.at(-1);
    assert.equal(p.temperature, 0.3); assert.equal(p.max_tokens, 16384); assert.deepEqual(p.reasoning, { effort: "high" });
    const c = await (await fetchReal(base(s) + "/api/config")).json();
    assert.deepEqual(c.avanzado, { temperatura: "0.3", maxTokens: "16384", esfuerzo: "high" });
    // Volver a los valores por defecto: todo vacío.
    r = await (await post(base(s) + "/api/config", { ...config, avanzado: { temperatura: "", maxTokens: "", esfuerzo: "" } })).json();
    assert.deepEqual(r.avanzado, { temperatura: "", maxTokens: "", esfuerzo: "" });
    await post(base(s) + "/api/chat", { messages: [{ role: "user", content: "hi" }], reasoning_effort: "low" });
    p = llamadas.at(-1);
    assert.equal(p.temperature, undefined); assert.equal(p.max_tokens, 32768); assert.deepEqual(p.reasoning, { effort: "low" }, "por defecto, a DeepSeek le llega el del paso");
    assert.match(fs.readFileSync(envFile, "utf8"), /^# mío\n/, "el resto del .env queda igual");
    // Sin el campo avanzado (un panel viejo), no se toca lo avanzado.
    fs.appendFileSync(envFile, "LLM_TEMPERATURE=0.7\n");
    await post(base(s) + "/api/config", config);
    assert.equal(loadEnv(envFile).LLM_TEMPERATURE, "0.7");
  } finally { s.close(); }
});

test("Avanzado avisa cuando el modelo ignora o rechaza el esfuerzo de razonamiento", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_API_KEY=k\n");
  let rechazar = false;
  const modelos = { data: [{ id: "otro/sin-razonar" }, { id: "solo/bajo", reasoning: { supported_efforts: ["low"] } }] };
  const fakeFetch = async (url, init) => {
    if (String(url).endsWith("/models")) return respuesta(200, modelos);
    const b = JSON.parse(init.body);
    if (rechazar && (b.reasoning_effort || b.reasoning)) return respuesta(400, { error: { message: "Unrecognized request argument supplied: reasoning_effort" } });
    return respuesta(200, { choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] });
  };
  const s = await levantar({ ...getConfig({ LLM_API_KEY: "k" }), envFile }, fakeFetch);
  try {
    // OpenRouter, modelo sin razonamiento: lo dice al probar y al guardar.
    const or = { baseUrl: "https://openrouter.ai/api/v1", model: "otro/sin-razonar", apiKey: "sk-or", avanzado: { temperatura: "", maxTokens: "", esfuerzo: "medium" } };
    let r = await (await post(base(s) + "/api/config/probar", or)).json();
    assert.equal(r.ok, true); assert.match(r.avisoEsfuerzo, /no razona en OpenRouter/);
    r = await (await post(base(s) + "/api/config", or)).json();
    assert.match(r.avisoEsfuerzo, /se ignora/);
    // Un nivel que el modelo no acepta.
    r = await (await post(base(s) + "/api/config", { ...or, model: "solo/bajo" })).json();
    assert.match(r.avisoEsfuerzo, /no acepta el esfuerzo «medium».*low/);
    // Con «No enviar» no hay aviso.
    r = await (await post(base(s) + "/api/config", { ...or, avanzado: { temperatura: "", maxTokens: "", esfuerzo: "no" } })).json();
    assert.equal(r.avisoEsfuerzo, undefined);
    // Otro proveedor que lo rechaza con 400: se quita, el pedido sigue y el panel lo avisa.
    rechazar = true;
    await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-ds", avanzado: { temperatura: "", maxTokens: "", esfuerzo: "auto" } });
    const chat = await post(base(s) + "/api/chat", { messages: [{ role: "user", content: "hi" }], reasoning_effort: "low" });
    assert.equal(chat.status, 200);
    const c = await (await fetchReal(base(s) + "/api/config")).json();
    assert.match(c.avisoEsfuerzo, /deepseek-chat rechazó el esfuerzo/);
  } finally { s.close(); }
});

test("un pedido se queda con su proveedor y su key aunque se guarde otro en «Modelo» a mitad de camino", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_BASE_URL=https://prov-a.test/v1\nLLM_API_KEY=key-vieja-aaaa\nLLM_MODEL=modelo-a\n");
  const llamadas = [];
  let soltar;
  const espera = new Promise((r) => { soltar = r; });
  const fakeFetch = async (url, init) => {
    llamadas.push({ url, auth: init.headers.Authorization });
    if (llamadas.length === 1) { await espera; return new Response("{}", { status: 503, headers: { "retry-after": "0" } }); }
    return new Response(JSON.stringify({ error: { message: "rechazada key-vieja-aaaa" } }), { status: 400 });
  };
  const cfg = { ...getConfig(loadEnv(envFile)), envFile, esperar: async () => {} };
  const s = await levantar(cfg, fakeFetch);
  const log = console.log; console.log = () => {};
  try {
    const pedido = fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }] }) });
    while (!llamadas.length) await new Promise((r) => setTimeout(r, 5));
    const g = await post(base(s) + "/api/config", { baseUrl: "https://prov-b.test/v1", model: "modelo-b", apiKey: "key-nueva-bbbb" });
    assert.equal(g.status, 200);
    soltar();
    const r = await pedido;
    const cuerpo = await r.text();
    assert.equal(llamadas.length, 2);
    assert.ok(llamadas.every((l) => l.url.startsWith("https://prov-a.test/v1") && l.auth === "Bearer key-vieja-aaaa"), "el reintento fue al mismo proveedor con la misma key: " + JSON.stringify(llamadas));
    assert.ok(!cuerpo.includes("key-vieja-aaaa"), "la key vieja se limpia del error aunque ya no sea la actual: " + cuerpo);
  } finally { console.log = log; s.close(); }
});

test("la configuración de Excel ata la key a su URL: una URL del entorno de otro proveedor o inválida no se la lleva", async () => {
  const { entornoExcel } = await import("../server.mjs");
  const d = tmp();
  fs.writeFileSync(path.join(d, ".env"), "LLM_BASE_URL=https://prov-a.test/v1\nLLM_API_KEY=key-a\nLLM_MODEL=m\n");
  let cfg = getConfig(entornoExcel(d, {}));
  assert.deepEqual([cfg.baseUrl, cfg.apiKey, cfg.sinKeyPorProveedor, cfg.urlInvalida], ["https://prov-a.test/v1", "key-a", false, false]);
  cfg = getConfig(entornoExcel(d, { LLM_BASE_URL: "https://prov-b.test/v1" }));
  assert.deepEqual([cfg.baseUrl, cfg.apiKey, cfg.sinKeyPorProveedor], ["https://prov-b.test/v1", "", true], "la key del .env no viaja a la URL del entorno");
  cfg = getConfig(entornoExcel(d, { LLM_BASE_URL: "http://prov-a.test/v1" }));
  assert.deepEqual([cfg.apiKey, cfg.urlInvalida], ["", true], "http fuera de la PC no recibe key");
  cfg = getConfig(entornoExcel(d, { LLM_BASE_URL: "https://prov-b.test/v1", LLM_API_KEY: "key-b" }));
  assert.equal(cfg.apiKey, "key-b", "URL y key del entorno van juntas");
  // Sin URL en ningún lado: la key del .env va con la URL por defecto (Z.ai).
  fs.writeFileSync(path.join(d, ".env"), "LLM_API_KEY=key-a\n");
  cfg = getConfig(entornoExcel(d, {}));
  assert.deepEqual([cfg.baseUrl, cfg.apiKey], ["https://api.z.ai/api/paas/v4", "key-a"]);
});

test("guardar en «Modelo» con una LLM_BASE_URL del entorno de otro proveedor avisa y sigue con la configuración anterior", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_BASE_URL=https://prov-a.test/v1\nLLM_API_KEY=key-a\nLLM_MODEL=m\n");
  const antes = process.env.LLM_BASE_URL;
  process.env.LLM_BASE_URL = "https://prov-b.test/v1";
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://prov-a.test/v1", LLM_API_KEY: "key-a", LLM_MODEL: "m" }), envFile };
  const s = await levantar(cfg, async () => respuesta(200, {}));
  try {
    const r = await post(base(s) + "/api/config", { baseUrl: "https://prov-a.test/v1", model: "m2", apiKey: "key-a2" });
    assert.equal(r.status, 409);
    assert.match((await r.json()).error, /otro proveedor/);
    const c = await (await fetchReal(base(s) + "/api/config")).json();
    assert.equal(c.baseUrl, "https://prov-a.test/v1"); assert.equal(c.model, "m", "sigue la anterior");
  } finally { if (antes === undefined) delete process.env.LLM_BASE_URL; else process.env.LLM_BASE_URL = antes; s.close(); }
});

test("un pedido toma la configuración al entrar, aunque «Modelo» cambie mientras llega su cuerpo", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_BASE_URL=https://prov-a.test/v1\nLLM_API_KEY=key-a-aaaa\nLLM_MODEL=modelo-a\n");
  const llamadas = [];
  const fakeFetch = async (url, init) => { llamadas.push({ url, auth: init.headers.Authorization, modelo: JSON.parse(init.body).model }); return respuesta(200, { choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] }); };
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://prov-a.test/v1", LLM_API_KEY: "key-a-aaaa", LLM_MODEL: "modelo-a" }), envFile };
  const s = await levantar(cfg, fakeFetch);
  const log = console.log; console.log = () => {};
  try {
    const resp = new Promise((ok, mal) => {
      const req = http.request({ host: "127.0.0.1", port: s.address().port, path: "/api/chat", method: "POST", headers: { "Content-Type": "application/json" } }, (res) => { let t = ""; res.on("data", (c) => (t += c)); res.on("end", () => ok({ status: res.statusCode, t })); });
      req.on("error", mal);
      req.write('{"messages":[{"role":"user",');
      // Mientras el cuerpo llega a medias, se guarda otro proveedor.
      setTimeout(async () => {
        const g = await post(base(s) + "/api/config", { baseUrl: "https://prov-b.test/v1", model: "modelo-b", apiKey: "key-b-bbbb" });
        assert.equal(g.status, 200);
        req.end('"content":"hola"}]}');
      }, 50);
    });
    const r = await resp;
    assert.equal(r.status, 200);
    assert.deepEqual(llamadas.map((l) => [l.url.split("/chat")[0], l.auth, l.modelo]), [["https://prov-a.test/v1", "Bearer key-a-aaaa", "modelo-a"]]);
  } finally { console.log = log; s.close(); }
});

// ---------- DeepSeek ----------
test("DeepSeek: recibe el esfuerzo de «Velocidad», devuelve todo el razonamiento y lee imágenes con deepseek-flash", () => {
  const ds = getConfig({ LLM_BASE_URL: "https://api.deepseek.com", LLM_API_KEY: "k", LLM_MODEL: "deepseek-flash" });
  assert.equal(ds.razonamientoCompleto, true);
  const p = construirPayload(ds, { messages: [], reasoning_effort: "low", stream: true, tools: [{}] });
  assert.equal(p.reasoning_effort, "low");
  assert.equal(p.thinking, undefined); assert.equal(p.tool_stream, undefined, "son campos de Z.ai");
  assert.deepEqual(getConfig({ LLM_BASE_URL: "https://api.deepseek.com", LLM_API_KEY: "k", LLM_MODEL: "deepseek-v4-pro" }).visionModels, ["deepseek-flash"]);
  const or = getConfig({ LLM_BASE_URL: "https://openrouter.ai/api/v1", LLM_API_KEY: "k", LLM_MODEL: "deepseek/deepseek-v4.1-flash-1214" });
  assert.equal(or.razonamientoCompleto, true);
  assert.deepEqual(construirPayload(or, { messages: [], reasoning_effort: "high" }).reasoning, { effort: "high" });
  assert.deepEqual(or.visionModels, ["deepseek/deepseek-v4.1-flash-1214"]);
  assert.equal(getConfig({ LLM_API_KEY: "k" }).razonamientoCompleto, false, "Z.ai sigue igual");
});

test("DeepSeek: si a un mensaje anterior le falta su razonamiento, se completa vacío y se conserva el esfuerzo", async () => {
  const d = tmp(), envFile = path.join(d, ".env"), cuerpos = [];
  fs.writeFileSync(envFile, "LLM_BASE_URL=https://api.deepseek.com\nLLM_MODEL=deepseek-flash\nLLM_API_KEY=k\n");
  const falso = async (url, init) => {
    const c = JSON.parse(init.body); cuerpos.push(c);
    if (c.messages.some((m) => m.role === "assistant" && m.reasoning_content === undefined))
      return new Response(JSON.stringify({ error: { message: "The `reasoning_content` in the thinking mode must be passed back to the API." } }), { status: 400 });
    return new Response(JSON.stringify({ choices: [{ message: { content: "ok" }, finish_reason: "stop" }] }), { status: 200 });
  };
  const cfg = { ...getConfig(loadEnv(envFile)), logsDir: "", trabajoDir: d };
  const s = await levantar(cfg, falso);
  try {
    const r = await post(base(s) + "/api/chat", { reasoning_effort: "low", messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }] });
    assert.equal(r.status, 200);
    assert.equal(cuerpos.length, 2);
    assert.equal(cuerpos[1].messages[1].reasoning_content, "");
    assert.equal(cuerpos[1].reasoning_effort, "low");
  } finally { s.close(); }
});

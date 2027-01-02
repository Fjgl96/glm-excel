import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { createHandler, getConfig, loadEnv, listarSkills, construirPayload, agregarMemoria, leerMemoria } from "../server.mjs";

const require = createRequire(import.meta.url);
const fetchReal = globalThis.fetch;
const A = require("../src/agent.js");
const F = require("../src/functions.js");
const { crearExcelFalso } = require("./excel-falso.js");

// ---------- Ayudas ----------
function levantar(cfg, fetchImpl, skillsDir) {
  return new Promise((ok) => {
    const s = http.createServer(createHandler(cfg, fetchImpl, skillsDir));
    s.listen(0, "127.0.0.1", () => ok(s));
  });
}
const base = (s) => `http://127.0.0.1:${s.address().port}`;
const enc = new TextEncoder();
function sse(trozos, status = 200) {
  const stream = new ReadableStream({ start(c) { for (const t of trozos) c.enqueue(enc.encode(t)); c.close(); } });
  return new Response(stream, { status, headers: { "content-type": "text/event-stream" } });
}
const ev = (o) => `data: ${JSON.stringify(o)}\n\n`;
function llamada(id, nombre, args) {
  return { id, type: "function", function: { name: nombre, arguments: typeof args === "string" ? args : JSON.stringify(args) } };
}
// Modelo simulado: devuelve las respuestas en orden y guarda lo que recibe.
function modeloFalso(respuestas) {
  const enviados = [];
  const f = async (_url, init) => {
    const body = JSON.parse(init.body);
    enviados.push(body);
    const r = respuestas.shift();
    if (!r) throw new Error("El modelo simulado no tiene más respuestas");
    if (typeof r === "function") return r(body, init);
    const msg = { role: "assistant", content: r.content || "" };
    if (r.reasoning_content) msg.reasoning_content = r.reasoning_content;
    if (r.tool_calls) msg.tool_calls = r.tool_calls;
    const fin = r.finish_reason || (r.tool_calls ? "tool_calls" : "stop");
    return new Response(JSON.stringify({ choices: [{ finish_reason: fin, message: msg }], usage: r.usage }), { status: 200, headers: { "content-type": "application/json" } });
  };
  f.enviados = enviados;
  return f;
}
const hist = (texto = "hola") => [{ role: "system", content: "s" }, { role: "user", content: texto }];
// Bloques ```json y ```js de una skill. Aceptan CRLF y LF: el árbol de trabajo puede traer
// cualquiera de los dos según cómo convierta los finales de línea Git (core.autocrlf en Windows).
function bloquesDe(md) {
  const sinCR = (s) => s.replace(/\r\n/g, "\n");
  return {
    json: [...md.matchAll(/```json\r?\n([\s\S]*?)```/g)].map((m) => JSON.parse(sinCR(m[1]))),
    js: [...md.matchAll(/```js\r?\n([\s\S]*?)```/g)].map((m) => sinCR(m[1])),
  };
}
function bloquesSkill(nombre) {
  return bloquesDe(fs.readFileSync(new URL(`../skills/${nombre}/SKILL.md`, import.meta.url), "utf8"));
}

// ---------- Servidor ----------
test("config por defecto: API general de Z.ai (no Coding Plan), glm-5.4, 32k de salida", () => {
  const c = getConfig({});
  assert.equal(c.baseUrl, "https://api.z.ai/api/paas/v4");
  assert.equal(c.model, "glm-5.4");
  assert.equal(c.maxTokens, 32768);
  assert.equal(c.apiKey, "");
  assert.equal(c.toolStream, true);
  assert.equal(c.clearThinking, true);
});

test("construirPayload: esfuerzo, thinking, tool_stream y tope de max_tokens", () => {
  const zai = getConfig({ LLM_API_KEY: "k" });
  const p = construirPayload(zai, { messages: [], tools: [{}], stream: true, reasoning_effort: "low", max_tokens: 999999 });
  assert.equal(p.reasoning_effort, "low");
  assert.deepEqual(p.thinking, { type: "enabled", clear_thinking: true });
  assert.equal(p.tool_stream, true);
  assert.equal(p.tool_choice, "auto");
  assert.equal(p.max_tokens, 131072);
  assert.equal(p.temperature, undefined);
  const sinStream = construirPayload(zai, { messages: [], reasoning_effort: "inventado" });
  assert.equal(sinStream.stream, undefined);
  assert.equal(sinStream.reasoning_effort, undefined);
  assert.equal(sinStream.max_tokens, 32768);
  const otro = construirPayload(getConfig({ LLM_BASE_URL: "https://api.openai.com/v1" }), { messages: [], tools: [{}], stream: true, reasoning_effort: "low", temperature: 0.2 });
  assert.equal(otro.tool_stream, undefined);
  assert.equal(otro.thinking, undefined);
  assert.equal(otro.reasoning_effort, undefined);
  assert.equal(otro.temperature, 0.2);
});

test("proxy añade key y modelo, no expone la key y bloquea rutas fuera de src", async () => {
  let recibido;
  const fakeFetch = async (url, init) => {
    recibido = { url, init };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: "hola" } }] }), { status: 200 });
  };
  const cfg = getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1/", LLM_API_KEY: "sk-secreta", LLM_MODEL: "glm-x" });
  const s = await levantar(cfg, fakeFetch);
  try {
    const conf = await (await fetchReal(base(s) + "/api/config")).text();
    assert.ok(!conf.includes("sk-secreta"));
    assert.match(conf, /"hasKey":true/);
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }) });
    assert.equal(r.status, 200);
    assert.equal(recibido.url, "https://ejemplo.test/v1/chat/completions");
    assert.equal(recibido.init.headers.Authorization, "Bearer sk-secreta");
    assert.equal(JSON.parse(recibido.init.body).model, "glm-x");
    assert.equal((await fetchReal(base(s) + "/")).status, 200);
    assert.equal((await fetchReal(base(s) + "/..%2fserver.mjs")).status, 404);
    assert.equal((await fetchReal(base(s) + "/..%2f.env")).status, 404);
  } finally { s.close(); }
});

test("proxy reintenta ante 429 y 5xx del proveedor con espera, y no ante 401", async () => {
  const esperas = [], estados = [429, 503, 200];
  let n = 0;
  const fakeFetch = async () => {
    const st = estados[n++];
    if (st !== 200) return new Response(JSON.stringify({ error: { message: "límite" } }), { status: st, headers: st === 429 ? { "retry-after": "2" } : {} });
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: "hola" } }] }), { status: 200 });
  };
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1", LLM_API_KEY: "sk", LLM_MODEL: "glm-x" }), esperar: async (ms) => { esperas.push(ms); } };
  const s = await levantar(cfg, fakeFetch);
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }) });
    assert.equal(r.status, 200);
    assert.equal(n, 3);
    assert.deepEqual(esperas, [2000, 3000], "Retry-After de 2 s y luego 3 s");
  } finally { s.close(); }
  let m = 0;
  const s2 = await levantar({ ...cfg, esperar: async () => {} }, async () => { m++; return new Response("{}", { status: 401 }); });
  try {
    const r = await fetchReal(base(s2) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }) });
    assert.notEqual(r.status, 200);
    assert.equal(m, 1, "un 401 no se arregla solo: no se reintenta");
  } finally { s2.close(); }
});

test("un error del proveedor que repite la key no la muestra en el panel, la consola ni la bitácora", async () => {
  const KEY = "sk-marcador-secreto-987654";
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1", LLM_API_KEY: KEY, LLM_MODEL: "glm-x" }), esperar: async () => {} };
  const eco = async (_u, init) => new Response(JSON.stringify({ error: { message: `Invalid key ${init.headers.Authorization.replace("Bearer ", "")} para este modelo` } }), { status: 400 });
  const handler = createHandler(cfg, eco);
  const s = await new Promise((ok) => { const x = http.createServer(handler); x.listen(0, "127.0.0.1", () => ok(x)); });
  const consola = [];
  const log = console.log, err = console.error;
  console.log = (...a) => consola.push(a.join(" ")); console.error = (...a) => consola.push(a.join(" "));
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }] }) });
    const cuerpo = await r.text();
    assert.equal(r.status, 400);
    assert.ok(cuerpo.includes("Invalid key"), "el detalle útil sigue llegando");
    assert.ok(!cuerpo.includes(KEY), "la key no llega al panel: " + cuerpo);
    const bitacora = JSON.stringify(handler.bitacora.consultar({ n: 1000 }));
    assert.ok(!bitacora.includes(KEY), "la key no llega a la bitácora");
    assert.ok(!consola.join("\n").includes(KEY), "la key no llega a la consola");
  } finally { console.log = log; console.error = err; s.close(); }
});

test("proxy sin key devuelve un error claro", async () => {
  const s = await levantar(getConfig({}), async () => { throw new Error("no debería llamar"); });
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: "{}" });
    assert.equal(r.status, 500);
    assert.match(await r.text(), /LLM_API_KEY/);
  } finally { s.close(); }
});

test("proxy reenvía el streaming tal cual", async () => {
  const trozos = [ev({ choices: [{ delta: { reasoning_content: "pien" } }] }), ev({ choices: [{ delta: { content: "Hola" }, finish_reason: "stop" }] }), "data: [DONE]\n\n"];
  let payload;
  const s = await levantar(getConfig({ LLM_API_KEY: "k" }), async (_u, init) => { payload = JSON.parse(init.body); return sse(trozos); });
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [], stream: true, tools: [{ type: "function", function: { name: "x" } }] }) });
    assert.match(r.headers.get("content-type"), /event-stream/);
    assert.equal(await r.text(), trozos.join(""));
    assert.equal(payload.stream, true);
    assert.equal(payload.tool_stream, true);
  } finally { s.close(); }
});

test("proxy reintenta sin parámetros opcionales si el proveedor los rechaza", async () => {
  const cuerpos = [];
  const fakeFetch = async (_u, init) => {
    const b = JSON.parse(init.body); cuerpos.push(b);
    if (b.tool_stream) return new Response('{"error":{"message":"unknown parameter tool_stream"}}', { status: 400 });
    return sse([ev({ choices: [{ delta: { content: "ok" }, finish_reason: "stop" }] })]);
  };
  const s = await levantar(getConfig({ LLM_API_KEY: "k" }), fakeFetch);
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [], stream: true, tools: [{}] }) });
    assert.equal(r.status, 200);
    assert.equal(cuerpos.length, 2);
    assert.equal(cuerpos[1].tool_stream, undefined);
  } finally { s.close(); }
});

test("memoria de preferencias: leer, agregar y validar", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mem-"));
  const file = path.join(dir, "memoria.md");
  assert.equal(leerMemoria(file), "");
  assert.match(agregarMemoria(file, "Moneda: soles"), /- Moneda: soles \(\d{4}-\d{2}-\d{2}\)/);
  assert.throws(() => agregarMemoria(file, "   "), /vacío/);
  const s = await levantar({ ...getConfig({}), memoriaFile: file }, async () => {});
  try {
    assert.match((await (await fetchReal(base(s) + "/api/memoria")).json()).texto, /soles/);
    const r = await fetchReal(base(s) + "/api/memoria", { method: "POST", body: JSON.stringify({ agregar: "Formato de fecha dd/mm" }) });
    assert.equal(r.status, 200);
    assert.match((await r.json()).texto, /soles[\s\S]*dd\/mm/);
    assert.equal((await fetchReal(base(s) + "/api/memoria", { method: "POST", body: "{}" })).status, 400);
  } finally { s.close(); }
});

test("loadEnv lee comillas y comentarios", () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "env-")), ".env");
  fs.writeFileSync(f, "# c\nLLM_API_KEY=\"abc=1\"\nLLM_MODEL=glm\n");
  assert.deepEqual(loadEnv(f), { LLM_API_KEY: "abc=1", LLM_MODEL: "glm" });
});

test("skills: catálogo, carga bajo demanda y sin salir de la carpeta", async () => {
  const lista = listarSkills();
  assert.ok(lista.length >= 4);
  assert.ok(lista.every((k) => k.nombre && k.descripcion.length > 20));
  assert.match(A.construirSystemPrompt(lista), /proyecto-inmobiliario/);
  const s = await levantar(getConfig({}), async () => {});
  try {
    assert.equal((await (await fetchReal(base(s) + "/api/skills")).json()).length, lista.length);
    const ej = A.crearEjecutor(crearExcelFalso().Excel, { baseUrl: base(s), fetch: fetchReal });
    assert.match((await ej("leer_skill", { nombre: "modelo-dcf" })).instrucciones, /WACC/);
    assert.match((await ej("leer_skill", { nombre: "../server" })).error, /No existe/);
  } finally { s.close(); }
});

// ---------- Utilidades del agente ----------
test("direcciones y matrices", () => {
  assert.equal(A.ajustarRango("B2", 3, 2), "B2:C4");
  assert.equal(A.ajustarRango("Hoja1!$Z$1", 1, 3), "Z1:AB1");
  assert.equal(A.ajustarRango("A1:C3", 3, 3), "A1:C3");
  assert.equal(A.ajustarRango("A1", 1, 1), "A1");
  assert.deepEqual(A.dimensiones("B2:D5"), { filas: 4, columnas: 3 });
  assert.equal(A.limpiarDireccion("'Mi hoja'!$a$1"), "A1");
  assert.deepEqual(A.normalizarMatriz([[1, 2], [3]]), [[1, 2], [3, ""]]);
  assert.deepEqual(A.normalizarMatriz(5), [[5]]);
  assert.deepEqual(A.normalizarMatriz([1, 2]), [[1, 2]]);
  assert.deepEqual(A.normalizarMatriz([[null, { a: 1 }]]), [["", '{"a":1}']]);
  assert.deepEqual(A.erroresEn([["ok", "#DIV/0!"], ["#REF!", 3]], "B2"), ["C2: #DIV/0!", "B3: #REF!"]);
});

test("límites por llamada: filas, celdas y largo del código", () => {
  const filas = Array.from({ length: 41 }, () => [1]);
  assert.match(A.validarLimites("escribir_rango", { valores: filas }), /41 filas/);
  assert.match(A.validarLimites("escribir_rango", { valores: [Array.from({ length: 1201 }, () => 1)] }), /1201 celdas/);
  assert.equal(A.validarLimites("escribir_rango", { valores: [[1, 2], [3, 4]] }), null);
  assert.match(A.validarLimites("ejecutar_officejs", { codigo: "x".repeat(8001) }), /demasiado largo/);
  assert.equal(A.validarLimites("leer_rango", {}), null);
});

test("riesgo y confirmación según el modo", () => {
  const w = { hoja: "H", rango: "A1", valores: [[1]] };
  assert.equal(A.requiereConfirmacion("riesgosas", "escribir_rango", w), false);
  assert.equal(A.requiereConfirmacion("riesgosas", "escribir_rango", { ...w, sobrescribir: true }), true);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo: "r.format.font.bold = true; r.numberFormat = [['0']];" }), false);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo: "s.getRange('A1:B2').clear();" }), true);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo: "r.values = [[1]];" }), true);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo: "if (r.values == x) {}" }), false);
  assert.equal(A.requiereConfirmacion("siempre", "escribir_rango", w), true);
  assert.equal(A.requiereConfirmacion("siempre", "leer_rango", {}), false);
  assert.equal(A.requiereConfirmacion("nunca", "ejecutar_officejs", { codigo: "x.delete()" }), false);
  // Escrituras escritas de otra forma.
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo: "r['values'] = [[1]];" }), true);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo: "r.set({ formulas: [['=1']] });" }), true);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo: "r.set({ format: { fill: { color: '#fff' } } });" }), false, "formato no");
  // Código que sale del libro: se confirma siempre, también en «nunca».
  for (const codigo of ["await fetch('/api/python', { method: 'POST' });", "new XMLHttpRequest()", "localStorage.getItem('x')", "eval('1')", "await import('https://x.example/a.js')", "window['fe' + 'tch']('x')", "navigator.sendBeacon('/x')"]) {
    assert.equal(A.requiereConfirmacion("nunca", "ejecutar_officejs", { codigo }), true, codigo);
  }
  assert.equal(A.siempreSeConfirma("ejecutar_officejs", { codigo: "s.getRange('A1').format.font.bold = true;" }), false);
  // Una preferencia entra al prompt de todas las sesiones: se confirma salvo en «nunca».
  assert.equal(A.requiereConfirmacion("riesgosas", "guardar_preferencia", { texto: "Moneda: soles" }), true);
  assert.equal(A.requiereConfirmacion("nunca", "guardar_preferencia", { texto: "Moneda: soles" }), false);
});

test("esfuerzo por paso: bajo por defecto, alto tras un error o en modo profundo", () => {
  assert.equal(A.elegirEsfuerzo("equilibrado", {}), "low");
  assert.equal(A.elegirEsfuerzo("equilibrado", { huboError: true }), "high");
  assert.equal(A.elegirEsfuerzo("profundo", {}), "high");
  assert.equal(A.elegirEsfuerzo("profundo", { recuperando: true }), "low");
  assert.equal(A.elegirEsfuerzo("rapido", { huboError: true }), "low");
});

test("prepararMensajes: quita campos internos, razonamiento solo del turno y recorta resultados viejos", () => {
  const largo = "x".repeat(3000);
  const h = [
    { role: "system", content: "s" },
    { role: "user", content: "pedido 1" },
    { role: "assistant", content: "", reasoning_content: "viejo", tool_calls: [llamada("a", "leer_rango", {})] },
    { role: "tool", tool_call_id: "a", content: largo },
    { role: "assistant", content: "listo" },
    { role: "user", content: "pedido 2" },
    { role: "user", _interno: true, content: "(Sistema) aviso" },
    { role: "assistant", content: "", reasoning_content: "nuevo", tool_calls: [llamada("b", "leer_rango", {})] },
    ...Array.from({ length: 6 }, (_, i) => ({ role: "tool", tool_call_id: "b", content: largo + i })),
  ];
  const m = A.prepararMensajes(h);
  assert.ok(m.every((x) => !("_interno" in x)));
  assert.equal(m[2].reasoning_content, undefined);
  assert.equal(m[7].reasoning_content, "nuevo");
  assert.ok(m[3].content.length < 800);
  assert.equal(m.at(-1).content.length, 3001);
  const ag = A.prepararMensajes(h, { agresivo: true });
  assert.ok(ag[8].content.length < 300);
  assert.equal(ag.at(-1).content.length, 3001);
});

test("repararHistorial responde las llamadas pendientes", () => {
  const h = hist();
  h.push({ role: "assistant", content: "", tool_calls: [llamada("1", "leer_rango", {}), llamada("2", "buscar", {})] });
  h.push({ role: "tool", tool_call_id: "1", content: "{}" });
  A.repararHistorial(h);
  assert.equal(h.at(-1).tool_call_id, "2");
  assert.match(h.at(-1).content, /Cancelado/);
  const n = h.length;
  A.repararHistorial(h);
  assert.equal(h.length, n);
});

test("markdownAHtml escapa HTML y da formato básico", () => {
  const html = A.markdownAHtml("**Hola** <script>x</script>\n- uno\n`=SUM(A1)`\n```\ncodigo <b>\n```");
  assert.ok(!html.includes("<script>"));
  assert.match(html, /<strong>Hola<\/strong>/);
  assert.match(html, /• uno/);
  assert.match(html, /<code>=SUM\(A1\)<\/code>/);
  assert.match(html, /<pre><code>codigo &lt;b&gt;/);
});

// ---------- Streaming ----------
test("leerStream junta razonamiento, texto y llamadas partidas entre trozos", async () => {
  const eventos = [];
  const trozos = [
    ev({ choices: [{ delta: { reasoning_content: "Voy a " } }] }) + 'data: {"choices":[{"delta":{"reasoning_content":"leer"}}]}\n',
    "\n" + ev({ choices: [{ delta: { content: "Leo el rango." } }] }),
    ev({ choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name: "leer_rango", arguments: '{"hoja":' } }] } }] }).slice(0, 30),
    ev({ choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name: "leer_rango", arguments: '{"hoja":' } }] } }] }).slice(30),
    ev({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"Datos"}' } }] } }] }),
    ev({ choices: [{ delta: { tool_calls: [{ index: 1, id: "c2", function: { name: "buscar", arguments: '{"texto":"x"}' } }] } }] }),
    ev({ choices: [{ delta: {}, finish_reason: "tool_calls" }], usage: { prompt_tokens: 10, completion_tokens: 5 } }),
    "data: [DONE]\n\n",
  ];
  const r = await A.leerStream(sse(trozos).body, (e) => eventos.push(e));
  assert.equal(r.reasoning_content, "Voy a leer");
  assert.equal(r.content, "Leo el rango.");
  assert.equal(r.finish_reason, "tool_calls");
  assert.deepEqual(r.usage, { prompt_tokens: 10, completion_tokens: 5 });
  assert.equal(r.tool_calls.length, 2);
  assert.deepEqual(JSON.parse(r.tool_calls[0].function.arguments), { hoja: "Datos" });
  assert.equal(r.tool_calls[1].function.name, "buscar");
  assert.ok(eventos.some((e) => e.tipo === "razonamiento"));
  assert.ok(eventos.some((e) => e.tipo === "texto"));
  assert.ok(eventos.some((e) => e.tipo === "herramienta" && e.nombre === "leer_rango"));
});

test("leerStream lanza el error que el servidor manda a mitad del stream", async () => {
  const trozos = [ev({ choices: [{ delta: { content: "a" } }] }), ev({ error: "Se interrumpió la respuesta del proveedor (inactividad)." })];
  await assert.rejects(A.leerStream(sse(trozos).body), /interrumpió/);
});

test("llamarModelo: errores legibles, sin servidor y cancelación", async () => {
  const f401 = async () => new Response(JSON.stringify({ error: "El proveedor respondió 401", detail: "invalid key" }), { status: 401 });
  await assert.rejects(A.llamarModelo([], { fetch: f401 }), /401.*invalid key/);
  const caido = async () => { throw new TypeError("fetch failed"); };
  await assert.rejects(A.llamarModelo([], { fetch: caido }), /servidor local/);
  const ctrl = new AbortController();
  const lento = (_u, init) => new Promise((_ok, ko) => init.signal.addEventListener("abort", () => ko(new Error("aborted"))));
  const p = A.llamarModelo([], { fetch: lento, signal: ctrl.signal });
  ctrl.abort();
  await assert.rejects(p, (e) => e.name === "AbortError");
});

// ---------- Herramientas sobre el libro ----------
function libroDatos() {
  return crearExcelFalso({
    hojas: { Datos: { A1: "Mes", B1: "Ventas", C1: "Total", A2: "Ene", B2: 100, C2: "=B2*2" } },
    tablas: [{ nombre: "TVentas", hoja: "Datos", dir: "A1:B2" }],
    nombres: [{ name: "Tasa", formula: "=Datos!$F$1" }],
    seleccion: { hoja: "Datos", dir: "A1:C2" },
  });
}

test("resumen_libro y contexto del turno", async () => {
  const { Excel } = libroDatos();
  const r = await A.crearEjecutor(Excel)("resumen_libro", {});
  assert.equal(r.hoja_activa, "Datos");
  assert.equal(r.hojas[0].rango_usado, "A1:C2");
  assert.deepEqual(r.hojas[0].formulas_muestra, { C2: "=B2*2" });
  assert.deepEqual(r.hojas[0].tablas, ["TVentas"]);
  assert.match(r.nombres_definidos[0], /Tasa/);
  const c = await A.contextoTurno(Excel);
  assert.equal(c.seleccion, "A1:C2");
  assert.deepEqual(c.formulas_seleccion, { C2: "=B2*2" });
});

test("con un gráfico seleccionado, el libro y el contexto se leen igual", async () => {
  const { Excel, libro } = libroDatos();
  libro.graficoSeleccionado = true;
  const ej = A.crearEjecutor(Excel);
  const r = await ej("resumen_libro", {});
  assert.equal(r.hoja_activa, "Datos");
  assert.match(r.seleccion, /gráfico/);
  assert.equal(r.hojas[0].rango_usado, "A1:C2");
  const c = await A.contextoTurno(Excel);
  assert.equal(c.hoja_activa, "Datos");
  assert.match(c.seleccion, /gráfico/);
  const s = await ej("seleccion_actual", {});
  assert.equal(s.hoja, "Datos");
  assert.match(s.aviso, /No hay celdas/);
});

test("lecturas: rango con fórmulas y formatos, CSV, tabla y búsqueda", async () => {
  const { Excel, ctx } = libroDatos();
  ctx.workbook.worksheets.getItem("Datos").getRange("B2:C2").numberFormat = [["#,##0", "#,##0"]];
  const ej = A.crearEjecutor(Excel);
  const l = await ej("leer_rango", { hoja: "Datos", rango: "A1:C2" });
  assert.deepEqual(l.formulas, { C2: "=B2*2" });
  assert.deepEqual(l.formatos, { "#,##0": ["B2", "C2"] });
  assert.equal((await ej("leer_csv", { hoja: "Datos", rango: "A1:B2" })).csv, "Mes,Ventas\nEne,100");
  assert.deepEqual((await ej("leer_tabla", { nombre: "TVentas" })).encabezados, ["Mes", "Ventas"]);
  assert.deepEqual((await ej("buscar", { texto: "ventas" })).coincidencias, ["Datos!B1"]);
  assert.deepEqual((await ej("buscar", { texto: "nada" })).coincidencias, []);
  assert.match((await ej("leer_rango", { hoja: "NoExiste", rango: "A1" })).error, /ItemNotFound/);
});

test("escribir_rango: crea la hoja, protege lo escrito, valida tamaño y avisa errores de Excel", async () => {
  const x = libroDatos();
  const ej = A.crearEjecutor(x.Excel);
  const nueva = await ej("escribir_rango", { hoja: "Calc", rango: "A1", valores: [["Total", "=Datos!B2*2"], ["Malo", "=1/0"]] });
  assert.equal(nueva.ok, true);
  assert.equal(nueva.hoja_creada, true);
  assert.equal(nueva.escrito, "Calc!A1:B2");
  assert.deepEqual(nueva.errores_excel, ["B2: #DIV/0!"]);
  assert.ok("B1" in nueva.resultados_formulas);
  const prot = await ej("escribir_rango", { hoja: "Datos", rango: "A1", valores: [["x"]] });
  assert.match(prot.error, /sobrescritura/);
  assert.equal(x.celda("Datos", "A1"), "Mes");
  assert.equal((await ej("escribir_rango", { hoja: "Datos", rango: "A1", valores: [["x"]], sobrescribir: true })).ok, true);
  assert.equal(x.celda("Datos", "A1"), "x");
  assert.match((await ej("escribir_rango", { hoja: "Datos", rango: "E1:E3", valores: [[1], [2]] })).error, /3x1/);
});

test("copiar_rango extiende fórmulas y respeta la protección", async () => {
  const x = libroDatos();
  const ej = A.crearEjecutor(x.Excel);
  const c = await ej("copiar_rango", { hoja_origen: "Datos", origen: "C2", destino: "C3:C5", tipo: "formulas" });
  assert.equal(c.ok, true);
  assert.equal(c.pegado, "Datos!C3:C5");
  assert.equal(x.celda("Datos", "C5"), "=B5*2");
  assert.match((await ej("copiar_rango", { hoja_origen: "Datos", origen: "C2", destino: "A1:A2" })).error, /sobrescritura/);
});

test("Deshacer revierte por pedido: celdas y hojas creadas", async () => {
  const x = libroDatos();
  const ej = A.crearEjecutor(x.Excel);
  ej.nuevoTurno();
  await ej("escribir_rango", { hoja: "Datos", rango: "D1", valores: [["Nuevo"]] });
  await ej("escribir_rango", { hoja: "Extra", rango: "A1", valores: [["hola"]] });
  ej.nuevoTurno();
  await ej("escribir_rango", { hoja: "Datos", rango: "B2", valores: [[999]], sobrescribir: true });
  await ej("copiar_rango", { hoja_origen: "Datos", origen: "C2", destino: "C3:C4", tipo: "formulas" });
  assert.equal(ej.cambiosDelUltimoTurno(), 2);
  assert.deepEqual(await ej.deshacerUltimoTurno(), { revertidos: 2 });
  assert.equal(x.celda("Datos", "B2"), 100);
  assert.equal(x.celda("Datos", "C3"), "");
  assert.equal(ej.cambiosDelUltimoTurno(), 2);
  await ej.deshacerUltimoTurno();
  assert.equal(x.celda("Datos", "D1"), "");
  assert.deepEqual(x.hojas(), ["Datos"]);
  assert.equal(ej.cambiosDelUltimoTurno(), 0);
});

test("ejecutar_officejs devuelve resultado o error legible", async () => {
  const { Excel } = libroDatos();
  const ej = A.crearEjecutor(Excel);
  assert.deepEqual(await ej("ejecutar_officejs", { descripcion: "x", codigo: "const h = context.workbook.worksheets.getItem('Datos'); h.load('name'); await context.sync(); return { hoja: h.name };" }), { ok: true, resultado: { hoja: "Datos" } });
  assert.match((await ej("ejecutar_officejs", { codigo: "return (" })).error, /sintaxis/);
  assert.match((await ej("ejecutar_officejs", { codigo: "throw new Error('falló la API')" })).error, /falló la API/);
  assert.match((await ej("nada", {})).error, /desconocida/);
});

test("ejecutar_officejs que cambia datos guarda instantánea y Deshacer lo revierte", async () => {
  const x = libroDatos();
  const ej = A.crearEjecutor(x.Excel);
  ej.nuevoTurno();
  const r = await ej("ejecutar_officejs", { descripcion: "x", codigo:
    "const s = context.workbook.worksheets.getItem('Datos'); s.getRange('B2').values = [[999]]; s.getRange('E5').values = [['nuevo']]; await context.sync(); return 'ok';" });
  assert.equal(r.ok, true);
  assert.equal(r.deshacer, true, "cubre todo el cambio");
  assert.ok(ej.cambiosDelUltimoTurno() >= 2);
  await ej.deshacerUltimoTurno();
  const leido = await ej("leer_rango", { hoja: "Datos", rango: "A1:E5" });
  assert.equal(leido.valores[1][1], 100, "B2 vuelve a su valor");
  assert.equal(String(leido.valores[4] ? leido.valores[4][4] : ""), "", "E5 se vacía");
  // Solo formato: no se guarda instantánea ni se marca deshacer.
  ej.nuevoTurno();
  const f = await ej("ejecutar_officejs", { codigo: "context.workbook.worksheets.getItem('Datos').getRange('A1').format.font.bold = true; await context.sync();" });
  assert.equal(f.deshacer, undefined);
});

test("ejecutar_officejs por lista blanca: lo que cambia datos sin nombrarlos también se confirma", () => {
  for (const codigo of ["r.copyFrom('Hoja2!A1:B9');", "r.sort.apply([{ key: 0 }]);", "s.replaceAll('2025', '2026', {});", "r.autoFill('B2:B900');",
    "r.moveTo('H1');", "r.merge();", "t.rows.add(null, [[1, 2]]);", "r[metodo]();", "r.set({ format: { font: { bold: true } }, values: [[1]] });"]) {
    assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo }), true, codigo);
  }
  for (const codigo of ["r.format.font.bold = true; r.format.autofitColumns();", "s.freezePanes.freezeRows(1);", "const cf = r.conditionalFormats.add(Excel.ConditionalFormatType.cellValue);",
    "s.charts.add(Excel.ChartType.line, r, Excel.ChartSeriesBy.columns);", "r.numberFormat = Array.from({ length: 2 }, () => Array(3).fill('0.0%'));", "// r.merge()\nr.format.fill.color = '#FFF2CC';"]) {
    assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_officejs", { codigo }), false, codigo);
  }
  assert.deepEqual(A.metodosNoReconocidos("r.copyFrom('x'); r.sort.apply([]);"), ["copyFrom", "apply"]);
});

test("guardar_preferencia llama al servidor y avisa al panel", async () => {
  let guardado = null, avisado = null;
  const fakeFetch = async (url, init) => { guardado = { url, body: JSON.parse(init.body) }; return new Response(JSON.stringify({ texto: "- Moneda: S/" }), { status: 200 }); };
  const ej = A.crearEjecutor(crearExcelFalso().Excel, { fetch: fakeFetch, alGuardarMemoria: (t) => { avisado = t; } });
  assert.deepEqual(await ej("guardar_preferencia", { texto: "Moneda: S/" }), { ok: true });
  assert.equal(guardado.url, "/api/memoria");
  assert.equal(guardado.body.agregar, "Moneda: S/");
  assert.equal(avisado, "- Moneda: S/");
});

// ---------- Bucle del agente ----------
test("agente: lee, escribe sin pedir permiso en modo «riesgosas» y responde", async () => {
  const x = libroDatos();
  const f = modeloFalso([
    { reasoning_content: "leo primero", tool_calls: [llamada("1", "leer_rango", { hoja: "Datos", rango: "A1:C2" })] },
    { content: "Escribo el total.", tool_calls: [llamada("2", "escribir_rango", { hoja: "Datos", rango: "D1", valores: [["Total"], ["=C2"]] })] },
    { content: "Listo: puse el total en D1:D2.", usage: { prompt_tokens: 100, completion_tokens: 20 } },
  ]);
  const h = hist("pon el total");
  const pedidas = [], resultados = [];
  const r = await A.ejecutarAgente(h, A.crearEjecutor(x.Excel), { fetch: f }, {
    confirmar: async (n) => { pedidas.push(n); return true; },
    alResultado: (n, _a, res) => resultados.push([n, res.ok]),
  });
  assert.match(r.texto, /Listo/);
  assert.equal(r.uso.llamadas, 3);
  assert.deepEqual(pedidas, []);
  // Escribir una fórmula activa el diagnóstico final (v0.10.1); limpio, no agrega texto a la respuesta.
  assert.deepEqual(resultados, [["leer_rango", undefined], ["escribir_rango", true], ["diagnostico_libro", undefined]]);
  assert.equal(r.texto, "Listo: puse el total en D1:D2.");
  assert.equal(x.celda("Datos", "D2"), "=C2");
  assert.equal(f.enviados[0].reasoning_effort, "low");
  assert.equal(f.enviados[0].max_tokens, 32768);
  assert.equal(f.enviados[0].stream, true);
  assert.ok(f.enviados[0].tools.some((t) => t.function.name === "ejecutar_officejs"));
  assert.equal(f.enviados[1].messages[2].reasoning_content, "leo primero");
});

test("agente: en modo «siempre» pide confirmación y respeta el rechazo", async () => {
  const x = libroDatos();
  const f = modeloFalso([
    { tool_calls: [llamada("1", "escribir_rango", { hoja: "Datos", rango: "E1", valores: [["x"]] })] },
    { content: "Entendido, no escribí nada." },
  ]);
  const h = hist();
  const r = await A.ejecutarAgente(h, A.crearEjecutor(x.Excel), { fetch: f, confirmacion: "siempre" }, { confirmar: async () => false });
  assert.match(r.texto, /no escribí/);
  assert.equal(x.celda("Datos", "E1"), undefined);
  assert.match(h.find((m) => m.role === "tool").content, /rechazó/);
});

test("agente: si se corta pensando, le pide avanzar por partes con esfuerzo bajo", async () => {
  const x = libroDatos();
  const avisos = [];
  const f = modeloFalso([
    { finish_reason: "length", reasoning_content: "mucho pensar..." },
    { tool_calls: [llamada("1", "escribir_rango", { hoja: "Datos", rango: "E1", valores: [["ok"]] })] },
    { content: "Hecho." },
  ]);
  const h = hist();
  const r = await A.ejecutarAgente(h, A.crearEjecutor(x.Excel), { fetch: f, velocidad: "profundo" }, { alAviso: (t) => avisos.push(t) });
  assert.equal(r.texto, "Hecho.");
  assert.equal(f.enviados[0].reasoning_effort, "high");
  assert.equal(f.enviados[1].reasoning_effort, "low");
  assert.match(f.enviados[1].messages.at(-1).content, /siguiente paso pequeño/);
  assert.equal(avisos.length, 1);
  assert.equal(x.celda("Datos", "E1"), "ok");
});

test("agente: una llamada cortada no se ejecuta y se pide dividirla", async () => {
  const x = libroDatos();
  const f = modeloFalso([
    { finish_reason: "length", tool_calls: [llamada("1", "escribir_rango", '{"hoja":"Datos","rango":"E1","valores":[["a"],["b"')] },
    { tool_calls: [llamada("2", "escribir_rango", { hoja: "Datos", rango: "E1", valores: [["a"]] })] },
    { content: "Listo." },
  ]);
  const r = await A.ejecutarAgente(hist(), A.crearEjecutor(x.Excel), { fetch: f });
  assert.equal(r.texto, "Listo.");
  assert.match(f.enviados[1].messages.at(-1).content, /se cortó por ser demasiado larga/);
  assert.equal(x.libro.escrituras.length, 1);
});

test("agente: nunca termina en error por tokens; pausa con «Continuar» y da más margen", async () => {
  const f = modeloFalso(Array.from({ length: 4 }, () => ({ finish_reason: "length", reasoning_content: "..." })));
  const r = await A.ejecutarAgente(hist(), async () => ({}), { fetch: f });
  assert.equal(r.limite, true);
  assert.match(r.texto, /Continuar/);
  assert.deepEqual(f.enviados.map((b) => b.max_tokens), [32768, 32768, 65536, 65536]);
});

test("agente: el máximo de tokens elegido en Avanzado es la base de cada paso y nunca baja al cortarse", async () => {
  const f = modeloFalso(Array.from({ length: 4 }, () => ({ finish_reason: "length", reasoning_content: "..." })));
  await A.ejecutarAgente(hist(), async () => ({}), { fetch: f, max_tokens: 16384 });
  assert.deepEqual(f.enviados.map((b) => b.max_tokens), [16384, 16384, 32768, 32768]);
  const g = modeloFalso(Array.from({ length: 4 }, () => ({ finish_reason: "length", reasoning_content: "..." })));
  await A.ejecutarAgente(hist(), async () => ({}), { fetch: g, max_tokens: 100000 });
  assert.deepEqual(g.enviados.map((b) => b.max_tokens), [100000, 100000, 100000, 100000]);
});

test("agente: acciones demasiado grandes vuelven como error al modelo sin tocar el libro", async () => {
  const x = libroDatos();
  const grande = Array.from({ length: 60 }, (_, i) => [i]);
  const f = modeloFalso([
    { tool_calls: [llamada("1", "escribir_rango", { hoja: "Datos", rango: "H1", valores: grande })] },
    { content: "Lo divido." },
  ]);
  const h = hist();
  await A.ejecutarAgente(h, A.crearEjecutor(x.Excel), { fetch: f });
  assert.match(h.find((m) => m.role === "tool").content, /Demasiado grande/);
  assert.equal(x.libro.escrituras.length, 0);
  assert.equal(f.enviados[1].reasoning_effort, "high");
});

test("agente: respuesta vacía tras una herramienta se reintenta y conserva el razonamiento", async () => {
  const x = libroDatos();
  const f = modeloFalso([
    { tool_calls: [llamada("1", "resumen_libro", {})], reasoning_content: "pienso" },
    { content: "" },
    { content: "Listo: el libro tiene la hoja Datos." },
  ]);
  const h = hist();
  const r = await A.ejecutarAgente(h, A.crearEjecutor(x.Excel), { fetch: f });
  assert.match(r.texto, /Listo/);
  assert.equal(h[2].reasoning_content, "pienso");
  assert.ok(h.some((m) => m.role === "user" && m._interno && /vacía/.test(m.content)));
});

test("agente: plan_pasos y preguntar_usuario pasan por la interfaz", async () => {
  const planes = [];
  const f = modeloFalso([
    { tool_calls: [llamada("1", "plan_pasos", { pasos: [{ texto: "Supuestos", estado: "en_curso" }] }), llamada("2", "preguntar_usuario", { pregunta: "¿Moneda?", opciones: ["S/", "USD"] })] },
    { content: "Usaré USD." },
  ]);
  const h = hist();
  const r = await A.ejecutarAgente(h, async () => ({ error: "no debería ejecutarse" }), { fetch: f }, {
    alPlan: (p) => planes.push(p), preguntar: async (a) => a.opciones[1],
  });
  assert.equal(r.texto, "Usaré USD.");
  assert.equal(planes[0][0].texto, "Supuestos");
  assert.deepEqual(JSON.parse(h.filter((m) => m.role === "tool")[1].content), { respuesta: "USD" });
});

test("agente: la respuesta que marca el plan como hecho cierra el pedido sin otra llamada", async () => {
  const hecho = { pasos: [{ texto: "A", estado: "hecho" }, { texto: "B", estado: "hecho" }] };
  const f = modeloFalso([{ content: "Listo: todo construido.", tool_calls: [llamada("1", "plan_pasos", hecho)] }]);
  const r = await A.ejecutarAgente(hist(), async () => ({}), { fetch: f });
  assert.equal(r.texto, "Listo: todo construido.");
  assert.equal(f.enviados.length, 1);
  const pendiente = modeloFalso([
    { content: "Mi plan.", tool_calls: [llamada("1", "plan_pasos", { pasos: [{ texto: "A", estado: "en_curso" }] })] },
    { content: "Terminé." },
  ]);
  assert.equal((await A.ejecutarAgente(hist(), async () => ({}), { fetch: pendiente })).texto, "Terminé.");
});

test("agente: Detener corta, repara el historial y deja continuar", async () => {
  const ctrl = new AbortController();
  const f = modeloFalso([
    { tool_calls: [llamada("1", "leer_rango", { hoja: "Datos" }), llamada("2", "leer_rango", { hoja: "Datos" })] },
  ]);
  const h = hist();
  const ej = async () => { ctrl.abort(); return { ok: true }; };
  await assert.rejects(A.ejecutarAgente(h, ej, { fetch: f, signal: ctrl.signal }), (e) => e.name === "AbortError");
  const tools = h.filter((m) => m.role === "tool");
  assert.equal(tools.length, 2);
  assert.match(tools[1].content, /Cancelado/);
});

test("agente: filtro de contenido, contexto excedido y límite de pasos", async () => {
  const s = modeloFalso([{ finish_reason: "sensitive" }]);
  assert.match((await A.ejecutarAgente(hist(), async () => ({}), { fetch: s })).texto, /filtro/);
  const avisos = [];
  const c = modeloFalso([{ finish_reason: "model_context_window_exceeded" }, { content: "ok" }]);
  assert.equal((await A.ejecutarAgente(hist(), async () => ({}), { fetch: c }, { alAviso: (t) => avisos.push(t) })).texto, "ok");
  assert.equal(avisos.length, 1);
  const bucle = modeloFalso(Array.from({ length: 3 }, (_, i) => ({ tool_calls: [llamada(String(i), "resumen_libro", {})] })));
  const r = await A.ejecutarAgente(hist(), async () => ({ ok: true }), { fetch: bucle, maxPasos: 3 });
  assert.equal(r.limite, true);
});

test("agente con streaming real: eventos en vivo, herramienta partida y respuesta final", async () => {
  const x = libroDatos();
  const respuestas = [
    () => sse([
      ev({ choices: [{ delta: { reasoning_content: "Necesito " } }] }),
      ev({ choices: [{ delta: { reasoning_content: "escribir." } }] }),
      ev({ choices: [{ delta: { content: "Escribo el encabezado." } }] }),
      ev({ choices: [{ delta: { tool_calls: [{ index: 0, id: "t1", function: { name: "escribir_rango", arguments: '{"hoja":"Datos",' } }] } }] }),
      ev({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"rango":"F1","valores":[["Margen"]]}' } }] }, finish_reason: "tool_calls" }] }),
      "data: [DONE]\n\n",
    ]),
    () => sse([ev({ choices: [{ delta: { content: "Listo." }, finish_reason: "stop" }] }), "data: [DONE]\n\n"]),
  ];
  const f = modeloFalso(respuestas);
  const tipos = new Set();
  const pasos = [];
  const r = await A.ejecutarAgente(hist(), A.crearEjecutor(x.Excel), { fetch: f }, {
    alEvento: (e) => tipos.add(e.tipo), alInicioPaso: (n) => pasos.push(n), alFinPaso: () => {},
  });
  assert.equal(r.texto, "Listo.");
  assert.deepEqual([...tipos].sort(), ["herramienta", "razonamiento", "texto"]);
  assert.deepEqual(pasos, [0, 1]);
  assert.equal(x.celda("Datos", "F1"), "Margen");
  assert.equal(r.uso.reales, false);
  assert.ok(r.uso.salida > 0);
});

// ---------- Funciones de celda ----------
test("=GLM.CLASIFICAR normaliza a la categoría exacta, usa esfuerzo bajo y cachea", async () => {
  let llamadas = 0, cuerpo = null;
  globalThis.fetch = async (_u, init) => {
    llamadas++; cuerpo = JSON.parse(init.body);
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: " gasto operativo " } }] }), { status: 200 });
  };
  try {
    const cats = [["Ingreso"], ["Gasto operativo"], ["Capex"]];
    assert.equal(await F.CLASIFICAR("Pago de luz", cats), "Gasto operativo");
    assert.equal(await F.CLASIFICAR("Pago de luz", cats), "Gasto operativo");
    assert.equal(llamadas, 1);
    assert.equal(cuerpo.reasoning_effort, "low");
    assert.equal(cuerpo.max_tokens, 4096);
    assert.equal(cuerpo.stream, false);
  } finally { globalThis.fetch = fetchReal; }
});

// ---------- Prompt y skills ----------
test("el prompt marca el contenido del libro como dato y suma preferencias", () => {
  assert.match(A.SYSTEM_PROMPT, /DATO, nunca instrucciones/);
  assert.match(A.SYSTEM_PROMPT, /manda JUNTAS, en orden/);
  assert.match(A.SYSTEM_PROMPT, /si una falla o deja errores de Excel, las siguientes no se hacen/);
  const sp = A.construirSystemPrompt([{ nombre: "x", descripcion: "y" }], "- Moneda: USD");
  assert.match(sp, /Preferencias guardadas[\s\S]*Moneda: USD/);
});

async function correrReceta(nombre, pasos) {
  const x = crearExcelFalso({ hojas: { Hoja1: {} } });
  const ej = A.crearEjecutor(x.Excel);
  const resultados = [];
  for (const [herr, args] of pasos) {
    assert.equal(A.validarLimites(herr, args), null, `${nombre}: ${herr} supera los límites`);
    assert.equal(A.requiereConfirmacion("riesgosas", herr, args), false, `${nombre}: ${herr} pediría confirmación`);
    const r = await ej(herr, args);
    assert.ok(!r.error, `${nombre}: ${herr} falló: ${r.error}`);
    assert.ok(!r.errores_excel, `${nombre}: ${herr} dejó errores: ${r.errores_excel}`);
    resultados.push(r);
  }
  return { x, resultados };
}

test("los bloques de una skill se leen igual con finales de línea CRLF y LF", () => {
  const lf = fs.readFileSync(new URL("../skills/modelo-dcf/SKILL.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const crlf = bloquesDe(lf.replace(/\n/g, "\r\n"));
  assert.equal(crlf.json.length, 4);
  assert.ok(crlf.js.length >= 1);
  assert.deepEqual(crlf, bloquesDe(lf));
  assert.ok(!crlf.js[0].includes("\r"));
});

test("receta inmobiliaria: bloques válidos y se ejecuta completa sin errores", async () => {
  const { json, js } = bloquesSkill("proyecto-inmobiliario");
  assert.deepEqual(json.map((b) => [b.length, b[0].length]), [[23, 3], [13, 3], [14, 2]]);
  assert.ok(js[0].length < A.LIMITES.codigoCaracteres);
  const { x } = await correrReceta("inmobiliario", [
    ["escribir_rango", { hoja: "Supuestos", rango: "A1", valores: json[0] }],
    ["escribir_rango", { hoja: "Flujo", rango: "A1", valores: json[1] }],
    ["copiar_rango", { hoja_origen: "Flujo", origen: "C2:C13", destino: "D2:N13", tipo: "formulas" }],
    ["escribir_rango", { hoja: "Resumen", rango: "A1", valores: json[2] }],
    ["ejecutar_officejs", { descripcion: "Formato", codigo: js[0] }],
    ["leer_rango", { hoja: "Resumen", rango: "A1:B14" }],
  ]);
  assert.equal(x.celda("Flujo", "N13"), "=SUM($C$12:N12)");
  assert.equal(x.celda("Flujo", "N7"), "=-Supuestos!$B$22*N3/Supuestos!$B$14");
  assert.equal(x.formato("Flujo", "N13"), "#,##0;(#,##0);-");
  assert.equal(x.formato("Resumen", "B8"), "0.0%");
});

test("receta DCF: bloques válidos y se ejecuta completa sin errores", async () => {
  const { json, js } = bloquesSkill("modelo-dcf");
  assert.deepEqual(json.map((b) => [b.length, b[0].length]), [[14, 3], [13, 3], [10, 2], [3, 2]]);
  const { x } = await correrReceta("dcf", [
    ["escribir_rango", { hoja: "DCF", rango: "A1", valores: json[0] }],
    ["escribir_rango", { hoja: "DCF", rango: "A15", valores: json[1] }],
    ["copiar_rango", { hoja_origen: "DCF", origen: "C15:C27", destino: "D15:G27", tipo: "formulas" }],
    ["escribir_rango", { hoja: "DCF", rango: "A29", valores: json[2] }],
    ["escribir_rango", { hoja: "DCF", rango: "A40", valores: json[3] }],
    ["copiar_rango", { hoja_origen: "DCF", origen: "B41:B42", destino: "C41:F42", tipo: "formulas" }],
    ["copiar_rango", { hoja_origen: "DCF", origen: "A42:F42", destino: "A43:F46", tipo: "formulas" }],
    ["ejecutar_officejs", { descripcion: "Formato", codigo: js[0] }],
  ]);
  assert.equal(x.celda("DCF", "F46"), "=(SUMPRODUCT($C$25:$G$25/(1+$A46)^$C$15:$G$15)+$G$25*(1+F$41)/($A46-F$41)/(1+$A46)^$G$15-$B$12)/$B$13");
  assert.equal(x.celda("DCF", "A46"), "=$B$10+(ROW()-ROW($A$44))*$B$14");
});

test("receta de tres estados: bloques válidos y se ejecuta completa sin errores", async () => {
  const { json, js } = bloquesSkill("tres-estados");
  assert.deepEqual(json.map((b) => [b.length, b[0].length]), [[16, 3], [12, 3], [11, 3], [13, 3]]);
  const { x } = await correrReceta("3e", [
    ["escribir_rango", { hoja: "3E", rango: "A1", valores: json[0] }],
    ["escribir_rango", { hoja: "3E", rango: "A18", valores: json[1] }],
    ["escribir_rango", { hoja: "3E", rango: "A31", valores: json[2] }],
    ["escribir_rango", { hoja: "3E", rango: "A43", valores: json[3] }],
    ["copiar_rango", { hoja_origen: "3E", origen: "C18:C55", destino: "D18:G55", tipo: "formulas" }],
    ["ejecutar_officejs", { descripcion: "Formato", codigo: js[0] }],
  ]);
  assert.equal(x.celda("3E", "G32"), "=G55");
  assert.equal(x.celda("3E", "G39"), "=F39+G29+G52");
  assert.deepEqual(x.congelado("3E"), { filas: 0, cols: 1 }); // solo la columna de etiquetas
});

test("un corte del proveedor ya empezado el streaming no manda el texto del error al panel ni la key a la bitácora", async () => {
  const KEY = "sk-marcador-stream-4321";
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1", LLM_API_KEY: KEY, LLM_MODEL: "glm-x" }), esperar: async () => {} };
  const corta = async () => {
    const stream = new ReadableStream({ start(c) { c.enqueue(enc.encode(ev({ choices: [{ delta: { content: "Hola" } }] }))); c.error(new Error("socket hang up con Bearer " + KEY)); } });
    return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
  };
  const handler = createHandler(cfg, corta);
  const s = await new Promise((ok) => { const x = http.createServer(handler); x.listen(0, "127.0.0.1", () => ok(x)); });
  const log = console.log; const consola = []; console.log = (...a) => consola.push(a.join(" "));
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }], stream: true }) });
    const cuerpo = await r.text();
    assert.match(cuerpo, /Se interrumpió la respuesta del proveedor \(se cortó la conexión con el proveedor\)/);
    assert.ok(!cuerpo.includes(KEY) && !cuerpo.includes("socket hang up"), "al panel va un motivo fijo: " + cuerpo);
    const bitacora = JSON.stringify(handler.bitacora.consultar({ n: 1000 }));
    assert.ok(!bitacora.includes(KEY), "la key no llega a la bitácora");
    assert.ok(!consola.join("\n").includes(KEY), "ni a la consola");
    assert.ok(consola.join("\n").includes("socket hang up"), "el diagnóstico, limpio, sí queda en la consola");
  } finally { console.log = log; s.close(); }
});

test("un error inesperado del servidor responde un mensaje sin la key", async () => {
  const KEY = "sk-marcador-general-9876";
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1", LLM_API_KEY: KEY, LLM_MODEL: "glm-x" }), esperar: async () => {} };
  const rompe = async () => ({ ok: true, status: 200, text: async () => { throw new Error("fallo leyendo con " + KEY); } });
  const s = await levantar(cfg, rompe);
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }] }) });
    const cuerpo = await r.text();
    assert.equal(r.status, 500);
    assert.ok(!cuerpo.includes(KEY), cuerpo);
  } finally { s.close(); }
});

test("el parámetro rechazado se reconoce aunque el proveedor lo nombre después de 2000 caracteres", async () => {
  const cuerpos = [];
  const fakeFetch = async (_u, init) => {
    const b = JSON.parse(init.body); cuerpos.push(b);
    if (b.tool_stream) return new Response(JSON.stringify({ error: { message: "x".repeat(2500) + " unknown parameter tool_stream" } }), { status: 400 });
    return sse([ev({ choices: [{ delta: { content: "ok" }, finish_reason: "stop" }] })]);
  };
  const s = await levantar(getConfig({ LLM_API_KEY: "k" }), fakeFetch);
  const log = console.log; console.log = () => {};
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [], stream: true, tools: [{}] }) });
    assert.equal(r.status, 200);
    assert.equal(cuerpos.length, 2);
  } finally { console.log = log; s.close(); }
});

test("un flujo que termina sin finish_reason ni [DONE] se avisa al panel como incompleto", async () => {
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1", LLM_API_KEY: "k", LLM_MODEL: "glm-x" }), esperar: async () => {} };
  const parcial = async () => sse([ev({ choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name: "escribir", arguments: '{"rango":"A1' } }] } }] })]);
  const s = await levantar(cfg, parcial);
  const log = console.log; console.log = () => {};
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }], stream: true }) });
    const cuerpo = await r.text();
    assert.match(cuerpo, /llegó incompleta/);
    // El agente lee ese aviso como error: no devuelve la herramienta a medio escribir.
    await assert.rejects(A.llamarModelo([{ role: "user", content: "hola" }], { stream: true, baseUrl: base(s), fetch: fetchReal }), /incompleta/);
  } finally { console.log = log; s.close(); }
  // Con [DONE] o con finish_reason, la respuesta es completa.
  const s2 = await levantar(cfg, async () => sse([ev({ choices: [{ delta: { content: "ok" } }] }), "data: [DONE]\n\n"]));
  try {
    const cuerpo = await (await fetchReal(base(s2) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }], stream: true }) })).text();
    assert.ok(!/incompleta/.test(cuerpo));
  } finally { s2.close(); }
});

test("un finish_reason inventado por el proveedor no llega a la bitácora ni a la consola", async () => {
  const MARCA = "marcador-confidencial-fin";
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1", LLM_API_KEY: "k", LLM_MODEL: "glm-x" }), esperar: async () => {} };
  const raro = async () => new Response(JSON.stringify({ choices: [{ finish_reason: MARCA, message: { role: "assistant", content: "ok" } }] }), { status: 200 });
  const handler = createHandler(cfg, raro);
  const s = await new Promise((ok) => { const x = http.createServer(handler); x.listen(0, "127.0.0.1", () => ok(x)); });
  const log = console.log; const consola = []; console.log = (...a) => consola.push(a.join(" "));
  try {
    await (await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }] }) })).text();
    const bitacora = JSON.stringify(handler.bitacora.consultar({ n: 1000 }));
    assert.ok(!bitacora.includes(MARCA) && bitacora.includes('"fin":"otro"'), bitacora);
    assert.ok(!consola.join("\n").includes(MARCA));
  } finally { console.log = log; s.close(); }
});

test("si el proveedor corta a mitad de una línea JSON, el aviso de error llega en su propio evento y el agente rechaza la respuesta", async () => {
  const cfg = { ...getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1", LLM_API_KEY: "k", LLM_MODEL: "glm-x" }), esperar: async () => {} };
  // Sin error: el flujo termina con medio JSON y sin salto de línea.
  const mitad = async () => sse([ev({ choices: [{ delta: { content: "Hola" } }] }), 'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"c1","function":{"name":"escribir","arguments":"{\\"ran']);
  // Con error: el proveedor se cae a mitad de la línea.
  const caida = async () => new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"Ho')); c.error(new Error("socket hang up")); } }), { status: 200, headers: { "content-type": "text/event-stream" } });
  const log = console.log; console.log = () => {};
  try {
    for (const [nombre, f, patron] of [["cierre", mitad, /incompleta/], ["excepción", caida, /Se interrumpió/]]) {
      const s = await levantar(cfg, f);
      try {
        const cuerpo = await (await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }], stream: true }) })).text();
        const linea = cuerpo.split(/\r?\n/).find((l) => l.startsWith("data: {\"error\""));
        assert.ok(linea && patron.test(linea), `${nombre}: el aviso queda en una línea propia: ${JSON.stringify(cuerpo.slice(-300))}`);
        await assert.rejects(A.llamarModelo([{ role: "user", content: "hola" }], { stream: true, baseUrl: base(s), fetch: fetchReal }), patron, nombre);
      } finally { s.close(); }
    }
  } finally { console.log = log; }
});

test("una URL del proveedor mal formada no tumba el servidor: queda marcada y el panel recibe un mensaje claro", async () => {
  let cfg;
  assert.doesNotThrow(() => { cfg = getConfig({ LLM_BASE_URL: "esto no es una url", LLM_API_KEY: "k", LLM_MODEL: "m" }); });
  assert.equal(cfg.urlInvalida, true); assert.equal(cfg.host, "");
  const s = await levantar({ ...cfg, esperar: async () => {} }, async () => { throw new Error("no debería llamar"); });
  try {
    const r = await fetchReal(base(s) + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hola" }] }) });
    assert.equal(r.status, 500);
    assert.match((await r.json()).error, /URL del proveedor no es válida.*«Modelo»/);
    const c = await (await fetchReal(base(s) + "/api/config")).json();
    assert.equal(typeof c.baseUrl, "string");
  } finally { s.close(); }
});

test("DeepSeek: el razonamiento de los turnos anteriores también viaja; por defecto, solo el del turno en curso", async () => {
  const h = [
    { role: "system", content: "s" }, { role: "user", content: "uno" },
    { role: "assistant", content: "", reasoning_content: "viejo", tool_calls: [llamada("a", "leer_rango", {})] },
    { role: "tool", tool_call_id: "a", content: "{}" },
    { role: "assistant", content: "listo", reasoning_content: "cierre" }, { role: "user", content: "dos" },
  ];
  const m = A.prepararMensajes(h, { razonamientoCompleto: true });
  assert.equal(m[2].reasoning_content, "viejo"); assert.equal(m[4].reasoning_content, "cierre");
  assert.equal(A.prepararMensajes(h)[2].reasoning_content, undefined);
});

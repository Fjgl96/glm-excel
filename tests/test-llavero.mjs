// La key fuera del .env: el panel la guarda en el llavero (cifrada con DPAPI en Windows) y al arrancar se mueve la
// que quedó en el .env. Se prueba con un llavero en una carpeta temporal y sin cifrado (el de DPAPI se prueba en
// yupana-core, en Windows).
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHandler, getConfig, loadEnv, prepararConfig, entornoExcel, proteccionDelLlavero } from "../server.mjs";
import { crearLlavero, protectorDelSistema, keyPara } from "../core/llavero-node.mjs";

const fetchReal = globalThis.fetch;
const tmp = (p = "yupana-llave-") => fs.mkdtempSync(path.join(os.tmpdir(), p));
const levantar = (cfg, f) => new Promise((ok) => { const s = http.createServer(createHandler(cfg, f)); s.listen(0, "127.0.0.1", () => ok(s)); });
const base = (s) => `http://127.0.0.1:${s.address().port}`;
const post = (url, body) => fetchReal(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const llaveroNuevo = () => crearLlavero({ carpeta: tmp("yupana-config-"), protector: protectorDelSistema("linux") });
const cerrar = (s) => new Promise((ok) => s.close(ok));

test("POST /api/config guarda la key en el llavero, no en el .env, y la usa en caliente", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "# mío\nLLM_API_KEY=\n");
  const llavero = llaveroNuevo();
  let auth;
  const fakeFetch = async (url, init) => { auth = init.headers.Authorization; return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: "hola" } }] }), { status: 200 }); };
  const cfg = { ...getConfig({}), envFile, llavero };
  const s = await levantar(cfg, fakeFetch);
  try {
    const r = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-secreta" });
    const j = await r.text();
    assert.equal(r.status, 200, j);
    assert.ok(!j.includes("sk-secreta"));
    assert.equal(JSON.parse(j).keyProtegida, true);
    assert.equal(loadEnv(envFile).LLM_API_KEY, "", "el .env queda sin key");
    assert.equal(loadEnv(envFile).LLM_BASE_URL, "https://api.deepseek.com/v1");
    assert.equal(llavero.leer().apiKey, "sk-secreta");
    assert.equal(cfg.apiKey, "sk-secreta");
    const c = await (await fetchReal(base(s) + "/api/config")).json();
    assert.equal(c.hasKey, true);
    assert.equal(c.keyProtegida, true);
    await post(base(s) + "/api/chat", { messages: [{ role: "user", content: "hola" }], stream: false });
    assert.equal(auth, "Bearer sk-secreta");
    // Cambiar solo el modelo, con el campo de key vacío: la key guardada sigue valiendo.
    const r2 = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-reasoner" });
    assert.equal(r2.status, 200);
    assert.equal(cfg.apiKey, "sk-secreta");
    assert.equal(loadEnv(envFile).LLM_API_KEY, "");
  } finally { await cerrar(s); }
});

test("POST /api/config: si el cifrado falla no guarda nada, ni en el .env, y lo dice sin mostrar la key", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_BASE_URL=https://api.z.ai/api/paas/v4\nLLM_API_KEY=\n");
  const antes = fs.readFileSync(envFile, "utf8");
  const llavero = { archivo: "/no/existe/key.json", tipo: "dpapi", respaldo: () => null, restaurar: () => {}, guardar: ({ apiKey }) => { throw new Error("PowerShell no respondió con " + apiKey); }, leer: () => null };
  const cfg = { ...getConfig({}), envFile, llavero };
  const s = await levantar(cfg, async () => new Response("{}", { status: 200 }));
  try {
    const r = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-secreta" });
    const j = await r.text();
    assert.equal(r.status, 500, j);
    assert.ok(!j.includes("sk-secreta"), "el aviso no trae la key");
    assert.match(JSON.parse(j).error, /No guardé nada/);
    assert.equal(fs.readFileSync(envFile, "utf8"), antes, "el .env queda como estaba: la key no cae en texto plano");
    assert.equal(cfg.baseUrl, "https://api.z.ai/api/paas/v4", "la configuración activa no cambia");
  } finally { await cerrar(s); }
});

test("POST /api/config: si el .env no se puede escribir, el llavero vuelve a como estaba", async () => {
  const envFile = path.join(tmp(), "no-existe", ".env");
  const llavero = llaveroNuevo();
  llavero.guardar({ baseUrl: "https://api.z.ai/api/paas/v4", apiKey: "sk-anterior" });
  const cfg = { ...getConfig({}), envFile, llavero };
  const s = await levantar(cfg, async () => new Response("{}", { status: 200 }));
  try {
    const r = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-nueva" });
    const j = await r.text();
    assert.equal(r.status, 500, j);
    assert.match(JSON.parse(j).error, /No cambié nada/);
    assert.ok(!j.includes("sk-nueva"));
    assert.equal(keyPara(llavero, "https://api.z.ai").apiKey, "sk-anterior");
    assert.equal(keyPara(llavero, "https://api.deepseek.com").apiKey, "");
  } finally { await cerrar(s); }
});

test("POST /api/config: una LLM_BASE_URL del entorno de otro proveedor hace volver atrás todo, con 409", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_BASE_URL=https://api.z.ai/api/paas/v4\nLLM_API_KEY=\n");
  const antes = fs.readFileSync(envFile, "utf8");
  const llavero = llaveroNuevo();
  llavero.guardar({ baseUrl: "https://api.z.ai/api/paas/v4", apiKey: "sk-anterior" });
  const cfg = { ...getConfig(entornoExcel(d, {}, llavero)), envFile, llavero };
  assert.equal(cfg.apiKey, "sk-anterior");
  const previo = process.env.LLM_BASE_URL;
  process.env.LLM_BASE_URL = "https://openrouter.ai/api/v1";
  const s = await levantar(cfg, async () => new Response("{}", { status: 200 }));
  try {
    const r = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-nueva" });
    const j = await r.text();
    assert.equal(r.status, 409, j);
    assert.match(JSON.parse(j).error, /configuración anterior sigue igual/);
    assert.equal(fs.readFileSync(envFile, "utf8"), antes);
    assert.equal(keyPara(llavero, "https://api.z.ai").apiKey, "sk-anterior");
    assert.equal(cfg.apiKey, "sk-anterior", "la configuración activa no cambia");
  } finally {
    if (previo === undefined) delete process.env.LLM_BASE_URL; else process.env.LLM_BASE_URL = previo;
    await cerrar(s);
  }
});

test("GET /api/config dice cómo guarda la key esta PC, para que el panel lo diga con esas palabras", async () => {
  const cfg = { ...getConfig({}), llavero: llaveroNuevo() };
  const s = await levantar(cfg, async () => new Response("{}", { status: 200 }));
  try {
    const c = await (await fetchReal(base(s) + "/api/config")).json();
    assert.equal(c.proteccionKey, "archivo");
  } finally { await cerrar(s); }
  assert.equal(proteccionDelLlavero({ llavero: null }), "");
  assert.equal(proteccionDelLlavero({ llavero: { archivo: "x", tipo: "dpapi" } }), "dpapi");
});

test("prepararConfig mueve la key del .env al llavero al arrancar y la configuración sigue igual", () => {
  const raiz = tmp();
  fs.writeFileSync(path.join(raiz, ".env"), "LLM_BASE_URL=https://api.deepseek.com/v1\nLLM_API_KEY=sk-plana\nLLM_MODEL=deepseek-chat\n");
  const llavero = llaveroNuevo();
  const lineas = [];
  const cfg = prepararConfig({ raiz, llavero, log: (m) => lineas.push(m) });
  assert.equal(cfg.apiKey, "sk-plana");
  assert.equal(cfg.keyProtegida, true);
  assert.equal(cfg.model, "deepseek-chat");
  assert.ok(!fs.readFileSync(path.join(raiz, ".env"), "utf8").includes("sk-plana"));
  assert.ok(lineas.some((l) => /la pasé del \.env/.test(l) && !l.includes("sk-plana")));
  // Una segunda vez no hay nada que mover y no dice nada.
  lineas.length = 0;
  assert.equal(prepararConfig({ raiz, llavero, log: (m) => lineas.push(m) }).apiKey, "sk-plana");
  assert.deepEqual(lineas, []);
});

test("sin llavero (pruebas, o carpeta de configuración ausente) todo sigue como antes con el .env", () => {
  const raiz = tmp();
  fs.writeFileSync(path.join(raiz, ".env"), "LLM_API_KEY=sk-plana\n");
  const cfg = getConfig(entornoExcel(raiz, {}, null));
  assert.equal(cfg.apiKey, "sk-plana");
  assert.equal(cfg.keyProtegida, false);
  const sin = crearLlavero({ carpeta: "", protector: protectorDelSistema("linux") });
  assert.equal(prepararConfig({ raiz, llavero: sin, log: () => {} }).apiKey, "sk-plana");
  assert.ok(fs.readFileSync(path.join(raiz, ".env"), "utf8").includes("sk-plana"));
});

test("prepararConfig: si la migración falla, la ventana lo dice sin mostrar la key y el .env queda igual", () => {
  const raiz = tmp();
  fs.writeFileSync(path.join(raiz, ".env"), "LLM_BASE_URL=https://api.deepseek.com/v1\nLLM_API_KEY=sk-plana-secreta\n");
  const llavero = { archivo: "/x/key.json", tipo: "dpapi", guardar: ({ apiKey }) => { throw new Error("DPAPI falló con " + apiKey); }, leer: () => null };
  const lineas = [];
  const cfg = prepararConfig({ raiz, llavero, log: (m) => lineas.push(m) });
  assert.equal(cfg.apiKey, "sk-plana-secreta");
  assert.ok(lineas.some((l) => /La key sigue en el \.env/.test(l)));
  assert.ok(lineas.every((l) => !l.includes("sk-plana-secreta")), lineas.join(" | "));
});

test("arrancar: un error al leer la configuración no se confunde con un certificado dañado", async () => {
  const { arrancar } = await import("../server.mjs");
  const raiz = tmp();
  fs.mkdirSync(path.join(raiz, ".env"));
  const r = await arrancar({ raiz, certs: null, crearServidor: () => { throw new Error("no debería llegar aquí"); }, log: () => {} });
  assert.match(r.error, /No pude leer la configuración de Excel/);
  assert.ok(!/certificado/.test(r.error));
});

test("prepararConfig: .env de solo lectura al migrar, el llavero anterior sigue y Excel arranca con la key del .env", () => {
  const raiz = tmp();
  const archivoEnv = path.join(raiz, ".env");
  const textoEnv = "LLM_BASE_URL=https://api.deepseek.com/v1\nLLM_API_KEY=sk-vieja-del-env\nLLM_MODEL=deepseek-chat\n";
  fs.writeFileSync(archivoEnv, textoEnv);
  const llavero = llaveroNuevo();
  llavero.guardar({ baseUrl: "https://api.z.ai/api/paas/v4", apiKey: "sk-anterior-cifrada" });
  const antes = fs.readFileSync(llavero.archivo, "utf8");
  const lineas = [];
  const renombrar = fs.renameSync;
  fs.renameSync = (de, a) => { if (a === archivoEnv) { const e = new Error("EPERM: operation not permitted"); e.code = "EPERM"; throw e; } return renombrar(de, a); };
  let cfg;
  try { cfg = prepararConfig({ raiz, llavero, log: (m) => lineas.push(m) }); } finally { fs.renameSync = renombrar; }
  assert.equal(fs.readFileSync(llavero.archivo, "utf8"), antes, "el llavero queda como estaba");
  assert.equal(fs.readFileSync(archivoEnv, "utf8"), textoEnv);
  assert.deepEqual(fs.readdirSync(raiz).filter((f) => f.endsWith(".tmp")), []);
  assert.equal(cfg.apiKey, "sk-vieja-del-env", "la configuración anterior sigue funcionando");
  assert.equal(cfg.keyProtegida, false, "y el panel sabrá que la key de ahora no está cifrada");
  assert.ok(lineas.some((l) => /No pude quitar la key del \.env/.test(l)), lineas.join(" | "));
  assert.ok(lineas.every((l) => !l.includes("sk-vieja-del-env")));
});

test("POST /api/config avisa al lanzador (alGuardarConfig) solo cuando se guardó", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_API_KEY=\n");
  const cfg = { ...getConfig({}), envFile, llavero: llaveroNuevo() };
  const handler = createHandler(cfg, async () => new Response("{}", { status: 200 }));
  let avisos = 0;
  handler.alGuardarConfig = () => { avisos++; };
  const s = await new Promise((ok) => { const x = http.createServer(handler); x.listen(0, "127.0.0.1", () => ok(x)); });
  try {
    const mal = await post(base(s) + "/api/config", { baseUrl: "no es url", model: "m", apiKey: "sk-x" });
    assert.notEqual(mal.status, 200);
    const bien = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-nueva" });
    assert.equal(bien.status, 200, await bien.text());
    await new Promise((r) => setImmediate(r));
    assert.equal(avisos, 1);
  } finally { await cerrar(s); }
});

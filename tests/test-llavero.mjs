// La key fuera del .env: el panel la guarda en el llavero (cifrada con DPAPI en Windows) y al arrancar se mueve la
// que quedó en el .env. Se prueba con un llavero en una carpeta temporal y sin cifrado (el de DPAPI se prueba en
// yupana-core, en Windows).
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHandler, getConfig, loadEnv, prepararConfig, entornoExcel } from "../server.mjs";
import { crearLlavero, protectorDelSistema } from "../core/llavero-node.mjs";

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

test("POST /api/config: si el llavero falla, la key queda en el .env y se avisa sin mostrarla", async () => {
  const d = tmp();
  const envFile = path.join(d, ".env");
  fs.writeFileSync(envFile, "LLM_API_KEY=\n");
  const llavero = { archivo: "/no/existe/key.json", guardar: ({ apiKey }) => { throw new Error("PowerShell no respondió con " + apiKey); }, leer: () => null };
  const cfg = { ...getConfig({}), envFile, llavero };
  const s = await levantar(cfg, async () => new Response("{}", { status: 200 }));
  try {
    const r = await post(base(s) + "/api/config", { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", apiKey: "sk-secreta" });
    const j = await r.text();
    assert.equal(r.status, 200, j);
    assert.ok(!j.includes("sk-secreta"), "el aviso no trae la key");
    assert.match(JSON.parse(j).aviso, /quedó en el archivo \.env/);
    assert.equal(loadEnv(envFile).LLM_API_KEY, "sk-secreta");
    assert.equal(cfg.keyProtegida, false);
  } finally { await cerrar(s); }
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

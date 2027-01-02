// Lanzador único (yupana.mjs): Excel, Word y PowerPoint en un proceso, cada uno en su puerto. Se prueba con
// apps falsas en una carpeta temporal: una app que falta, que falla o que es vieja no tumba a las demás.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { arrancarYupana, buscarApp, revisarApp, nodeAlcanza, describirEstado, APPS, CONTRATO_ARRANQUE } from "../yupana.mjs";
import { arrancar, getConfig } from "../server.mjs";

const silencio = () => {};
const excelOk = async () => ({ server: { fake: true } });
const PKG = (name, extra = { yupana: { arranque: 1 } }) => JSON.stringify({ name, version: "9.9.9", ...extra });

// apps: { "glm-word": codigo | { codigo, pkg } }. Por defecto, package.json con el nombre y el contrato 1.
function carpetaCon(apps, { dentro = {} } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "yupana-"));
  const raiz = path.join(base, "glm-excel");
  fs.mkdirSync(raiz);
  const poner = (dir, carpeta, v) => {
    const { codigo, pkg } = typeof v === "string" ? { codigo: v, pkg: PKG(carpeta) } : v;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "server.mjs"), codigo);
    if (pkg !== null) fs.writeFileSync(path.join(dir, "package.json"), pkg);
  };
  for (const [carpeta, v] of Object.entries(apps)) poner(path.join(base, carpeta), carpeta, v);
  for (const [carpeta, v] of Object.entries(dentro)) poner(path.join(raiz, carpeta), carpeta, v);
  return raiz;
}
const OK = "export async function arrancar() { return { server: 'x' }; }";

test("revisarApp: nombre y contrato de arranque, leídos del package.json sin importar el módulo", () => {
  const raiz = carpetaCon({
    "glm-word": { codigo: "throw new Error('no me importes')", pkg: PKG("glm-word") },
    "glm-ppt": { codigo: OK, pkg: PKG("glm-ppt", {}) },
  });
  assert.equal(revisarApp(path.join(raiz, "..", "glm-word"), "glm-word").ok, true);
  assert.deepEqual(revisarApp(path.join(raiz, "..", "glm-ppt"), "glm-ppt"), { ok: false, motivo: "sin_arranque", version: "9.9.9" });
  const otra = carpetaCon({ "glm-word": { codigo: OK, pkg: PKG("otra-cosa") } });
  assert.equal(revisarApp(path.join(otra, "..", "glm-word"), "glm-word").motivo, "otra_app");
  const rara = carpetaCon({ "glm-word": { codigo: OK, pkg: PKG("glm-word", { yupana: { arranque: 2 } }) } });
  assert.equal(revisarApp(path.join(rara, "..", "glm-word"), "glm-word").motivo, "contrato_distinto");
  const sinPkg = carpetaCon({ "glm-word": { codigo: OK, pkg: null } });
  assert.equal(revisarApp(path.join(sinPkg, "..", "glm-word"), "glm-word"), null);
  assert.equal(CONTRATO_ARRANQUE, 1);
});

test("buscarApp: la hermana si cumple el contrato; si no, la de dentro de glm-excel", () => {
  const raiz = carpetaCon({ "glm-word": { codigo: OK, pkg: PKG("glm-word", {}) } }, { dentro: { "glm-word": OK } });
  assert.equal(buscarApp("glm-word", raiz).archivo, path.join(raiz, "glm-word", "server.mjs"));
  const solo = carpetaCon({ "glm-word": OK });
  assert.equal(buscarApp("glm-word", solo).archivo, path.join(solo, "..", "glm-word", "server.mjs"));
  const vieja = carpetaCon({ "glm-word": { codigo: OK, pkg: PKG("glm-word", {}) } });
  assert.equal(buscarApp("glm-word", vieja).motivo, "sin_arranque");
  assert.equal(buscarApp("glm-otro", vieja), null);
});

test("nodeAlcanza compara versiones por partes", () => {
  assert.equal(nodeAlcanza("20.6.0", "20.6"), true);
  assert.equal(nodeAlcanza("20.10.1", "20.6"), true);
  assert.equal(nodeAlcanza("20.5.9", "20.6"), false);
  assert.equal(nodeAlcanza("18.20.0", "20.6"), false);
  assert.equal(nodeAlcanza("22.0.0", "20.6"), true);
});

test("arrancarYupana: abre las que hay y sigue si una falla", async () => {
  const raiz = carpetaCon({
    "glm-word": "export async function arrancar({ log }) { log('word ok'); return { server: 'w' }; }",
    "glm-ppt": "export async function arrancar() { return { error: 'falta la key' }; }",
  });
  const lineas = [];
  const r = await arrancarYupana({ raiz, excel: excelOk, versionNode: "22.0.0", log: (m) => lineas.push(m) });
  assert.equal(r.apps.Word.estado, "listo");
  assert.equal(r.apps.PowerPoint.estado, "error");
  assert.equal(r.apps.PowerPoint.error, "falta la key");
  assert.ok(lineas.includes("word ok"));
});

test("arrancarYupana: al guardar la key en el panel de Excel, reintenta las que no arrancaron por falta de key", async () => {
  // La app falsa falla hasta que aparece la marca (la «key»); Word ya estaba abierto y no se vuelve a arrancar.
  const marca = path.join(os.tmpdir(), `yupana-key-${process.pid}-${Date.now()}`);
  const raiz = carpetaCon({
    "glm-word": "let n = 0; export async function arrancar() { n++; if (n > 1) throw new Error('Word no debía reabrirse'); return { server: 'w' }; }",
    "glm-ppt": `import fs from "node:fs"; export async function arrancar() { return fs.existsSync(${JSON.stringify(marca)}) ? { server: 'p' } : { error: 'Falta la configuración del proveedor.' }; }`,
  });
  const handler = {};
  const lineas = [];
  const r = await arrancarYupana({ raiz, excel: async () => ({ server: { fake: true }, handler }), versionNode: "22.0.0", log: (m) => lineas.push(m) });
  assert.equal(r.apps.PowerPoint.estado, "error");
  assert.equal(typeof handler.alGuardarConfig, "function", "el servidor de Excel avisa al lanzador al guardar");
  await handler.alGuardarConfig();
  assert.equal(r.apps.PowerPoint.estado, "error", "sin key sigue igual");
  fs.writeFileSync(marca, "x");
  try {
    await Promise.all([handler.alGuardarConfig(), handler.alGuardarConfig()]);
    assert.equal(r.apps.PowerPoint.estado, "listo");
    assert.equal(r.apps.Word.estado, "listo");
    assert.ok(lineas.includes("PowerPoint: abierto, con la configuración que guardaste."));
  } finally { fs.rmSync(marca, { force: true }); }
});

test("arrancarYupana: una app que falta, una vieja (sin importarla), otra app y Node viejo", async () => {
  const raiz = carpetaCon({
    "glm-word": { codigo: "throw new Error('no debí importarme')", pkg: PKG("glm-word", {}) },
    "glm-ppt": { codigo: "throw new Error('no debí importarme')", pkg: PKG("otra-app") },
  });
  const r = await arrancarYupana({ raiz, excel: excelOk, versionNode: "22.0.0", log: silencio });
  assert.equal(r.apps.Word.estado, "sin_arranque");
  assert.equal(r.apps.PowerPoint.estado, "otra_app");
  const falta = await arrancarYupana({ raiz: carpetaCon({ "glm-word": OK }), excel: excelOk, versionNode: "18.20.0", log: silencio });
  assert.equal(falta.apps.Word.estado, "node_viejo");
  assert.equal(falta.apps.PowerPoint.estado, "falta");
});

test("arrancarYupana: una app que lanza al importar o al arrancar no tumba el lanzador", async () => {
  const raiz = carpetaCon({ "glm-word": "throw new Error('roto');", "glm-ppt": "export async function arrancar() { throw new Error('también roto'); }" });
  const r = await arrancarYupana({ raiz, excel: excelOk, versionNode: "22.0.0", log: silencio });
  assert.equal(r.apps.Word.estado, "error");
  assert.match(r.apps.Word.error, /roto/);
  assert.equal(r.apps.PowerPoint.estado, "error");
});

test("arrancarYupana: una app que se cuelga no deja esperando a la otra, y si abre tarde se avisa", async () => {
  const raiz = carpetaCon({
    "glm-word": "export async function arrancar() { await new Promise((ok) => setTimeout(ok, 300)); return { server: 'tarde' }; }",
    "glm-ppt": OK,
  });
  const lineas = [];
  const t0 = Date.now();
  const r = await arrancarYupana({ raiz, excel: excelOk, versionNode: "22.0.0", log: (m) => lineas.push(m), esperaMs: 100 });
  assert.ok(Date.now() - t0 < 280, "no esperó a Word");
  assert.equal(r.apps.Word.estado, "tiempo");
  assert.equal(r.apps.PowerPoint.estado, "listo");
  await new Promise((ok) => setTimeout(ok, 350));
  assert.ok(lineas.some((l) => /Word: abierto \(tardó más de lo normal\)/.test(l)));
});

test("arrancarYupana: si Excel no arranca o lanza, no abre las demás", async () => {
  let importadas = 0;
  const importar = async () => { importadas++; return {}; };
  const r = await arrancarYupana({ excel: async () => ({ error: "puerto ocupado" }), importar, log: silencio });
  assert.equal(r.excel.error, "puerto ocupado");
  const r2 = await arrancarYupana({ excel: async () => { throw new Error("certificado roto"); }, importar, log: silencio });
  assert.match(r2.excel.error, /certificado roto/);
  assert.equal(importadas, 0);
});

test("describirEstado: una línea clara por cada estado, también si falta la app", () => {
  assert.match(describirEstado("Word", { estado: "falta" }), /no está instalado junto a Excel \(carpeta glm-word\)/);
  assert.match(describirEstado("PowerPoint", { estado: "falta" }), /carpeta glm-ppt/);
  assert.match(describirEstado("Word", { estado: "error", error: "El puerto 3012 ya está en uso" }), /no arrancó\. El puerto 3012/);
  assert.match(describirEstado("Word", { estado: "sin_arranque", version: "0.1.1" }), /versión anterior \(v0\.1\.1\)/);
  assert.match(describirEstado("Word", { estado: "tiempo" }), /no terminó de arrancar/);
  assert.match(describirEstado("Word", { estado: "listo" }), /abierto/);
});

test("arrancar de Excel: escucha, y un puerto ocupado vuelve como mensaje sin cerrar el proceso", async () => {
  const cfg = getConfig({ LLM_BASE_URL: "https://prov.test/v1", LLM_MODEL: "m", LLM_API_KEY: "k", PORT: "0", LOGS_DIR: "", TRABAJO_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "yupana-trabajo-")) });
  const uno = await arrancar({ cfg, certs: null, crearServidor: (h) => http.createServer(h), log: silencio });
  assert.ok(uno.server, uno.error);
  const puerto = uno.server.address().port;
  const dos = await arrancar({ cfg: { ...cfg, port: puerto }, certs: null, crearServidor: (h) => http.createServer(h), log: silencio });
  assert.match(dos.error, /ya está en uso/);
  await new Promise((ok) => uno.server.close(ok));
  assert.deepEqual(APPS.map((a) => a.carpeta), ["glm-word", "glm-ppt"]);
});

test("arrancar de Excel: un puerto inválido o un certificado dañado vuelven como mensaje, sin excepción", async () => {
  const cfg = getConfig({ LLM_BASE_URL: "https://prov.test/v1", LLM_MODEL: "m", LLM_API_KEY: "k", LOGS_DIR: "", TRABAJO_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "yupana-trabajo-")) });
  const puerto = await arrancar({ cfg: { ...cfg, port: 99999 }, certs: null, log: silencio });
  assert.match(puerto.error, /puerto 99999/);
  const cert = await arrancar({ cfg: { ...cfg, port: 0 }, certs: { key: "malo", cert: "malo" }, log: silencio });
  assert.match(cert.error, /certificado dañado/);
});

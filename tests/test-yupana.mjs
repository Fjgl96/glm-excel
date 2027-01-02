// Lanzador único (yupana.mjs): Excel, Word y PowerPoint en un proceso, cada uno en su puerto. Se prueba con
// apps falsas en una carpeta temporal: una app que falta, que falla o que es vieja no tumba a las demás.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { arrancarYupana, buscarApp, nodeAlcanza, APPS } from "../yupana.mjs";
import { arrancar, getConfig } from "../server.mjs";

const silencio = () => {};
const excelOk = async () => ({ server: { fake: true } });

function carpetaCon(apps) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "yupana-"));
  const raiz = path.join(base, "glm-excel");
  fs.mkdirSync(raiz);
  for (const [carpeta, codigo] of Object.entries(apps)) {
    fs.mkdirSync(path.join(base, carpeta));
    fs.writeFileSync(path.join(base, carpeta, "server.mjs"), codigo);
  }
  return raiz;
}

test("buscarApp: carpeta hermana primero, luego dentro de glm-excel", () => {
  const raiz = "/x/glm-excel";
  const hay = new Set([path.join("/x", "glm-word", "server.mjs"), path.join(raiz, "glm-ppt", "server.mjs")]);
  assert.equal(buscarApp("glm-word", raiz, (f) => hay.has(f)), path.join("/x", "glm-word", "server.mjs"));
  assert.equal(buscarApp("glm-ppt", raiz, (f) => hay.has(f)), path.join(raiz, "glm-ppt", "server.mjs"));
  assert.equal(buscarApp("glm-otro", raiz, (f) => hay.has(f)), null);
});

test("nodeAlcanza compara versiones por partes", () => {
  assert.equal(nodeAlcanza("20.6.0", "20.6"), true);
  assert.equal(nodeAlcanza("20.10.1", "20.6"), true);
  assert.equal(nodeAlcanza("20.5.9", "20.6"), false);
  assert.equal(nodeAlcanza("18.20.0", "20.6"), false);
  assert.equal(nodeAlcanza("22.0.0", "20.6"), true);
});

test("arrancarYupana: abre las que hay, avisa de las que faltan y sigue si una falla", async () => {
  const raiz = carpetaCon({
    "glm-word": "export async function arrancar({ log }) { log('word ok'); return { server: 'w' }; }",
    "glm-ppt": "export async function arrancar() { return { error: 'falta la key' }; }",
  });
  const lineas = [];
  const r = await arrancarYupana({ raiz, excel: excelOk, versionNode: "22.0.0", log: (m) => lineas.push(m) });
  assert.equal(r.apps.Word.estado, "listo");
  assert.equal(r.apps.PowerPoint.estado, "error");
  assert.ok(lineas.includes("word ok"));
  assert.ok(lineas.some((l) => /PowerPoint no arrancó: falta la key/.test(l)));
});

test("arrancarYupana: una app que falta, una vieja y Node viejo", async () => {
  const raiz = carpetaCon({ "glm-word": "export const VERSION = '0.1';" });
  const r = await arrancarYupana({ raiz, excel: excelOk, versionNode: "22.0.0", log: silencio });
  assert.equal(r.apps.Word.estado, "sin_arranque");
  assert.equal(r.apps.PowerPoint.estado, "falta");
  const r2 = await arrancarYupana({ raiz, excel: excelOk, versionNode: "18.20.0", log: silencio });
  assert.equal(r2.apps.Word.estado, "node_viejo");
});

test("arrancarYupana: una app que lanza una excepción al importar no tumba el lanzador", async () => {
  const raiz = carpetaCon({ "glm-word": "throw new Error('roto');", "glm-ppt": "export async function arrancar() { return { server: 'p' }; }" });
  const r = await arrancarYupana({ raiz, excel: excelOk, versionNode: "22.0.0", log: silencio });
  assert.equal(r.apps.Word.estado, "error");
  assert.equal(r.apps.PowerPoint.estado, "listo");
});

test("arrancarYupana: si Excel no arranca, no abre las demás", async () => {
  let importadas = 0;
  const r = await arrancarYupana({ excel: async () => ({ error: "puerto ocupado" }), importar: async () => { importadas++; return {}; }, log: silencio });
  assert.equal(r.excel.error, "puerto ocupado");
  assert.equal(importadas, 0);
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

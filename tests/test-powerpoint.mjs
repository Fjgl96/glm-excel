// Prueba de punta a punta con el repositorio hermano: este servidor real, el servidor de GLM para PowerPoint
// y su panel simulado. Si ../glm-ppt no está o aún no tiene el relevo con Excel, se omite.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHandler, getConfig } from "../server.mjs";

const require = createRequire(import.meta.url);
const A = require("../src/agent.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HERMANO = path.resolve(ROOT, "..", "glm-ppt");
const servidorPpt = path.join(HERMANO, "server.mjs");
const conRelevo = fs.existsSync(servidorPpt) && fs.readFileSync(servidorPpt, "utf8").includes("/api/excel/pedidos");

const PAQUETE = {
  version: 1, libro: "Modelo.xlsx", corte: "2028-12-31", pendientes: ["Conciliar la deuda."],
  metricas: [{ id: "margen", nombre: "Margen operativo", periodo: "2028", escenario: "Base", unidad: "%", valor: 25.75, fuente: "Resultados!C4" }],
};

test("el paquete llega de Excel al panel de PowerPoint real para revisión", { skip: !conRelevo && "glm-ppt con el relevo de Excel no está en ../glm-ppt", timeout: 20_000 }, async () => {
  const ppt = await import(pathToFileURL(servidorPpt).href);
  const { panelSimulado } = await import(pathToFileURL(path.join(HERMANO, "tests", "panel-falso.mjs")).href);
  // Se escucha en «localhost» (no en 127.0.0.1) porque la prueba llama a http://localhost: en Node 18 ese nombre
  // puede resolver primero a ::1, y el servidor tiene que estar donde fetch lo busca.
  const s = await new Promise((ok) => { const x = http.createServer(createHandler({ ...getConfig({}), relevo: { esperaMs: 300 } }, async () => {})); x.listen(0, "localhost", () => ok(x)); });
  const base = `http://localhost:${s.address().port}`;
  try {
    // El servidor de PowerPoint habla con este servidor como lo hará en el equipo: de servidor a servidor.
    const excel = async (ruta, { method = "GET", body, signal } = {}) => {
      const r = await fetch(base + ruta, { method, signal, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
      let datos = null; try { datos = await r.json(); } catch { /* sin JSON */ }
      return { status: r.status, datos };
    };
    const hp = ppt.createHandler({ ...ppt.getConfig({}), excel });
    const alPpt = async (url, init = {}) => {
      const req = Object.assign(Readable.from(init.body ? [init.body] : []), { url, method: init.method || "GET", headers: { host: "localhost:3011", ...(init.method === "POST" ? { origin: ppt.ORIGEN } : {}) } });
      let status, contenido;
      await hp(req, { writeHead(c) { status = c; }, setHeader() {}, end(t) { contenido = t; }, on() {} });
      return { ok: status === 200, status, json: async () => JSON.parse(contenido) };
    };
    const panel = panelSimulado({ excel: alPpt });
    panel.el("preview").hidden = true;
    panel.el("preview-deck").hidden = true;
    let paneles = [];
    for (let i = 0; i < 50 && !paneles.length; i++) { await new Promise((r) => setTimeout(r, 20)); paneles = (await (await fetch(base + "/api/paneles")).json()).paneles; }
    assert.deepEqual(paneles.map((p) => p.app), ["powerpoint"]);

    const r = await A.enviarPaqueteAPowerPoint(PAQUETE, { panelId: "x1", libro: "Modelo.xlsx", fetch: (u, i) => fetch(base + u, i) });
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.match(r.estado, /No se insertó nada/);
    assert.match(panel.el("status").textContent, /Lleg(?:ó|aron) .*de Excel.*nada se inserta sin tu revisión/);
    assert.match(panel.el("recibido-texto").textContent, /Modelo\.xlsx · corte 2028-12-31 · 1 cifra/);
    assert.equal(panel.diapositivas.length, 0);
  } finally { s.closeAllConnections(); s.close(); }
});

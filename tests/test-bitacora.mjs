// Bitácora del servidor de Excel: eventos del servidor y del panel, sin secretos ni textos del usuario.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHandler, getConfig, limpiarLogsViejos } from "../server.mjs";
import { leerLogs } from "../bitacora.mjs";
import { resumir } from "../scripts/ver-logs.mjs";

test("llamada al modelo, eventos del panel y consulta /api/logs", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "glm-excel-logs-"));
  const prov = async () => new Response(JSON.stringify({ choices: [{ message: { content: "OK" }, finish_reason: "stop" }], usage: { prompt_tokens: 10, completion_tokens: 2 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  const cfg = { ...getConfig({ LLM_API_KEY: "k-secreta", LLM_MODEL: "glm-prueba" }), logsDir: dir };
  const s = await new Promise((ok) => { const x = http.createServer(createHandler(cfg, prov)); x.listen(0, "127.0.0.1", () => ok(x)); });
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const r = await fetch(base + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "texto privado" }], stream: false }) });
    assert.equal(r.status, 200);
    const p = await (await fetch(base + "/api/log", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventos: [{ tipo: "turno", modo: "chat", ok: true, pasos: 3, pedido: "texto privado" }, { tipo: "herramienta", nombre: "dar_formato", ok: false, error: "InvalidArgument" }] }) })).json();
    assert.equal(p.registrados, 2);
    const ev = leerLogs(dir);
    assert.deepEqual(ev.map((e) => `${e.origen}:${e.tipo}`), ["servidor:llamada_modelo", "panel:turno", "panel:herramienta"]);
    assert.equal(ev[0].tokens_entrada, 10);
    const todo = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("");
    assert.ok(!todo.includes("k-secreta") && !todo.includes("texto privado"));
    const l = await (await fetch(base + "/api/logs?origen=panel")).json();
    assert.equal(l.eventos.length, 2);
    assert.equal(resumir(ev).herramientas[0].fallas, 1);
    assert.equal((await fetch(base + "/api/logs", { headers: { Origin: "https://otra-pagina.com" } })).status, 403);
  } finally { s.close(); }
});

test("resumen distingue bloqueos de prueba y estados de llamadas fallidas", () => {
  const eventos = [
    { tipo: "bloqueado", nivel: "aviso", de_prueba: true },
    { tipo: "bloqueado", nivel: "aviso" },
    { tipo: "llamada_modelo", nivel: "info", status: 200 },
    { tipo: "llamada_modelo", nivel: "error", status: 500 }
  ].map(e => ({ ...e, app: "glm-ppt", ts: "2026-12-06T12:00:00Z" }));
  const r = resumir(eventos);
  assert.equal(r.apps["glm-ppt"].avisos, 1);
  assert.equal(r.apps["glm-ppt"].de_prueba, 1);
  assert.equal(r.modelo["glm-ppt"].errores, 1);
  assert.deepEqual(r.modelo["glm-ppt"].status_error, [500]);
  assert.equal(r.errores.length, 2);
  assert.equal(r.apps["glm-ppt"].errores, 1);
  assert.ok(r.senales.some(s => s.includes("500") && !s.includes("200")));
});


test('e2e exige Playwright y explica su ausencia', async () => {
  const { cargarPlaywright } = await import('../scripts/requisitos-e2e.mjs');
  assert.throws(() => cargarPlaywright(() => { throw Error('MODULE_NOT_FOUND'); }), /Playwright.*Chromium/);
  const modulo = { chromium: {} };
  assert.equal(cargarPlaywright(() => modulo), modulo);
});

test("LOG_DIAS borra solo los logs de Excel más antiguos que el límite", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "glm-excel-logs-dias-"));
  for (const f of ["glm-excel-2026-11-01.jsonl", "glm-excel-2026-12-06.jsonl", "glm-ppt-2026-11-01.jsonl", "notas.txt"]) fs.writeFileSync(path.join(dir, f), "{}\n");
  assert.equal(limpiarLogsViejos(dir, 30, new Date(2026, 11, 7)), 1);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["glm-excel-2026-12-06.jsonl", "glm-ppt-2026-11-01.jsonl", "notas.txt"]);
  assert.equal(limpiarLogsViejos(dir, 0, new Date(2026, 11, 7)), 0);
  assert.equal(getConfig({ LOG_DIAS: "30" }).logDias, 30);
  assert.equal(getConfig({}).logDias, 0);
});

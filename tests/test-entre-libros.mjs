// Trabajo entre libros: un panel lee y escribe en otro libro abierto a través del servidor local.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import { createHandler, getConfig, crearRelevo } from "../server.mjs";

const require = createRequire(import.meta.url);
const A = require("../src/agent.js");
const { crearExcelFalso } = require("./excel-falso.js");

async function servidor(relevo) {
  const s = await new Promise((ok) => { const x = http.createServer(createHandler({ ...getConfig({}), relevo }, async () => {})); x.listen(0, "127.0.0.1", () => ok(x)); });
  return { s, base: `http://127.0.0.1:${s.address().port}` };
}

// Dos paneles: «Costos» (donde habla el usuario) y «Ventas 2027» (el otro libro, con su puente atendiendo).
async function dosPaneles(relevo) {
  const { s, base } = await servidor(relevo);
  const costos = crearExcelFalso({ nombre: "Costos.xlsx", hojas: { Modelo: { A1: "Ventas", B1: "" } } });
  const ventas = crearExcelFalso({ nombre: "Ventas 2027.xlsx", hojas: { Resumen: { A1: "Mes", B1: "Ventas", A2: "ene", B2: 120, A3: "feb", B3: 135 } } });
  const ejB = A.crearEjecutor(ventas.Excel, { baseUrl: base, panelId: "pB", libro: "Ventas 2027.xlsx" });
  const avisos = [];
  const puente = A.crearPuente({ id: "pB", baseUrl: base, libro: () => A.nombreLibro(ventas.Excel), ejecutar: ejB, alPedido: (p, r) => avisos.push([p.libro_origen, p.herramienta, !r.error]), pausa: () => new Promise((r) => setTimeout(r, 20)) });
  await puente.registrar();
  puente.iniciar();
  const ejA = A.crearEjecutor(costos.Excel, { baseUrl: base, panelId: "pA", libro: "Costos.xlsx" });
  await fetch(base + "/api/paneles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "pA", libro: "Costos.xlsx" }) });
  return { s, base, costos, ventas, ejA, ejB, puente, avisos, cerrar: () => { puente.detener(); s.closeAllConnections?.(); s.close(); } };
}

test("libros_abiertos lista los otros paneles, no el propio, con el nombre real del libro", async () => {
  const x = await dosPaneles();
  try {
    const r = await x.ejA("libros_abiertos", {});
    assert.equal(r.este_libro, "Costos.xlsx");
    assert.deepEqual(r.otros.map((o) => o.libro), ["Ventas 2027.xlsx"]);
  } finally { x.cerrar(); }
});

test("leer en otro libro y escribir el dato en este (nombre aproximado del libro)", async () => {
  const x = await dosPaneles();
  try {
    const r = await x.ejA("en_otro_libro", { libro: "ventas 2027", herramienta: "leer_rango", argumentos: { hoja: "Resumen", rango: "A1:B3" } });
    assert.equal(r.libro, "Ventas 2027.xlsx");
    assert.deepEqual(r.valores, [["Mes", "Ventas"], ["ene", 120], ["feb", 135]]);
    assert.deepEqual(x.avisos[0], ["Costos.xlsx", "leer_rango", true]);
  } finally { x.cerrar(); }
});

test("escribir en otro libro: se valida en ambos lados, se confirma y se puede deshacer allí", async () => {
  const x = await dosPaneles();
  try {
    const args = { libro: "Ventas 2027.xlsx", herramienta: "escribir_rango", argumentos: { hoja: "Resumen", rango: "C1:C2", valores: [["Fuente"], ["Costos.xlsx"]] } };
    assert.equal(A.requiereConfirmacion("riesgosas", "en_otro_libro", args), true);
    assert.equal(A.requiereConfirmacion("nunca", "en_otro_libro", args), false);
    assert.equal(A.requiereConfirmacion("riesgosas", "en_otro_libro", { ...args, herramienta: "leer_rango" }), false);
    const r = await x.ejA("en_otro_libro", args);
    assert.ok(!r.error, JSON.stringify(r));
    assert.equal(x.ventas.celda("Resumen", "C2"), "Costos.xlsx");
    assert.equal(x.costos.celda("Resumen", "C2"), undefined);
    assert.equal(x.ejB.cambiosDelUltimoTurno(), 1);
    // Fórmula en español: la rechaza validarLimites antes de pedir confirmación…
    assert.match(A.validarLimites("en_otro_libro", { ...args, argumentos: { hoja: "Resumen", rango: "D1", valores: [["=SUMA(B2:B3)"]] } }), /SUM/);
    // …y el panel receptor también, aunque el pedido llegue directo al servidor.
    const directo = await (await fetch(x.base + "/api/paneles/pB/pedidos", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origen: "pA", herramienta: "escribir_rango", argumentos: { hoja: "Resumen", rango: "D1", valores: [["=SUMA(B2:B3)"]] } }) })).json();
    assert.match(directo.error, /SUM/);
    assert.equal(x.ventas.celda("Resumen", "D1"), undefined);
  } finally { x.cerrar(); }
});

test("en otro libro no se permite código ni Python", async () => {
  const x = await dosPaneles();
  try {
    assert.match(A.validarLimites("en_otro_libro", { libro: "Ventas", herramienta: "ejecutar_officejs", argumentos: { codigo: "1" } }), /no permitida/);
    const directo = await (await fetch(x.base + "/api/paneles/pB/pedidos", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origen: "pA", herramienta: "ejecutar_python", argumentos: { codigo: "import os" } }) })).json();
    assert.match(directo.error, /no se puede usar desde otro libro/);
  } finally { x.cerrar(); }
});

test("libro que no está abierto, ambiguo o panel que no responde: errores que dicen qué hacer", async () => {
  const paneles = [{ id: "a", libro: "Costos.xlsx" }, { id: "b", libro: "Ventas 2026.xlsx" }, { id: "c", libro: "Ventas 2027.xlsx" }];
  assert.match(A.elegirPanel(paneles, "Presupuesto", "a").error, /No encontré.*Abiertos: Ventas 2026.xlsx, Ventas 2027.xlsx/);
  assert.match(A.elegirPanel(paneles, "ventas", "a").error, /2 libros.*Pregunta al usuario/);
  assert.equal(A.elegirPanel(paneles, "Costos", "a").error !== undefined, true); // nunca el propio
  assert.equal(A.elegirPanel(paneles, "VENTAS 2026", "a").id, "b");
  const rel = crearRelevo({ respuestaMs: 50 });
  rel.registrar({ id: "z", libro: "Mudo.xlsx" });
  assert.match((await rel.pedir("z", { herramienta: "leer_rango" })).error, /no respondió/);
  assert.match((await rel.pedir("nadie", { herramienta: "leer_rango" })).error, /ya no está abierto/);
});

test("el relevo entrega pedidos en orden y solo acepta la respuesta del panel destino", async () => {
  const rel = crearRelevo();
  rel.registrar({ id: "b", libro: "B.xlsx" });
  const r1 = rel.pedir("b", { herramienta: "leer_rango", argumentos: { n: 1 } });
  const r2 = rel.pedir("b", { herramienta: "leer_rango", argumentos: { n: 2 } });
  const p1 = await rel.esperar("b"), p2 = await rel.esperar("b");
  assert.deepEqual([p1.argumentos.n, p2.argumentos.n], [1, 2]);
  assert.equal(rel.responder(p1.id, "intruso", { ok: 1 }), false);
  assert.equal(rel.responder(p1.id, "b", { valor: 1 }), true);
  rel.quitar("b");
  assert.deepEqual(await r1, { valor: 1 });
  assert.match((await r2).error, /Se cerró el panel/);
});

test("el prompt explica cuándo trabajar en otro libro y que no cree vínculos externos", () => {
  assert.match(A.SYSTEM_PROMPT, /libros_abiertos/);
  assert.match(A.SYSTEM_PROMPT, /vínculos externos/);
  assert.ok(A.herramientasPara("ejecutor").some((t) => t.function.name === "en_otro_libro"));
  assert.ok(!A.herramientasPara("verificador").some((t) => t.function.name === "en_otro_libro"));
});

// ---------- GLM para PowerPoint en el relevo (v0.11) ----------
const PAQUETE = { version: 1, libro: "Costos.xlsx", corte: "Dic 2026", pendientes: [],
  metricas: [{ id: "ingresos", nombre: "Ingresos", periodo: "2026", escenario: "Base", unidad: "S/", valor: 1200, fuente: "Modelo!B5" }] };

test("un panel de PowerPoint en el relevo no se toma por libro", async () => {
  const paneles = [{ id: "a", libro: "Costos.xlsx", app: "excel" }, { id: "p", libro: "Presentación", app: "powerpoint" }, { id: "b", libro: "Ventas.xlsx" }];
  assert.equal(A.elegirPanel(paneles, "Ventas", "a").id, "b");
  assert.match(A.elegirPanel(paneles, "Presentación", "a").error, /No encontré/);
  assert.match(A.elegirPanel(paneles.slice(0, 2), "Presentación", "a").error, /No hay otros libros/);
  const x = await dosPaneles();
  try {
    await fetch(x.base + "/api/paneles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "ppt1", libro: "Presentación de PowerPoint", app: "powerpoint" }) });
    const r = await x.ejA("libros_abiertos", {});
    assert.deepEqual(r.otros.map((o) => o.libro), ["Ventas 2027.xlsx"]);
    assert.match(r.powerpoint, /No son libros/);
  } finally { x.cerrar(); }
});

test("enviar el paquete a PowerPoint: llega como recibir_paquete y vuelve la respuesta del panel", async () => {
  const { s, base } = await servidor({ esperaMs: 200 });
  const post = (ruta, cuerpo) => fetch(base + ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  try {
    // Sin PowerPoint abierto: dice qué hacer.
    assert.match((await A.enviarPaqueteAPowerPoint(PAQUETE, { baseUrl: base, panelId: "pA" })).error, /No encontré PowerPoint/);
    await post("/api/paneles", { id: "ppt1", libro: "Presentación de PowerPoint", app: "powerpoint" });
    const envio = A.enviarPaqueteAPowerPoint(PAQUETE, { baseUrl: base, panelId: "pA", libro: () => "Costos.xlsx" });
    let pedido = null;
    for (let i = 0; i < 25 && !pedido; i++) pedido = (await (await fetch(base + "/api/paneles/ppt1/pedidos")).json()).pedido;
    assert.equal(pedido.herramienta, "recibir_paquete");
    assert.equal(pedido.libro_origen, "Costos.xlsx");
    assert.deepEqual(pedido.argumentos.paquete, PAQUETE);
    await post("/api/paneles/ppt1/respuesta", { pedido: pedido.id, resultado: { ok: true, estado: "en revisión" } });
    const r = await envio;
    assert.equal(r.ok, true);
    assert.equal(r.presentacion, "Presentación de PowerPoint");
    // Dos presentaciones: no adivina.
    await post("/api/paneles", { id: "ppt2", libro: "Otra", app: "powerpoint" });
    assert.match((await A.enviarPaqueteAPowerPoint(PAQUETE, { baseUrl: base })).error, /2 presentaciones/);
    assert.match((await A.enviarPaqueteAPowerPoint({ version: 1, metricas: [] }, { baseUrl: base })).error, /No hay un paquete/);
  } finally { s.closeAllConnections?.(); s.close(); }
});

test("el puente de un libro rechaza recibir_paquete: no es una herramienta de Excel", async () => {
  const pedidos = [];
  const puente = A.crearPuente({ id: "b", ejecutar: async () => ({ ok: true }), fetch: async (ruta, init) => { pedidos.push([ruta, init && init.body]); return { ok: true, json: async () => ({}) }; } });
  const r = await puente.atender({ id: "p1", herramienta: "recibir_paquete", argumentos: { paquete: PAQUETE } });
  assert.match(r.error, /no se puede usar desde otro libro/);
});

test("un cuerpo que no es JSON recibe 400 y no un error del servidor", async () => {
  const { s, base } = await servidor({ esperaMs: 200 });
  const enviar = (ruta) => fetch(base + ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{no es json" });
  try {
    for (const ruta of ["/api/paneles", "/api/paneles/p1/pedidos", "/api/paneles/p1/respuesta"]) {
      const r = await enviar(ruta);
      assert.equal(r.status, 400, ruta);
      assert.equal((await r.json()).error, "JSON inválido");
    }
    // Un cuerpo vacío sigue siendo un pedido incompleto, no un error del servidor.
    assert.equal((await fetch(base + "/api/paneles", { method: "POST" })).status, 400);
  } finally { s.closeAllConnections?.(); s.close(); }
});

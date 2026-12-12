// Buscar objetivo: el valor de un supuesto con el que un resultado llega a una meta (punto de quiebre, DSCR objetivo).
// Debe dejar el libro como estaba y avisar cuando no hay cruce, hay errores o el resultado no es monótono.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { activarCalculo } from "../scripts/escenarios.mjs";

const require = createRequire(import.meta.url);
const A = require("../src/agent.js");
const { crearExcelFalso } = require("./excel-falso.js");

const MODELO = {
  nombre: "Concesion.xlsx",
  hojas: {
    Modelo: {
      A1: "Tráfico", B1: 1000, A2: "Tarifa", B2: 5, A3: "Costos fijos", B3: 2000, A4: "Servicio de deuda", B4: 1500,
      A5: "Depreciación", B5: 1000, A6: "Tasa IR", B6: 0.3,
      B8: "=B1*B2-B3", B9: "=MAX(0,B8-B5)*B6", B10: "=B8-B9", B11: "=B10/B4",
    },
  },
};

async function libro(def) {
  const x = crearExcelFalso(JSON.parse(JSON.stringify(def || MODELO)));
  await activarCalculo(x);
  return { x, ej: A.crearEjecutor(x.Excel) };
}

function celda(x, hoja, dir) { return x.libro.hojas.find((h) => h.nombre === hoja).celdas[dir]; }

test("buscar_objetivo encuentra el tráfico con el que el DSCR llega a 1.20x y deja el supuesto como estaba", async () => {
  const { x, ej } = await libro();
  const r = await ej("buscar_objetivo", { hoja: "Modelo", celda_entrada: "B1", celda_resultado: "B11", objetivo: 1.2, minimo: 0, maximo: 2000 });
  assert.equal(r.encontrado, true, JSON.stringify(r));
  assert.ok(Math.abs(r.valor_encontrado - 828.5714286) < 1e-4, String(r.valor_encontrado));
  assert.ok(Math.abs(r.resultado - 1.2) < 1e-6);
  assert.equal(r.valor_original, 1000);
  assert.ok(Math.abs(r.resultado_original - 1.6) < 1e-9);
  assert.ok(Math.abs(r.variacion_vs_original + 0.1714286) < 1e-6);
  assert.equal(r.monotono, true);
  assert.equal(celda(x, "Modelo", "B1"), 1000);
  assert.match(r.nota, /No cambié el libro/);
});

test("buscar_objetivo rechaza una entrada con fórmula y un resultado sin fórmula", async () => {
  const { ej } = await libro();
  assert.match((await ej("buscar_objetivo", { hoja: "Modelo", celda_entrada: "B8", celda_resultado: "B11", objetivo: 1, minimo: 0, maximo: 10 })).error, /fórmula/);
  assert.match((await ej("buscar_objetivo", { hoja: "Modelo", celda_entrada: "B1", celda_resultado: "B2", objetivo: 1, minimo: 0, maximo: 10 })).error, /fórmula/);
  assert.match((await ej("buscar_objetivo", { hoja: "Modelo", celda_entrada: "B1:B2", celda_resultado: "B11", objetivo: 1, minimo: 0, maximo: 10 })).error, /una sola celda/);
  assert.match((await ej("buscar_objetivo", { hoja: "Modelo", celda_entrada: "B1", celda_resultado: "B11", objetivo: 1, minimo: 5, maximo: 1 })).error, /minimo < maximo/);
});

test("buscar_objetivo avisa cuando el objetivo no se alcanza en el intervalo", async () => {
  const { x, ej } = await libro();
  const r = await ej("buscar_objetivo", { hoja: "Modelo", celda_entrada: "B1", celda_resultado: "B11", objetivo: 5, minimo: 0, maximo: 2000 });
  assert.equal(r.encontrado, false);
  assert.match(r.motivo, /no cruza 5/);
  assert.equal(r.muestras.length, 9);
  assert.equal(celda(x, "Modelo", "B1"), 1000);
});

test("buscar_objetivo informa los errores del resultado en vez de tratarlos como un valor", async () => {
  const def = { nombre: "L.xlsx", hojas: { H: { A1: 0, A2: "=10/A1" } } };
  const { ej } = await libro(def);
  const r = await ej("buscar_objetivo", { hoja: "H", celda_entrada: "A1", celda_resultado: "A2", objetivo: 4, minimo: 0, maximo: 8 });
  assert.equal(r.encontrado, true);
  assert.ok(Math.abs(r.valor_encontrado - 2.5) < 1e-6);
  assert.match(r.aviso_errores, /da error con 1 de 9/);
});

test("buscarRaiz avisa si el resultado no es monótono y reporta el primer cruce", async () => {
  const r = await A.buscarRaiz(async (x) => (x - 2) * (x - 6), { objetivo: 0, minimo: 0, maximo: 8 });
  assert.equal(r.encontrado, true);
  assert.ok(Math.abs(r.valor_encontrado - 2) < 1e-6);
  assert.equal(r.monotono, false);
  assert.equal(r.cruces, 2);
  assert.match(r.aviso_monotonia, /2 cruces/);
});

test("buscarRaiz se detiene con error si la bisección cae en un valor que da error", async () => {
  const r = await A.buscarRaiz(async (x) => (x > 1.1 && x < 1.3 ? "#DIV/0!" : x), { objetivo: 1.2, minimo: 0, maximo: 8 });
  assert.equal(r.encontrado, false);
  assert.match(r.motivo, /da error/);
});

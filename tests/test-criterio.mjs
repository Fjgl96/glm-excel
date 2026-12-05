// Detectores de criterio: controles que no pueden fallar, unidades sospechosas y supuestos sin uso.
// Reproducen fallas reales de un modelo hecho por el agente (revisión del 5/12/2026), con datos sintéticos.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const AN = require("../src/analisis.js");
const A = require("../src/agent.js");
const { crearExcelFalso } = require("./excel-falso.js");

// Hoja a partir de un objeto { "A1": valor o "=fórmula" } con valores calculados opcionales { "B5": 11 }.
function hoja(nombre, celdas, calculados = {}) {
  let maxF = 1, maxC = 1;
  for (const k of Object.keys(celdas)) { const p = /^([A-Z]+)(\d+)$/.exec(k); maxF = Math.max(maxF, +p[2]); maxC = Math.max(maxC, AN.colANumero(p[1])); }
  const formulas = [], valores = [];
  for (let i = 1; i <= maxF; i++) {
    const f = [], v = [];
    for (let j = 1; j <= maxC; j++) {
      const k = AN.numeroACol(j) + i, x = celdas[k] ?? "";
      f.push(x); v.push(k in calculados ? calculados[k] : (typeof x === "string" && x.startsWith("=") ? 0 : x));
    }
    formulas.push(f); valores.push(v);
  }
  return AN.preparar({ hoja: nombre, direccion: "A1", formulas, valores });
}

test("control tautológico: total vs. la suma que lo forma, y celda vs. su copia", () => {
  const d = hoja("Costos", {
    A10: "Mercadería", B10: 100, A11: "Planilla", B11: 50, A12: "Alquiler", B12: 20,
    A13: "TOTAL COSTO", B13: "=B10+B11+B12",
    A14: "Control de integridad", C14: '=IF(ABS(B13-(B10+B11+B12))<0.01,"OK","REVISAR")',
    A20: "Total costo (resumen)", B20: "=B13",
    A21: "Control del resumen", B21: '=IF(ABS(B20-B13)<0.01,"OK","REVISAR")',
    A22: "Control con orden distinto", B22: '=IF(B13=B12+B10+B11,"OK","REVISAR")',
  }, { C14: "OK", B21: "OK", B22: "OK" });
  const s = AN.controlesTautologicos(d);
  assert.deepEqual(s.map((x) => x.celda), ["C14", "B21", "B22"]);
  assert.match(s[1].detalle, /compara B20 con B13.*nunca puede fallar/);
});

test("control válido: dos caminos independientes no se marcan", () => {
  const d = hoja("3E", {
    A5: "Caja", B5: 50, A6: "Inventario", B6: 100, A7: "Total activos", B7: "=B5+B6",
    A8: "Deuda", B8: 80, A9: "Patrimonio", B9: 70, A10: "Total pasivo y patrimonio", B10: "=B8+B9",
    A11: "Control: activos - pasivo y patrimonio", B11: "=B7-B10",
    A12: "Estado del cuadre", B12: '=IF(ABS(B11)<0.005,"OK","REVISAR")',
    A13: "Caja del flujo", B13: "=B5", A14: "Control caja", B14: '=IF(ABS(B13-B5)<0.01,"OK","REVISAR")',
  }, { B11: 0, B12: "OK", B14: "OK" });
  // B14 sí es tautológico (B13 es copia de B5); B11 y B12 comparan activo con pasivo + patrimonio.
  assert.deepEqual(AN.controlesTautologicos(d).map((x) => x.celda), ["B14"]);
});

test("unidades: un monto calculado con personas y horas (sin costo) se marca; con tarifa no", () => {
  const d = hoja("Costos", {
    A5: "Parámetro", B5: "Valor", A6: "Horas por persona al mes", B6: 208, A7: "Factor de conversión a miles", B7: 1000,
    A20: "Rol", B20: "Personas", C20: "Tarifa S//h", D20: "Costo mensual (S/ miles)",
    A21: "Almacenero", B21: 3, C21: 15, D21: "=B21*$B$6*C21/$B$7",
    A22: "Chofer", B22: 2, C22: 20, D22: "=B22*$B$6*C22/$B$7",
    A23: "Total mano de obra", B23: "=SUM(B21:B22)", D23: "=SUM(D21:D22)",
    A25: "Horas hombre totales (mes 1)", B25: "=B23*$B$6",
    A26: "Costo hora hombre promedio (S/)", B26: "=B23/B25*$B$7",
    A27: "Costo hora hombre corregido (S/)", B27: "=D23/B25*$B$7",
  });
  const s = AN.unidadesSospechosas(d);
  assert.deepEqual(s.map((x) => x.celda), ["B26"]);
  assert.match(s[0].detalle, /B23 \(conteo\).*B25 \(tiempo\).*B7 \(adimensional\)/);
});

test("supuestos sin uso: solo las constantes de Supuestos que ninguna fórmula referencia", () => {
  const sup = hoja("Supuestos", { A2: "Supuesto", B2: "Valor", A3: "Ventas base", B3: 300, A4: "Crecimiento", B4: 0.01, A5: "Costo de ventas", B5: 0.75, A6: "Tasa", B6: 0.1, A7: "Días", B7: 30 });
  const mod = hoja("Modelo", { A1: "Ventas", B1: "=Supuestos!$B$3", C1: "=B1*(1+Supuestos!B4)", A2: "Interés", B2: "=B1*TasaDeuda", A3: "Días", B3: "=SUM(Supuestos!B7:B7)" });
  const s = AN.supuestosSinUso([sup, mod], [{ name: "TasaDeuda", formula: "=Supuestos!$B$6" }]);
  assert.deepEqual(s.map((x) => x.celda), ["B5"]);
  // Un nombre definido que ninguna fórmula usa no cuenta como uso.
  const mod2 = hoja("Modelo", { A1: "Ventas", B1: "=Supuestos!$B$3*(1+'Supuestos'!B4)+Supuestos!B5+Supuestos!B7" });
  assert.deepEqual(AN.supuestosSinUso([sup, mod2], [{ name: "TasaDeuda", formula: "=Supuestos!$B$6" }]).map((x) => x.celda), ["B6"]);
});

test("referencias del libro: hojas con comillas, rangos y columnas completas", () => {
  const r = AN.refsLibro("SUM('Flujo de caja'!B2:C5)+Datos!A:A+B7*IF(X1>0,1,0)", "Modelo");
  assert.deepEqual(r.map((x) => [x.hoja, x.f0, x.f1, x.c0, x.c1]), [
    ["flujo de caja", 2, 5, 2, 3], ["datos", 1, 1048576, 1, 1], ["modelo", 7, 7, 2, 2], ["modelo", 1, 1, 24, 24],
  ]);
});

test("diagnostico_libro reúne las tres señales nuevas con prioridad alta", async () => {
  const x = crearExcelFalso({ hojas: {
    Supuestos: { A2: "Supuesto", B2: "Valor", A3: "Ventas base", B3: 300, A4: "Costo de ventas", B4: 0.75 },
    Costos: {
      A1: "Ventas", B1: "=Supuestos!B3", A2: "Mercadería", B2: 100, A3: "Planilla", B3: 50, A4: "TOTAL COSTO", B4: "=B2+B3",
      A5: "Control de integridad", B5: { f: '=IF(ABS(B4-(B2+B3))<0.01,"OK","REVISAR")', v: "OK" },
      A7: "Personas", B7: 5, A8: "Horas por persona", B8: 208, A9: "Costo por persona-hora (S/)", B9: "=B7/B8",
    },
  } });
  const r = await A.crearEjecutor(x.Excel)("diagnostico_libro", {});
  const tipos = r.senales.map((s) => s.tipo);
  for (const t of ["control_tautologico", "unidades_sospechosas", "supuesto_sin_uso"]) assert.ok(tipos.includes(t), t + " en " + tipos.join(", "));
  assert.ok(tipos.indexOf("control_tautologico") < tipos.indexOf("numero_fijo") || !tipos.includes("numero_fijo"));
  assert.equal(r.senales.find((s) => s.tipo === "supuesto_sin_uso").celda, "B4");
  // Con filtro de hoja no se puede saber si un supuesto se usa en otra: no se reporta.
  const solo = await A.crearEjecutor(x.Excel)("diagnostico_libro", { hoja: "Supuestos" });
  assert.ok(!solo.senales.some((s) => s.tipo === "supuesto_sin_uso"));
});

test("el protocolo y las skills piden no autovalidarse", () => {
  assert.match(A.SYSTEM_PROMPT, /No te valides solo/);
  assert.match(A.SYSTEM_PROMPT, /control_tautologico/);
});

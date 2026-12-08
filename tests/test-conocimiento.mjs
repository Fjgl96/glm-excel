// Pruebas de la base de conocimiento de Excel: unidades, revisión de escrituras, dimensiones y guías.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import { createHandler, getConfig, listarGuias } from "../server.mjs";

const require = createRequire(import.meta.url);
const A = require("../src/agent.js");
const { crearExcelFalso } = require("./excel-falso.js");

test("unidades: el ancho en caracteres se convierte a puntos como Excel (8.43 car = 64 px = 48 pt)", () => {
  assert.equal(A.caracteresAPixeles(8.43), 64);
  assert.equal(A.caracteresAPuntos(8.43), 48);
  assert.equal(A.puntosACaracteres(48), 8.43);
  assert.equal(A.caracteresAPuntos(20), 108.75);
  assert.equal(A.puntosACaracteres(A.caracteresAPuntos(35)), 35);
  assert.equal(A.caracteresAPuntos(0), 0);
  // 15 "caracteres" escritos por error como puntos dan una columna de ~2 caracteres
  assert.ok(A.puntosACaracteres(15) < 3);
});

test("revisarEscritura rechaza fórmulas en español o con punto y coma y protege códigos", () => {
  const r = A.revisarEscritura([["=SUMA(A1:A2)", "=IF(A1>0;1;0)", "=SUM({1,2;3,4})", '=IF(A1="a;b",1,0)', "='Pago (S/)'!A1*2", "00123", "1234567890123456789", "05/03/2025", "Lima"]], "B2");
  assert.equal(r.errores.length, 2);
  assert.match(r.errores[0], /^B2 .*SUMA.*SUM/);
  assert.match(r.errores[1], /^C2 .*coma/);
  assert.deepEqual(r.texto, [[0, 5], [0, 6]]);
  assert.match(r.avisos.join(" "), /I2 '05\/03\/2025'.*DATE/);
});

test("validarLimites rechaza la fórmula en español antes de pedir confirmación", () => {
  assert.match(A.validarLimites("escribir_rango", { valores: [["=BUSCARV(A1,B:C,2,0)"]] }), /VLOOKUP/);
  assert.equal(A.validarLimites("escribir_rango", { valores: [["=VLOOKUP(A1,B:C,2,0)"]] }), null);
});

test("escribir_rango: no escribe fórmulas en español, fuerza texto en códigos y avisa de fechas", async () => {
  const x = crearExcelFalso({ hojas: { Datos: { A1: "Código" } } });
  const ej = A.crearEjecutor(x.Excel);
  const mal = await ej("escribir_rango", { hoja: "Datos", rango: "B1", valores: [["=SUMA(A1:A2)"]] });
  assert.match(mal.error, /No escribí nada.*SUM/);
  assert.equal(x.celda("Datos", "B1"), undefined);
  const r = await ej("escribir_rango", { hoja: "Datos", rango: "A2", valores: [["00123", "05/03/2025"]] });
  assert.equal(r.ok, true);
  assert.equal(x.formato("Datos", "A2"), "@");
  assert.deepEqual(r.texto_forzado, ["A2"]);
  assert.match(r.avisos[0], /B2 '05\/03\/2025'/);
});

test("revisarEscritura: un =\"texto\" fijo se guarda como el texto, con formato '@' si Excel lo convertiría", () => {
  const r = A.revisarEscritura([['="00211234567890123456"', '="Total"', '=""', '="a"&B1', '="1/2"', '="-"', "=\"'x\"", '="a""b"', '="TRUE"']], "A1");
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.literales, [[0, 0, "00211234567890123456"], [0, 1, "Total"], [0, 4, "1/2"], [0, 5, "-"], [0, 7, 'a"b'], [0, 8, "TRUE"]]);
  assert.deepEqual(r.texto, [[0, 0], [0, 4], [0, 5], [0, 8]]);
});

test("escribir_rango: un =\"…\" queda como texto literal, no como fórmula, y lo avisa", async () => {
  const x = crearExcelFalso({ hojas: { Datos: { A1: "Cuenta" } } });
  const r = await A.crearEjecutor(x.Excel)("escribir_rango", { hoja: "Datos", rango: "A2", valores: [['="00211234567890123456"', '="Total"', "=B1*2"]] });
  assert.equal(r.ok, true);
  assert.equal(x.celda("Datos", "A2"), "'00211234567890123456", "texto con formato '@' (el simulador guarda la marca)");
  assert.equal(x.formato("Datos", "A2"), "@");
  assert.equal(x.celda("Datos", "B2"), "Total");
  assert.notEqual(x.formato("Datos", "B2"), "@");
  assert.equal(x.celda("Datos", "C2"), "=B1*2");
  assert.deepEqual(r.texto_literal, ["A2", "B2"]);
  assert.deepEqual(r.texto_forzado, ["A2"]);
  assert.match(r.avisos.join(" "), /texto, no como fórmula.*A2, B2/);
  assert.deepEqual(Object.keys(r.resultados_formulas), ["C2"]);
});

function excelDimensiones() {
  const ops = [];
  const anchos = [48, 400]; // B: estándar; C: autoajustada demasiado ancha
  const col = (j) => ({ address: `Datos!${"BC"[j]}1:${"BC"[j]}3`, columnHidden: false, load() {},
    format: { load() {}, get columnWidth() { return anchos[j]; }, set columnWidth(v) { anchos[j] = v; ops.push(["ancho", "BC"[j], v]); } } });
  const fila = (i) => ({ address: `Datos!B${i + 1}:C${i + 1}`, rowHidden: i === 2, load() {}, format: { load() {}, rowHeight: i === 0 ? 30 : 15 } });
  const formato = { font: {}, fill: {}, autofitColumns() { ops.push(["autofit"]); }, autofitRows() { ops.push(["autofitRows"]); } };
  Object.defineProperty(formato, "columnWidth", { set(v) { ops.push(["ancho_rango", v]); } });
  const rango = { address: "Datos!B1:C3", rowCount: 3, columnCount: 2, load() {}, format: formato, getColumn: col, getRow: fila,
    getMergedAreasOrNullObject: () => ({ isNullObject: false, address: "Datos!B1:C1", load() {} }) };
  const hoja = { standardWidth: 8.43, standardHeight: 15, load() {}, getRange: () => rango, getUsedRange: () => rango,
    freezePanes: { getLocationOrNullObject: () => ({ isNullObject: false, address: "Datos!A1", load() {} }) } };
  const ctx = { sync: async () => {}, workbook: { worksheets: { getItem: () => hoja } } };
  return { Excel: { run: (fn) => fn(ctx) }, ops };
}

test("dar_formato: ancho en caracteres se aplica en puntos, valida límites y pone tope al autoajuste", async () => {
  const { Excel, ops } = excelDimensiones();
  const ej = A.crearEjecutor(Excel);
  const r = await ej("dar_formato", { hoja: "Datos", rango: "B1:C3", ancho_columna: 12 });
  assert.deepEqual(ops.at(-1), ["ancho_rango", 66.75]);
  assert.deepEqual(r.ancho_aplicado, { caracteres: 12, puntos: 66.75 });
  assert.match((await ej("dar_formato", { hoja: "Datos", rango: "B1", ancho_columna: 300 })).error, /caracteres/);
  assert.match((await ej("dar_formato", { hoja: "Datos", rango: "B1", alto_fila: 500 })).error, /puntos/);
  const a = await ej("dar_formato", { hoja: "Datos", rango: "B1:C3", autoajustar: true });
  assert.ok(ops.some((o) => o[0] === "autofit"));
  assert.deepEqual(ops.at(-1), ["ancho", "C", A.caracteresAPuntos(60)]);
  assert.match(a.aviso, /1 columna/);
});

test("leer_dimensiones: anchos en caracteres y puntos, filas especiales, combinadas y paneles", async () => {
  const { Excel } = excelDimensiones();
  const d = await A.crearEjecutor(Excel)("leer_dimensiones", { hoja: "Datos", rango: "B1:C3" });
  assert.deepEqual(d.columnas[0], { columna: "B", ancho_caracteres: 8.43, ancho_pt: 48 });
  assert.equal(d.columnas[1].columna, "C");
  assert.deepEqual(d.filas_no_estandar, [{ fila: 1, alto_pt: 30 }, { fila: 3, oculta: true }]);
  assert.deepEqual(d.celdas_combinadas, ["B1:C1"]);
  assert.equal(d.paneles_inmovilizados, "A1");
});

test("prompt y roles: conocimiento esencial y catálogo de guías", () => {
  const guias = listarGuias();
  assert.ok(guias.length >= 7);
  assert.ok(guias.every((g) => g.nombre && g.descripcion));
  assert.match(A.SYSTEM_PROMPT, /PUNTOS/);
  assert.match(A.construirSystemPrompt([], "", guias), /Guías de conocimiento.*\n- criterio-de-decision/s);
  assert.match(A.sistemaRol("ejecutor", { guias }), /unidades-y-dimensiones/);
  assert.match(A.sistemaRol("revisor", { guias }), /unidades-y-dimensiones/);
  assert.doesNotMatch(A.sistemaRol("verificador", { guias }), /Guías de conocimiento/);
  const nombres = (rol) => A.herramientasPara(rol).map((t) => t.function.name);
  assert.ok(nombres("revisor").includes("leer_guia") && nombres("ejecutor").includes("leer_guia"));
  assert.ok(nombres("verificador").includes("leer_dimensiones"));
});

test("guías: el servidor las lista y las sirve, sin rutas fuera de la carpeta", async () => {
  const s = await new Promise((ok) => { const x = http.createServer(createHandler(getConfig({}), async () => {})); x.listen(0, "127.0.0.1", () => ok(x)); });
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    assert.equal((await (await fetch(base + "/api/guias")).json()).length, listarGuias().length);
    const ej = A.crearEjecutor(crearExcelFalso({ hojas: { H: {} } }).Excel, { baseUrl: base, fetch });
    const g = await ej("leer_guia", { nombre: "unidades-y-dimensiones" });
    assert.match(g.contenido, /8,43 car\. → 64 px → 48 pt/);
    assert.match((await ej("leer_guia", { nombre: "../server" })).error, /No existe/);
  } finally { s.close(); }
});

test("leer_guia tolera nombres aproximados y, si no existe, dice cuáles hay", async () => {
  const s = await new Promise((ok) => { const x = http.createServer(createHandler(getConfig({}), async () => {})); x.listen(0, "127.0.0.1", () => ok(x)); });
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const ej = A.crearEjecutor(crearExcelFalso({ hojas: { H: {} } }).Excel, { baseUrl: base, fetch });
    assert.match((await ej("leer_guia", { nombre: "officejs" })).contenido, /load\/sync/);
    assert.match((await ej("leer_guia", { nombre: "Unidades y dimensiones" })).contenido, /48 pt/);
    assert.match((await ej("leer_guia", { nombre: "presentacion" })).contenido, /Celdas combinadas/);
    const no = await ej("leer_guia", { nombre: "graficos" });
    assert.match(no.error, /Guías disponibles: .*office-js/);
  } finally { s.close(); }
  // Servidor antiguo sin /api/guias: el error explica que hay que reiniciarlo.
  const viejo = A.crearEjecutor(crearExcelFalso({ hojas: { H: {} } }).Excel, { baseUrl: "http://x", fetch: async () => new Response("{}", { status: 404 }) });
  assert.match((await viejo("leer_guia", { nombre: "office-js" })).error, /npm start/);
});

test("dar_formato aplica el mismo formato a varios rangos en una llamada", async () => {
  const x = crearExcelFalso({ hojas: { M: { A23: "EBITDA", A25: "EBIT", A29: "Utilidad neta" } } });
  const ej = A.crearEjecutor(x.Excel);
  const r = await ej("dar_formato", { hoja: "M", rango: "A23:G23, A25:G25,A29:G29", negrita: true });
  assert.deepEqual(r, { ok: true, rangos: 3 });
  for (const k of ["A23", "G25", "D29"]) assert.equal(x.estilo("M", k).bold, true);
  assert.equal(x.estilo("M", "A24").bold, undefined);
  const w = await ej("dar_formato", { hoja: "M", rango: "A1:A5, C1:C5", ancho_columna: 12 });
  assert.equal(x.ancho("M", "A"), 66.75);
  assert.equal(x.ancho("M", "C"), 66.75);
  assert.equal(x.ancho("M", "B"), 48);
  assert.deepEqual(w.ancho_aplicado, { caracteres: 12, puntos: 66.75 });
});

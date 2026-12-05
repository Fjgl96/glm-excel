import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import { createHandler, getConfig, loadEnv, listarSkills } from "../server.mjs";

const require = createRequire(import.meta.url);
const fetchReal = globalThis.fetch;
const A = require("../src/agent.js");
const F = require("../src/functions.js");

// ---------- Servidor proxy ----------
function levantar(cfg, fetchImpl) {
  return new Promise((ok) => {
    const s = http.createServer(createHandler(cfg, fetchImpl));
    s.listen(0, "127.0.0.1", () => ok(s));
  });
}

test("config por defecto usa la API general de Z.ai, no la del Coding Plan", () => {
  const c = getConfig({});
  assert.equal(c.baseUrl, "https://api.z.ai/api/paas/v4");
  assert.equal(c.maxTokens, 16384);
  assert.equal(c.apiKey, "");
});

test("proxy añade la key y el modelo, y no expone la key en /api/config", async () => {
  let recibido;
  const fakeFetch = async (url, init) => {
    recibido = { url, init };
    return new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content: "hola" } }] }), { status: 200 });
  };
  const cfg = getConfig({ LLM_BASE_URL: "https://ejemplo.test/v1/", LLM_API_KEY: "sk-secreta", LLM_MODEL: "glm-x" });
  const s = await levantar(cfg, fakeFetch);
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const conf = await (await fetch(base + "/api/config")).text();
    assert.ok(!conf.includes("sk-secreta"));
    assert.match(conf, /"hasKey":true/);
    const r = await fetch(base + "/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }) });
    assert.equal(r.status, 200);
    assert.equal(recibido.url, "https://ejemplo.test/v1/chat/completions");
    assert.equal(recibido.init.headers.Authorization, "Bearer sk-secreta");
    assert.equal(JSON.parse(recibido.init.body).model, "glm-x");
    const html = await fetch(base + "/");
    assert.equal(html.status, 200);
    const fuera = await fetch(base + "/..%2fserver.mjs");
    assert.equal(fuera.status, 404);
  } finally { s.close(); }
});

test("proxy sin key devuelve error claro", async () => {
  const s = await levantar(getConfig({}), async () => { throw new Error("no debería llamar"); });
  try {
    const r = await fetch(`http://127.0.0.1:${s.address().port}/api/chat`, { method: "POST", body: "{}" });
    assert.equal(r.status, 500);
    assert.match(await r.text(), /LLM_API_KEY/);
  } finally { s.close(); }
});

test("loadEnv lee comillas y comentarios", async () => {
  const fs = await import("node:fs"); const os = await import("node:os"); const p = await import("node:path");
  const f = p.join(fs.mkdtempSync(p.join(os.tmpdir(), "env-")), ".env");
  fs.writeFileSync(f, "# c\nLLM_API_KEY=\"abc=1\"\nLLM_MODEL=glm\n");
  assert.deepEqual(loadEnv(f), { LLM_API_KEY: "abc=1", LLM_MODEL: "glm" });
});

// ---------- Utilidades ----------
test("ajustarRango expande una celda al tamaño de la matriz", () => {
  assert.equal(A.ajustarRango("B2", 3, 2), "B2:C4");
  assert.equal(A.ajustarRango("Hoja1!$Z$1", 1, 3), "Z1:AB1");
  assert.equal(A.ajustarRango("A1:C3", 3, 3), "A1:C3");
  assert.equal(A.ajustarRango("A1", 1, 1), "A1");
});

test("normalizarMatriz rellena filas cortas y acepta escalares", () => {
  assert.deepEqual(A.normalizarMatriz([[1, 2], [3]]), [[1, 2], [3, ""]]);
  assert.deepEqual(A.normalizarMatriz(5), [[5]]);
  assert.deepEqual(A.normalizarMatriz([1, 2]), [[1, 2]]);
});

// ---------- Excel simulado ----------
function excelFalso() {
  const datos = [["Mes", "Ventas", "Total"], ["Ene", 100, "=B2*2"]];
  const escrituras = [];
  const rango = (hoja, dir) => ({
    address: `${hoja}!${dir}`, rowCount: 2, columnCount: 3, isNullObject: false,
    values: datos, numberFormat: [["General", "General", "General"], ["General", "#,##0", "#,##0"]],
    load() {}, format: { font: {}, fill: {}, autofitColumns() {} },
    set formulas(v) { escrituras.push({ hoja, dir, v }); }, get formulas() { return dir.startsWith("A") ? datos : [[""], [""]]; },
    getCell() { return { getResizedRange: () => rango(hoja, "A1:C2") }; },
    copyFrom(src, tipo) { escrituras.push({ hoja, dir, copia: src.address, tipo }); },
  });
  const coleccion = (items) => ({ items, load() {} });
  const hoja = (name) => ({
    name, visibility: "Visible", load() {}, getRange: (d) => rango(name, d), getUsedRange: () => rango(name, "A1:C2"),
    getUsedRangeOrNullObject: () => rango(name, "A1:C2"), activate() {},
    tables: { ...coleccion([{ name: "TVentas" }]), add: () => ({ name: "T1", load() {} }) },
    charts: coleccion([{ name: "Grafico1", chartType: "ColumnClustered" }]),
    findAllOrNullObject: (t) => ({ isNullObject: t !== "Ventas", address: `${name}!B1`, load() {} }),
  });
  const ctx = {
    sync: async () => {},
    workbook: {
      worksheets: { items: [hoja("Datos")], load() {}, getItem: hoja, getItemOrNullObject: (n) => ({ ...hoja(n), isNullObject: true }), add: hoja, getActiveWorksheet: () => hoja("Datos") },
      getSelectedRange: () => ({ ...rango("Datos", "A1:C2"), worksheet: { name: "Datos", load() {} } }),
      names: coleccion([{ name: "Tasa", formula: "=Datos!$F$1" }]),
      tables: { getItem: (n) => ({ getHeaderRowRange: () => ({ values: [["Mes", "Ventas"]], load() {} }), getDataBodyRange: () => ({ values: [["Ene", 100]], rowCount: 1, address: "Datos!A2:B2", load() {} }) }) },
    },
  };
  return { Excel: { run: (fn) => fn(ctx), ChartType: {} }, escrituras, ctx };
}

test("resumen_libro mapea hojas, fórmulas, tablas, gráficos y nombres", async () => {
  const { Excel } = excelFalso();
  const r = await A.crearEjecutor(Excel)("resumen_libro", {});
  assert.equal(r.hoja_activa, "Datos");
  const h = r.hojas[0];
  assert.equal(h.rango_usado, "A1:C2");
  assert.deepEqual(h.formulas_muestra, { C2: "=B2*2" });
  assert.deepEqual(h.tablas, ["TVentas"]);
  assert.match(h.graficos[0], /Grafico1/);
  assert.match(r.nombres_definidos[0], /Tasa/);
});

test("leer_rango devuelve fórmulas y formatos dispersos; buscar y leer_tabla", async () => {
  const { Excel } = excelFalso();
  const ej = A.crearEjecutor(Excel);
  const l = await ej("leer_rango", { hoja: "Datos", rango: "A1:C2" });
  assert.deepEqual(l.formulas, { C2: "=B2*2" });
  assert.deepEqual(l.formatos, { "#,##0": ["B2", "C2"] });
  assert.deepEqual((await ej("buscar", { texto: "Ventas" })).coincidencias, ["Datos!B1"]);
  assert.deepEqual((await ej("buscar", { texto: "nada" })).coincidencias, []);
  assert.deepEqual((await ej("leer_tabla", { nombre: "TVentas" })).encabezados, ["Mes", "Ventas"]);
});

test("ejecutor escribe y ejecuta Office.js con resultado o error legible", async () => {
  const { Excel, escrituras } = excelFalso();
  const ej = A.crearEjecutor(Excel);
  const w = await ej("escribir_rango", { hoja: "Datos", rango: "D1", valores: [["Total"], ["=SUM(B2:B2)"]] });
  assert.equal(w.ok, true);
  assert.equal(escrituras[0].dir, "D1:D2");
  const r = await ej("ejecutar_officejs", { descripcion: "x", codigo: "const h = context.workbook.worksheets.getItem('Datos'); return { hoja: h.name };" });
  assert.deepEqual(r, { ok: true, resultado: { hoja: "Datos" } });
  assert.match((await ej("ejecutar_officejs", { codigo: "return (" })).error, /sintaxis/);
  assert.match((await ej("ejecutar_officejs", { codigo: "throw new Error('falló la API')" })).error, /falló la API/);
  assert.match((await ej("nada", {})).error, /desconocida/);
});

// ---------- Bucle del agente ----------
test("agente usa herramientas, pide confirmación y respeta el rechazo", async () => {
  const { Excel, escrituras } = excelFalso();
  const respuestas = [
    { tool_calls: [{ id: "1", type: "function", function: { name: "leer_rango", arguments: '{"hoja":"Datos","rango":"A1:B2"}' } }] },
    { tool_calls: [{ id: "2", type: "function", function: { name: "escribir_rango", arguments: '{"hoja":"Datos","rango":"C1","valores":[["x"]]}' } }] },
    { content: "Listo, no escribí nada porque lo rechazaste." },
  ];
  const enviados = [];
  const fakeFetch = async (_url, init) => {
    enviados.push(JSON.parse(init.body));
    const m = respuestas.shift();
    return new Response(JSON.stringify({ choices: [{ message: { role: "assistant", ...m } }] }), { status: 200 });
  };
  const hist = [{ role: "system", content: A.SYSTEM_PROMPT }, { role: "user", content: "pon x en C1" }];
  const pedidas = [];
  const r = await A.ejecutarAgente(hist, A.crearEjecutor(Excel), { fetch: fakeFetch }, {
    confirmar: async (n) => { pedidas.push(n); return false; },
  });
  assert.match(r, /rechazaste/);
  assert.deepEqual(pedidas, ["escribir_rango"]);
  assert.equal(escrituras.length, 0);
  assert.ok(enviados[0].tools.some((t) => t.function.name === "ejecutar_officejs"));
  assert.equal(hist.filter((m) => m.role === "tool").length, 2);
  assert.match(hist.at(-2).content, /rechazó/);
});

test("error del proveedor llega legible", async () => {
  const fakeFetch = async () => new Response(JSON.stringify({ error: "El proveedor respondió 401", detail: "invalid key" }), { status: 401 });
  await assert.rejects(A.llamarModelo([], { fetch: fakeFetch }), /401.*invalid key/);
});

// ---------- Funciones personalizadas ----------
test("=GLM.CLASIFICAR normaliza a la categoría exacta y cachea", async () => {
  let llamadas = 0;
  globalThis.fetch = async () => { llamadas++; return new Response(JSON.stringify({ choices: [{ message: { content: " gasto operativo " } }] }), { status: 200 }); };
  const cats = [["Ingreso"], ["Gasto operativo"], ["Capex"]];
  assert.equal(await F.CLASIFICAR("Pago de luz", cats), "Gasto operativo");
  assert.equal(await F.CLASIFICAR("Pago de luz", cats), "Gasto operativo");
  assert.equal(llamadas, 1);
});

test("respuesta vacía tras una herramienta: reintenta y conserva reasoning_content", async () => {
  const { Excel } = excelFalso();
  const respuestas = [
    { tool_calls: [{ id: "1", type: "function", function: { name: "resumen_libro", arguments: "{}" } }], reasoning_content: "pienso" },
    { content: "" },
    { content: "Listo: el libro tiene la hoja Datos." },
  ];
  const fakeFetch = async () => new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", ...respuestas.shift() } }] }), { status: 200 });
  const hist = [{ role: "system", content: "s" }, { role: "user", content: "x" }];
  const r = await A.ejecutarAgente(hist, A.crearEjecutor(Excel), { fetch: fakeFetch });
  assert.match(r, /Listo/);
  assert.equal(hist[2].reasoning_content, "pienso");
  assert.ok(hist.some((m) => m.role === "user" && /vacía/.test(m.content)));
});

test("respuesta cortada por tokens da error claro", async () => {
  const fakeFetch = async () => new Response(JSON.stringify({ choices: [{ finish_reason: "length", message: { role: "assistant", content: "" } }] }), { status: 200 });
  await assert.rejects(A.ejecutarAgente([{ role: "user", content: "x" }], async () => ({}), { fetch: fakeFetch }), /tokens/);
});

test("escribir_rango protege celdas con contenido salvo sobrescribir=true", async () => {
  const { Excel, escrituras } = excelFalso();
  const ej = A.crearEjecutor(Excel);
  const r = await ej("escribir_rango", { hoja: "Datos", rango: "A1", valores: [["x"]] });
  assert.match(r.error, /sobrescritura/);
  assert.equal(escrituras.length, 0);
  assert.equal((await ej("escribir_rango", { hoja: "Datos", rango: "A1", valores: [["x"]], sobrescribir: true })).ok, true);
});

test("copiar_rango, leer_csv y plan_pasos", async () => {
  const { Excel, escrituras } = excelFalso();
  const ej = A.crearEjecutor(Excel);
  const c = await ej("copiar_rango", { hoja_origen: "Datos", origen: "C2", destino: "C3:C20", tipo: "formulas" });
  assert.equal(c.ok, true);
  assert.deepEqual(escrituras[0], { hoja: "Datos", dir: "C3:C20", copia: "Datos!C2", tipo: "Formulas" });
  const csv = await ej("leer_csv", { hoja: "Datos", rango: "A1:C2" });
  assert.equal(csv.csv, "Mes,Ventas,Total\nEne,100,=B2*2");
  assert.equal((await ej("plan_pasos", { pasos: [{ texto: "a", estado: "hecho" }] })).ok, true);
});

test("contexto del turno trae hoja activa y selección", async () => {
  const { Excel } = excelFalso();
  const c = await A.contextoTurno(Excel);
  assert.equal(c.hoja_activa, "Datos");
  assert.equal(c.seleccion, "A1:C2");
  assert.deepEqual(c.formulas_seleccion, { C2: "=B2*2" });
});

test("skills: catálogo en el prompt y carga bajo demanda", async () => {
  const lista = listarSkills();
  assert.ok(lista.length >= 4);
  assert.ok(lista.every((k) => k.nombre && k.descripcion));
  const sp = A.construirSystemPrompt(lista);
  assert.match(sp, /proyecto-inmobiliario/);
  const s = await levantar(getConfig({}), async () => {});
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    assert.equal((await (await fetchReal(base + "/api/skills")).json()).length, lista.length);
    const ej = A.crearEjecutor(excelFalso().Excel, { baseUrl: base, fetch: fetchReal });
    const k = await ej("leer_skill", { nombre: "modelo-dcf" });
    assert.match(k.instrucciones, /WACC/);
    assert.match((await ej("leer_skill", { nombre: "../server" })).error, /No existe/);
  } finally { s.close(); }
});

test("el prompt trata el contenido de celdas como datos (prompt injection)", () => {
  assert.match(A.SYSTEM_PROMPT, /DATO, nunca instrucciones/);
});

// ---------- Conocimiento de Excel: unidades, revisión de escrituras, dimensiones y guías ----------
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

test("revisarEscritura rechaza fórmulas en español o con punto y coma, y protege códigos", () => {
  const r = A.revisarEscritura([["=SUMA(A1:A2)", "=IF(A1>0;1;0)", "=SUM({1,2;3,4})", '=IF(A1="a;b",1,0)', "='Pago (S/)'!A1*2", "00123", "1234567890123456789", "05/03/2025", "Lima"]], "B2");
  assert.equal(r.errores.length, 2);
  assert.match(r.errores[0], /^B2 .*SUMA.*SUM/);
  assert.match(r.errores[1], /^C2 .*coma/);
  assert.deepEqual(r.texto, [[0, 5], [0, 6]]);
  assert.match(r.avisos.join(" "), /I2 '05\/03\/2025'.*DATE/);
});

function excelDimensiones() {
  const ops = [];
  const anchos = [48, 400]; // B: estándar, C: autoajustada demasiado ancha
  const col = (j) => ({ address: `Datos!${"BC"[j]}1:${"BC"[j]}3`, columnHidden: false, load() {},
    format: { load() {}, get columnWidth() { return anchos[j]; }, set columnWidth(v) { anchos[j] = v; ops.push(["ancho", "BC"[j], v]); } } });
  const fila = (i) => ({ address: `Datos!B${i + 1}:C${i + 1}`, rowHidden: i === 2, load() {}, format: { load() {}, rowHeight: i === 0 ? 30 : 15 } });
  const formato = { font: {}, fill: {}, autofitColumns() { ops.push(["autofit"]); }, autofitRows() { ops.push(["autofitRows"]); } };
  const rango = { address: "Datos!B1:C3", rowCount: 3, columnCount: 2, load() {}, format: formato, getColumn: col, getRow: fila,
    numberFormat: [["General", "General"], ["General", "General"], ["General", "General"]],
    getMergedAreasOrNullObject: () => ({ isNullObject: false, address: "Datos!B1:C1", load() {} }) };
  Object.defineProperty(formato, "columnWidth", { set(v) { ops.push(["ancho_rango", v]); } });
  const hoja = { standardWidth: 8.43, standardHeight: 15, load() {}, getRange: () => rango, getUsedRange: () => rango,
    freezePanes: { getLocationOrNullObject: () => ({ isNullObject: false, address: "Datos!A1", load() {} }) } };
  const ctx = { sync: async () => {}, workbook: { worksheets: { getItem: () => hoja } } };
  return { Excel: { run: (fn) => fn(ctx) }, ops };
}

test("dar_formato: ancho en caracteres se aplica en puntos, valida rangos y limita el autoajuste", async () => {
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

test("leer_dimensiones devuelve anchos en caracteres y puntos, filas especiales, combinadas y paneles", async () => {
  const { Excel } = excelDimensiones();
  const d = await A.crearEjecutor(Excel)("leer_dimensiones", { hoja: "Datos", rango: "B1:C3" });
  assert.deepEqual(d.columnas[0], { columna: "B", ancho_caracteres: 8.43, ancho_pt: 48 });
  assert.equal(d.columnas[1].columna, "C");
  assert.deepEqual(d.filas_no_estandar, [{ fila: 1, alto_pt: 30 }, { fila: 3, oculta: true }]);
  assert.deepEqual(d.celdas_combinadas, ["B1:C1"]);
  assert.equal(d.paneles_inmovilizados, "A1");
});

test("escribir_rango: bloquea fórmulas en español, fuerza texto en códigos y reporta errores de celda", async () => {
  const { Excel, escrituras, ctx } = excelFalso();
  const ej = A.crearEjecutor(Excel);
  const mal = await ej("escribir_rango", { hoja: "Datos", rango: "D1", valores: [["=SUMA(B2:B3)"]] });
  assert.match(mal.error, /No escribí nada.*SUM/);
  assert.equal(escrituras.length, 0);
  // Simula un rango vacío que, tras escribir, contiene un error.
  const formatos = [];
  ctx.workbook.worksheets.getItem = () => ({ getRange: (dir) => ({
    address: `Datos!${dir}`, load() {}, formulas: [["", ""]], numberFormat: [["General", "General"]],
    set numberFormat(v) { formatos.push(v); }, get numberFormat() { return [["General", "General"]]; },
    values: [["00123", "#DIV/0!"]],
  }) });
  const r = await ej("escribir_rango", { hoja: "Datos", rango: "D1", valores: [["00123", "=1/0"]] });
  assert.equal(r.ok, true);
  assert.deepEqual(formatos[0], [["@", "General"]]);
  assert.deepEqual(r.texto_forzado, ["D1"]);
  assert.deepEqual(r.errores_en_celdas, ["E1 #DIV/0!"]);
});

test("guías de conocimiento: catálogo en el prompt, carga bajo demanda y sin rutas fuera", async () => {
  const { listarGuias } = await import("../server.mjs");
  const lista = listarGuias();
  assert.ok(lista.length >= 6);
  assert.ok(lista.every((g) => g.nombre && g.descripcion));
  assert.ok(lista.some((g) => g.nombre === "unidades-y-dimensiones"));
  const sp = A.construirSystemPrompt([], lista);
  assert.match(sp, /GUÍAS DE CONOCIMIENTO/);
  assert.match(sp, /PUNTOS/);
  const s = await levantar(getConfig({}), async () => {});
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    assert.equal((await (await fetchReal(base + "/api/guias")).json()).length, lista.length);
    const ej = A.crearEjecutor(excelFalso().Excel, { baseUrl: base, fetch: fetchReal });
    const g = await ej("leer_guia", { nombre: "unidades-y-dimensiones" });
    assert.match(g.contenido, /8,43 car\. → 64 px → 48 pt/);
    assert.match((await ej("leer_guia", { nombre: "../server" })).error, /No existe/);
  } finally { s.close(); }
});

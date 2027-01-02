// Menos vueltas: herramientas de tabla y gráfico, varias acciones por respuesta con freno ante errores,
// la hoja activa dentro del mensaje y la revisión que la aplicación hace sola al cerrar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const A = require("../src/agent.js");
const { crearExcelFalso } = require("./excel-falso.js");

const VENTAS = { A1: "Mes", B1: "Ventas", C1: "Costo", D1: "Margen %", A2: "Enero", B2: 120500, C2: 81200, D2: 0.33, A3: "Febrero", B3: 131800, C3: 90100, D3: 0.32, A4: "Total", B4: 252300, C4: 171300, D4: 0.32 };
const libro = (celdas = VENTAS) => { const x = crearExcelFalso({ hojas: { Datos: { ...celdas } } }); return { x, ej: A.crearEjecutor(x.Excel) }; };
const graficos = (x, hoja = "Datos") => x.libro.hojas.find(h => h.nombre === hoja).graficos;

test("presentar_tabla: encabezado, total, alineación, formatos por letra o encabezado y anchos en una llamada", async () => {
  const { x, ej } = libro();
  const r = await ej("presentar_tabla", { hoja: "Datos", rango: "A1:D4", formatos: { B: "#,##0", "margen %": "0.0%", Z: "0" } });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.fila_total, true);
  assert.match(r.aviso, /«Z»/);
  assert.equal(x.formato("Datos", "B2"), "#,##0");
  assert.equal(x.formato("Datos", "D4"), "0.0%");
  assert.equal(x.formato("Datos", "B1"), undefined, "el encabezado no lleva formato de número");
  assert.equal(x.estilo("Datos", "A1").fill, "#DDEBF7");
  assert.equal(x.estilo("Datos", "A1").halign, "Left");
  assert.equal(x.estilo("Datos", "B1").halign, "Right");
  assert.equal(x.estilo("Datos", "B4").bold, true);
  assert.equal(x.estilo("Datos", "B4")["EdgeTop.style"], "Continuous");
  assert.equal(x.estilo("Datos", "B3").bold, undefined);
  assert.equal(x.celda("Datos", "B2"), 120500, "no cambia los datos");
});

test("presentar_tabla respeta el color y los anchos que ya tenía el libro", async () => {
  const { x, ej } = libro();
  await ej("dar_formato", { hoja: "Datos", rango: "A1:D1", color_fondo: "#1F3864" });
  await ej("dar_formato", { hoja: "Datos", rango: "B1:B4", ancho_columna: 30 });
  const ancho = x.ancho("Datos", "B");
  await ej("presentar_tabla", { hoja: "Datos", rango: "A1:D4" });
  assert.equal(x.estilo("Datos", "A1").fill, "#1F3864");
  assert.equal(x.ancho("Datos", "B"), ancho);
  assert.match((await ej("presentar_tabla", { hoja: "Datos", rango: "A1:D1" })).error, /encabezado/);
});

test("crear_grafico: queda completo, a la derecha de los datos, y Deshacer lo quita", async () => {
  const { x, ej } = libro(); ej.nuevoTurno();
  const r = await ej("crear_grafico", { hoja: "Datos", datos: "A1:C3", tipo: "columnas", titulo: "Ventas y costo", formato_eje: "#,##0" });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(r.series, ["Ventas", "Costo"]);
  assert.match(r.ubicado, /^Datos!F1:/);
  const g = graficos(x)[0];
  assert.equal(g.chartType, "ColumnClustered");
  assert.equal(g.title.text, "Ventas y costo");
  assert.equal(g.legend.visible, true);
  assert.equal(g.axes.valueAxis.minimum, 0);
  assert.equal(g.axes.valueAxis.numberFormat, "#,##0");
  assert.deepEqual(await ej.deshacerUltimoTurno(), { revertidos: 1 });
  assert.equal(graficos(x).length, 0);
});

test("crear_grafico no tapa datos ni otro gráfico aunque se lo pidan ahí", async () => {
  const { x, ej } = libro();
  const a = await ej("crear_grafico", { hoja: "Datos", datos: "A1:C3", tipo: "lineas", titulo: "Uno", celda_inicio: "C2" });
  assert.match(a.ubicado, /^Datos!F2:/); assert.match(a.aviso, /tapaba/);
  const b = await ej("crear_grafico", { hoja: "Datos", datos: "A1:B3", tipo: "barras", titulo: "Dos", celda_inicio: "G4" });
  const [p, q] = graficos(x);
  assert.ok(q.top >= p.top + p.height || q.left >= p.left + p.width, b.ubicado);
});

test("crear_grafico: con años como categorías no los dibuja como una serie más, y acepta columnas separadas", async () => {
  const { x, ej } = libro({ A1: "Año", B1: "Ventas", C1: "Costo", D1: "Utilidad", A2: 2024, B2: 10, C2: 7, D2: 3, A3: 2025, B3: 12, C3: 8, D3: 4 });
  const a = await ej("crear_grafico", { hoja: "Datos", datos: "A1:C3", tipo: "columnas", titulo: "T" });
  assert.equal(a.ok, true, a.error);
  let s = graficos(x)[0].series.items;
  assert.deepEqual(s.map(q => [q.name, q.valores, q.categorias]), [["Ventas", "Datos!B2:B3", "Datos!A2:A3"], ["Costo", "Datos!C2:C3", "Datos!A2:A3"]]);
  await ej("crear_grafico", { hoja: "Datos", datos: "A1:A3, D1:D3, B1:B3", tipo: "lineas", titulo: "U" });
  s = graficos(x)[1].series.items;
  assert.deepEqual(s.map(q => [q.name, q.valores]), [["Utilidad", "Datos!D2:D3"], ["Ventas", "Datos!B2:B3"]]);
});

test("crear_grafico explica lo que no puede graficar y avisa si entra la fila de total", async () => {
  const { x, ej } = libro({ ...VENTAS, E1: "Nota", E2: "ok" });
  assert.match((await ej("crear_grafico", { hoja: "Datos", datos: "A1:C3", tipo: "circular", titulo: "T" })).error, /una sola serie/);
  assert.match((await ej("crear_grafico", { hoja: "Datos", datos: "A1:A3,E1:E3", tipo: "columnas", titulo: "T" })).error, /No hay números en: Nota/);
  assert.match((await ej("crear_grafico", { hoja: "Datos", datos: "A1:A3,B1:B4", tipo: "columnas", titulo: "T" })).error, /mismas filas/);
  assert.match((await ej("crear_grafico", { hoja: "Datos", datos: "A1:C3", tipo: "radar", titulo: "T" })).error, /no disponible/);
  assert.equal(graficos(x).length, 0);
  assert.match((await ej("crear_grafico", { hoja: "Datos", datos: "A1:C4", tipo: "columnas", titulo: "T" })).aviso, /fila de total/);
});

test("las herramientas nuevas piden confirmación en el modo «siempre» y no llegan a los roles de solo lectura ni a otros libros", () => {
  for (const n of ["presentar_tabla", "crear_grafico"]) {
    assert.equal(A.requiereConfirmacion("siempre", n, {}), true);
    assert.equal(A.requiereConfirmacion("riesgosas", n, {}), false);
    for (const rol of ["revisor", "verificador"]) assert.ok(!A.herramientasPara(rol).some(t => t.function.name === n));
    assert.ok(!A.REMOTAS.includes(n));
  }
});

// ---------- El bucle ----------
const tc = (id, name, args) => ({ id, type: "function", function: { name, arguments: JSON.stringify(args || {}) } });
function guion(...pasos) {
  const cuerpos = []; let n = 0;
  return { cuerpos, fetch: async (_u, init) => {
    cuerpos.push(JSON.parse(init.body)); const p = pasos[n++]; if (!p) throw new Error("llamada de más");
    return new Response(JSON.stringify({ choices: [{ message: { role: "assistant", ...p }, finish_reason: p.tool_calls ? "tool_calls" : "stop" }] }), { headers: { "Content-Type": "application/json" } });
  } };
}
const hist = (p) => [{ role: "system", content: "s" }, { role: "user", content: p }];
const resultados = (h) => h.filter(m => m.role === "tool").map(m => JSON.parse(m.content));

test("tabla, formato y gráfico en una sola respuesta: dos llamadas al modelo y una revisión automática", async () => {
  const { x, ej } = libro({ A1: "Mes", B1: "Ventas", A2: "Enero", B2: 10, A3: "Febrero", B3: 12 }); ej.nuevoTurno();
  const g = guion({ content: "Agrego el total, la presento y grafico.", tool_calls: [
    tc("1", "escribir_rango", { hoja: "Datos", rango: "A4", valores: [["Total", "=SUM(B2:B3)"]] }),
    tc("2", "presentar_tabla", { hoja: "Datos", rango: "A1:B4", formatos: { B: "#,##0" } }),
    tc("3", "crear_grafico", { hoja: "Datos", datos: "A1:B3", tipo: "columnas", titulo: "Ventas" })] }, { content: "Listo." });
  const vistas = [];
  const r = await A.ejecutarAgente(hist("Agrega un total, dale formato y grafica"), ej, { fetch: g.fetch, stream: false }, { alResultado: n => vistas.push(n) });
  assert.equal(r.texto, "Listo.");
  assert.equal(g.cuerpos.length, 2);
  assert.deepEqual(vistas, ["escribir_rango", "presentar_tabla", "crear_grafico", "diagnostico_libro", "revisar_vista"]);
  assert.equal(graficos(x).length, 1);
});

test("si una acción falla, las que escriben después no se hacen; las lecturas sí", async () => {
  const { x, ej } = libro(), h = hist("Cambia");
  const g = guion({ content: "", tool_calls: [
    tc("1", "escribir_rango", { hoja: "Datos", rango: "B2", valores: [[1]] }),   // ocupada: la protección la rechaza
    tc("2", "leer_rango", { hoja: "Datos", rango: "B2" }),
    tc("3", "escribir_rango", { hoja: "Datos", rango: "F2", valores: [[1]] }),
    tc("4", "crear_grafico", { hoja: "Datos", datos: "A1:B3", tipo: "columnas", titulo: "T" })] }, { content: "No pude." });
  await A.ejecutarAgente(h, ej, { fetch: g.fetch, stream: false }, {});
  const [a, b, c, d] = resultados(h);
  assert.match(a.error, /Protección/); assert.deepEqual(b.valores, [[120500]]);
  for (const o of [c, d]) { assert.equal(o.omitida, true); assert.match(o.error, /falló una acción anterior.*escribir_rango/); }
  assert.equal(x.celda("Datos", "F2"), undefined); assert.equal(graficos(x).length, 0);
});

test("una fórmula con error y un cambio rechazado también frenan lo que sigue", async () => {
  const { x, ej } = libro(), h = hist("Calcula");
  let g = guion({ content: "", tool_calls: [tc("1", "escribir_rango", { hoja: "Datos", rango: "F2", valores: [["=B2/0"]] }), tc("2", "escribir_rango", { hoja: "Datos", rango: "G2", valores: [["=F2"]] })] },
    { content: "Corrijo.", tool_calls: [tc("3", "escribir_rango", { hoja: "Datos", rango: "F2", valores: [["=B2/2"]], sobrescribir: true })] }, { content: "Listo." });
  await A.ejecutarAgente(h, ej, { fetch: g.fetch, stream: false }, {});
  assert.match(resultados(h)[1].error, /errores de Excel \(F2/);
  assert.equal(x.celda("Datos", "G2"), undefined); assert.equal(x.celda("Datos", "F2"), "=B2/2");
  const h2 = hist("Cambia"), pedidas = [];
  g = guion({ content: "", tool_calls: [tc("1", "escribir_rango", { hoja: "Datos", rango: "B2", valores: [[1]], sobrescribir: true }), tc("2", "escribir_rango", { hoja: "Datos", rango: "B3", valores: [[1]], sobrescribir: true })] }, { content: "De acuerdo." });
  await A.ejecutarAgente(h2, ej, { fetch: g.fetch, stream: false }, { confirmar: async (_n, a) => { pedidas.push(a.rango); return false; } });
  assert.deepEqual(pedidas, ["B2"], "tras un rechazo no se pide confirmar lo siguiente");
  assert.equal(x.celda("Datos", "B3"), 131800);
});

test("lo que se decidió antes de conocer la respuesta de la persona no se escribe", async () => {
  const { x, ej } = libro(), h = hist("Pregúntame la tasa y escríbela");
  const g = guion({ content: "", tool_calls: [tc("1", "preguntar_usuario", { pregunta: "¿Qué tasa?" }), tc("2", "escribir_rango", { hoja: "Datos", rango: "F2", valores: [[0.18]] })] },
    { content: "", tool_calls: [tc("3", "escribir_rango", { hoja: "Datos", rango: "F2", valores: [[0.1]] })] }, { content: "Listo." });
  await A.ejecutarAgente(h, ej, { fetch: g.fetch, stream: false }, { preguntar: async () => "10%" });
  assert.match(resultados(h)[1].error, /antes de conocer la respuesta/);
  assert.equal(x.celda("Datos", "F2"), 0.1);
});

test("la revisión al cerrar vuelve una sola vez al modelo, y solo con señales de las hojas que tocó", async () => {
  const x = crearExcelFalso({ hojas: { Datos: { A1: "Ventas", B1: 10 }, Vieja: { A1: "Error de antes", B1: "=1/0" } } }), ej = A.crearEjecutor(x.Excel);
  const fx = { content: "", tool_calls: [tc("1", "escribir_rango", { hoja: "Datos", rango: "B2", valores: [["=B1*2"]] })] };
  let g = guion(fx, { content: "Listo." });
  let r = await A.ejecutarAgente(hist("Duplica"), ej, { fetch: g.fetch, stream: false }, {});
  assert.equal(g.cuerpos.length, 2, "el error de otra hoja no se le manda a corregir");
  assert.match(r.texto, /1 errores de Excel\) en «Vieja»\./, "pero la persona lo ve, con la hoja");
  g = guion({ content: "", tool_calls: [tc("1", "escribir_rango", { hoja: "Datos", rango: "B3", valores: [["=B1/0"]] })] }, { content: "Listo." }, { content: "Queda un error por falta de dato." });
  r = await A.ejecutarAgente(hist("Divide"), ej, { fetch: g.fetch, stream: false }, {});
  assert.equal(g.cuerpos.length, 3);
  const aviso = g.cuerpos[2].messages.at(-1);
  assert.equal(aviso.role, "user"); assert.match(aviso.content, /Revisión automática[\s\S]*"hoja":"Datos"/); assert.doesNotMatch(aviso.content, /Vieja/);
  assert.match(r.texto, /Queda un error/);
});

test("la hoja activa viaja en el mensaje si es chica, y se quita de los pedidos anteriores", async () => {
  const { x } = libro({ A1: "Mes", B1: "Ventas", A2: "Enero", B2: 10, B3: "=B2*2" });
  const o = await A.hojaActiva(x.Excel);
  assert.equal(o.hoja, "Datos"); assert.equal(o.rango, "A1:B3"); assert.deepEqual(o.formulas, { B3: "=B2*2" });
  const t = A.textoHojaActiva(o) + "\n\nPEDIDO DEL USUARIO:\nhola";
  const m = A.prepararMensajes([{ role: "user", content: t }, { role: "assistant", content: "ok" }, { role: "user", content: t }]);
  assert.doesNotMatch(m[0].content, /Enero/); assert.match(m[0].content, /pedido anterior[\s\S]*PEDIDO DEL USUARIO:\nhola/);
  assert.equal(m[2].content, t);
  const grande = {}; for (let i = 1; i <= 500; i++) grande["A" + i] = i;
  assert.equal(await A.hojaActiva(libro(grande).x.Excel), null);
  assert.equal(await A.hojaActiva(libro({}).x.Excel), null);
  assert.equal(A.textoHojaActiva(null), "");
});

// Revisión visual: lo que se mide de las celdas, lo que ve el modelo en la captura y cuándo vuelve al agente.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import http from "node:http";
import { createHandler, getConfig } from "../server.mjs";
const require = createRequire(import.meta.url);
const A = require("../src/agent.js");
const { crearExcelFalso } = require("./excel-falso.js");

const zona = (values, extra = {}) => ({ col: 1, fila: 1, values, text: values.map(f => f.map(String)), formatos: values.map(f => f.map(v => typeof v === "number" ? "#,##0" : "General")),
  anchos: values[0].map(() => 80), altos: values.map(() => 15), ocultas: values[0].map(() => false), ajuste: values[0].map(() => false), izquierda: 0, arriba: 0, graficos: [], ...extra });
const ques = z => A.medirVista(z).map(d => `${d.que} @ ${d.donde}`);

test("medirVista: una tabla bien presentada no tiene defectos", () => {
  assert.deepEqual(ques(zona([["Mes", "Ventas", "Costo"], ["Enero", 1200, 800], ["Febrero", 1300, 900]])), []);
});

test("medirVista: cifras que no entran, sin formato junto a otras con formato, y textos tapados", () => {
  const z = zona([["Mes", "Ventas", "Costo"], ["Enero", 120500, 81200], ["Un nombre de mes larguísimo que no entra", 131800, 90100]], { anchos: [48, 30, 80] });
  z.text[1][1] = z.text[2][1] = "####"; z.formatos[2][2] = "General";
  const r = A.medirVista(z);
  assert.deepEqual(r.map(d => d.donde), ["B2, B3", "C3", "A3"]);
  assert.match(r[0].arreglo, /columna B/);
  assert.ok(r.every(d => d.medido));
  z.ajuste[0] = true;
  assert.equal(A.medirVista(z).length, 2, "con ajuste de texto no está cortado");
});

test("medirVista: detecta el #### aunque Excel devuelva el texto completo, sin confundir lo que sí entra", () => {
  const v = [["Mes", "Ventas"], ["Enero", 1241700], ["Febrero", 1339300]], z = zona(v, { anchos: [60, 30] });
  z.formatos[1][1] = "General";
  assert.deepEqual(ques(z), ["Se ve #### porque la cifra no entra en la columna @ B2, B3"]);
  const ok = zona([["Mes", "Tasa"], ["Enero", 12345], ["Febrero", 0.302722]], { anchos: [60, 30] }); ok.formatos = ok.values.map(f => f.map(() => "General"));
  ok.text[2][1] = "0.3027";
  assert.deepEqual(ques(ok), []);
});

test("medirVista: años, códigos y cifras sueltas no son defectos; los decimales de más, sí", () => {
  const z = zona([["Año", "Código", "Tasa"], [2026, 104512, 0.18], [2027, 104513, 0.2]]);
  z.formatos = z.values.map(f => f.map(() => "General"));
  assert.deepEqual(ques(z), []);
  z.values[1][2] = 732506.7502; z.text[1][2] = "732506.75021";
  assert.equal(A.medirVista(z)[0].donde, "C2");
});

test("medirVista: un gráfico que tapa datos o a otro gráfico, pero no uno que apenas roza", () => {
  const z = zona([["Mes", "Ventas"], ["Enero", 10]]);
  z.graficos = [{ nombre: "G1", left: 161, top: 0, width: 200, height: 100 }];
  assert.deepEqual(ques(z), []);
  z.graficos = [{ nombre: "G1", left: 100, top: 10, width: 200, height: 100 }, { nombre: "G2", left: 250, top: 50, width: 200, height: 100 }];
  assert.deepEqual(ques(z), ["El gráfico «G1» tapa celdas con datos @ B1, B2", "Dos gráficos están encimados @ «G1», «G2»"]);
});

test("medirVista: una columna de cifras mucho más ancha que las demás; un ancho parejo no es defecto", () => {
  const v = [["Mes", "Ventas", "Costo", "Margen"], ["Enero", 1200, 800, 400], ["Febrero", 1300, 900, 400]];
  assert.deepEqual(ques(zona(v, { anchos: [60, 55, 170, 55] })), ["Columna mucho más ancha que sus cifras @ C"]);
  assert.deepEqual(ques(zona(v, { anchos: [60, 120, 120, 120] })), []);
});

// ---------- La herramienta, con un servidor simulado ----------
const VENTAS = { A1: "Mes", B1: "Ventas", A2: "Enero", B2: 120500, A3: "Febrero", B3: 131800 };
function montar(defectos, celdas = VENTAS, op = {}) {
  const x = crearExcelFalso({ hojas: { Datos: { ...celdas } } }), pedidos = [];
  const fetch = async (ruta, init) => {
    const c = JSON.parse(init.body); pedidos.push([ruta, c]);
    if (ruta === "/api/archivos") return Response.json({ archivo: "salidas/" + c.nombre });
    const d = typeof defectos === "function" ? defectos(pedidos.filter(p => p[0] === "/api/vision").length, c) : defectos;
    return d ? Response.json({ modelo: "ojo", defectos: d }) : Response.json({ error: "el modelo no lee imágenes" }, { status: 502 });
  };
  return { x, pedidos, hoja: x.libro.hojas[0], ej: A.crearEjecutor(x.Excel, { fetch, ...op }), miradas: () => pedidos.filter(p => p[0] === "/api/vision").length };
}

test("revisar_vista junta lo medido y lo visto, captura también el gráfico y no cuenta dos veces el ####", async () => {
  const { x, ej, hoja, pedidos } = montar((_n, c) => /gráfico «/.test(c.pregunta) ? [{ que: "Leyenda cortada", donde: "abajo" }] : [{ que: "Se ve ### en Ventas", donde: "B" }, { que: "Título cortado", donde: "A1" }]);
  hoja.anchos[2] = 20;
  await ej("crear_grafico", { hoja: "Datos", datos: "A1:B3", tipo: "columnas", titulo: "Ventas" });
  const r = await ej("revisar_vista", { hoja: "Datos" });
  assert.equal(r.vista, true); assert.equal(r.modelo, "ojo"); assert.equal(r.rango, "A1:B3");
  assert.deepEqual(r.defectos.map(d => d.que), ["Se ve #### porque la cifra no entra en la columna", "Título cortado", "Leyenda cortada"]);
  assert.match(r.defectos[2].donde, /Gráfico 1.*abajo/);
  assert.deepEqual(x.libro.capturas, ["Datos!A1:B3", "Datos!Gráfico 1"]);
  assert.ok(pedidos.filter(p => p[0] === "/api/vision").every(p => p[1].salida === "defectos"));
  assert.ok(pedidos.filter(p => p[0] === "/api/archivos").every(p => p[1].carpeta === "salidas" && p[1].reemplazar));
});

test("revisar_vista sin hoja: lo visible en pantalla, o la selección si la persona marcó un bloque", async () => {
  const m = montar([], VENTAS, { rangoVisible: ctx => ctx.workbook.worksheets.getActiveWorksheet().getRange("A1:D9") });
  assert.equal((await m.ej("revisar_vista", {})).rango, "A1:B3", "lo visible, ceñido a los datos");
  m.x.libro.seleccion = { h: m.hoja, dir: "A1:B2" };
  assert.equal((await m.ej("revisar_vista", {})).rango, "A1:B2");
  m.x.libro.seleccion = null; m.x.libro.graficoSeleccionado = true;
  assert.equal((await m.ej("revisar_vista", {})).rango, "A1:B3", "con un gráfico seleccionado usa lo visible");
  const sin = montar([]);
  assert.equal((await sin.ej("revisar_vista", {})).rango, "A1:B3", "sin esa función de Excel, el rango usado");
  assert.match((await montar([], {}).ej("revisar_vista", {})).aviso, /vacía/);
});

test("si el modelo no ve imágenes queda lo medido, y la revisión automática no insiste", async () => {
  const { ej, hoja, miradas } = montar(null); hoja.anchos[2] = 20;
  const r = await ej("revisar_vista", { hoja: "Datos", automatica: true });
  assert.equal(r.vista, false); assert.equal(r.defectos.length, 1); assert.match(r.aviso, /No pude mirar la captura.*no lee imágenes/);
  await ej("revisar_vista", { hoja: "Datos", automatica: true });
  assert.equal(miradas(), 1);
  await ej("revisar_vista", { hoja: "Datos" });
  assert.equal(miradas(), 2, "el botón sí vuelve a intentar");
});

// ---------- En el bucle del agente ----------
const tc = (id, name, args) => ({ id, type: "function", function: { name, arguments: JSON.stringify(args) } });
function guion(...pasos) {
  const cuerpos = []; let n = 0;
  return { cuerpos, fetch: async (_u, init) => {
    cuerpos.push(JSON.parse(init.body)); const p = pasos[n++]; if (!p) throw new Error("llamada de más");
    return Response.json({ choices: [{ message: { role: "assistant", ...p }, finish_reason: p.tool_calls ? "tool_calls" : "stop" }] });
  } };
}
const hist = p => [{ role: "system", content: "s" }, { role: "user", content: p }];
const formato = (id, rango = "A1:B3") => ({ content: "", tool_calls: [tc(id, "dar_formato", { hoja: "Datos", rango, formato_numero: "#,##0" })] });

test("tras dar formato mira, pide corregir una vez, vuelve a mirar y dice lo que quedó; lo que solo se vio en la captura no se afirma", async () => {
  const m = montar(n => n === 1 ? [{ que: "Columna A muy ancha", donde: "A" }] : [{ que: "Título cortado.", donde: "A1" }]);
  m.hoja.anchos[2] = 20;
  const g = guion(formato("1"), { content: "Listo." }, formato("2", "A1:A3"), { content: "Ajusté la columna." }), vistos = [];
  const r = await A.ejecutarAgente(hist("Dale formato"), m.ej, { fetch: g.fetch, stream: false }, { alResultado: n => vistos.push(n) });
  assert.deepEqual(vistos, ["dar_formato", "revisar_vista", "dar_formato", "revisar_vista"]);
  const aviso = g.cuerpos[2].messages.at(-1);
  assert.match(aviso.content, /Columna A muy ancha/); assert.match(aviso.content, /cambia solo el formato/);
  assert.match(r.texto, /^Ajusté la columna\.\n\nRevisé cómo se ve y todavía queda por mejorar: Se ve #### porque la cifra no entra en la columna \(B2, B3\)\.$/);
  assert.equal(m.miradas(), 2);
});

test("si se ve bien no agrega llamadas ni texto; si el modelo descarta el defecto, tampoco vuelve a mirar", async () => {
  let m = montar([]), g = guion(formato("1"), { content: "Listo." });
  assert.equal((await A.ejecutarAgente(hist("Dale formato"), m.ej, { fetch: g.fetch, stream: false }, {})).texto, "Listo.");
  assert.equal(g.cuerpos.length, 2); assert.equal(m.miradas(), 1);
  m = montar([{ que: "Algo que no existe" }]); g = guion(formato("1"), { content: "Listo." }, { content: "Quedó con formato de miles." });
  assert.equal((await A.ejecutarAgente(hist("Dale formato"), m.ej, { fetch: g.fetch, stream: false }, {})).texto, "Quedó con formato de miles.");
  assert.equal(m.miradas(), 1);
});

test("si el modelo ya miró toda la zona y se ve bien, no se mira otra vez; si miró solo una parte, sí", async () => {
  for (const [rango, miradas] of [["A1:B3", 1], ["A1:A3", 2]]) {
    const m = montar([]), g = guion(formato("1"), { content: "", tool_calls: [tc("2", "revisar_vista", { hoja: "Datos", rango })] }, { content: "Listo." });
    await A.ejecutarAgente(hist("Dale formato"), m.ej, { fetch: g.fetch, stream: false }, {});
    assert.equal(m.miradas(), miradas, rango);
  }
});

test("escribir datos sin presentarlos, o un rol del panel, no dispara la revisión visual", async () => {
  const m = montar([{ que: "x" }]);
  const g = guion({ content: "", tool_calls: [tc("1", "escribir_rango", { hoja: "Datos", rango: "D1", valores: [["Nota"]] })] }, { content: "Listo." });
  await A.ejecutarAgente(hist("Escribe"), m.ej, { fetch: g.fetch, stream: false }, {});
  assert.equal(m.miradas(), 0);
});

test("soloFormato: no deja cambiar cifras, ni con herramientas ni con código", async () => {
  const m = montar([]), h = hist("Corregir el formato");
  const g = guion({ content: "", tool_calls: [tc("1", "escribir_rango", { hoja: "Datos", rango: "B2", valores: [[1]], sobrescribir: true })] },
    { content: "", tool_calls: [tc("2", "ejecutar_officejs", { codigo: "context.workbook.worksheets.getItem('Datos').getRange('B2').values=[[1]];", descripcion: "x" })] }, { content: "No lo cambié." });
  await A.ejecutarAgente(h, m.ej, { fetch: g.fetch, stream: false, soloFormato: true, confirmacion: "nunca" }, {});
  for (const t of h.filter(x => x.role === "tool")) assert.match(t.content, /solo se corrige el formato/);
  assert.equal(m.x.celda("Datos", "B2"), 120500);
  assert.ok(g.cuerpos[0].tools.every(t => A.SOLO_FORMATO.includes(t.function.name)));
});

test("lo visible en pantalla se ciñe a los datos y al gráfico que toca", async () => {
  const { x, ej } = montar([], VENTAS, { rangoVisible: ctx => ctx.workbook.worksheets.getActiveWorksheet().getRange("A1:T36") });
  assert.equal((await ej("revisar_vista", {})).rango, "A1:B3");
  await ej("crear_grafico", { hoja: "Datos", datos: "A1:B3", tipo: "columnas", titulo: "T" });
  const g = x.libro.hojas[0].graficos[0], r = await ej("revisar_vista", {});
  assert.equal(r.graficos, 1); assert.notEqual(r.rango, "A1:B3"); assert.notEqual(r.rango, "A1:T36");
  assert.ok(g.left > 0);
});

test("soloFormato «celdas»: sin gráficos no se ofrece ni se acepta código", async () => {
  const m = montar([]), h = hist("Corregir el formato");
  const g = guion({ content: "", tool_calls: [tc("1", "ejecutar_officejs", { codigo: "return 1;", descripcion: "x" })] }, { content: "Nada." });
  await A.ejecutarAgente(h, m.ej, { fetch: g.fetch, stream: false, soloFormato: "celdas", confirmacion: "nunca" }, {});
  assert.ok(!g.cuerpos[0].tools.some(t => t.function.name === "ejecutar_officejs"));
  assert.match(h.find(x => x.role === "tool").content, /solo se corrige el formato/);
});

test("Deshacer devuelve el formato que tenía la persona, con las celdas sin relleno", async () => {
  const { x, ej, hoja } = montar([]);
  Object.assign(hoja.estilos, { A1: { fill: "#1F3864", bold: true, halign: "Center" } }); hoja.formatos.B2 = "0.0"; hoja.anchos[2] = 90;
  await ej("crear_grafico", { hoja: "Datos", datos: "A1:B3", tipo: "columnas", titulo: "T" });
  const g = hoja.graficos[0], antes = g.left;
  ej.nuevoTurno(); assert.equal(await ej.guardarFormato("Datos", "A1:B3"), true); assert.equal(ej.guardoFormato(), true);
  await ej("dar_formato", { hoja: "Datos", rango: "A1:B3", color_fondo: "#FFFF00", negrita: false, formato_numero: "#,##0", ancho_columna: 40 }); g.left = 999;
  assert.equal((await ej.deshacerUltimoTurno()).revertidos, 1);
  assert.equal(x.estilo("Datos", "A1").fill, "#1F3864"); assert.equal(x.estilo("Datos", "A1").bold, true); assert.equal(x.estilo("Datos", "A1").halign, "Center");
  assert.equal(x.estilo("Datos", "B2").fill, undefined, "sin relleno, no blanco");
  assert.equal(x.formato("Datos", "B2"), "0.0"); assert.equal(x.ancho("Datos", "B"), 90); assert.equal(g.left, antes);
  assert.equal(x.celda("Datos", "B2"), 120500);
});

test("/api/vision con salida=defectos: instrucciones propias, sin razonar, y solo acepta la lista", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vista-")), cuerpos = []; let respuesta = '{"defectos":[{"que":"####","donde":"B"}]}';
  const srv = http.createServer(createHandler(getConfig({ LLM_BASE_URL: "https://openrouter.ai/api/v1", LLM_API_KEY: "k", LLM_MODEL: "deepseek/deepseek-v4.1-flash-1214", LLM_REASONING_EFFORT: "high", TRABAJO_DIR: dir, MEMORIA_FILE: path.join(dir, "m.md") }),
    async (_u, init) => { cuerpos.push(JSON.parse(init.body)); return Response.json({ choices: [{ message: { content: respuesta }, finish_reason: "stop" }] }); }));
  await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}`, post = (r, c) => fetch(base + r, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) });
  try {
    const { archivo } = await (await post("/api/archivos", { nombre: "v.png", carpeta: "salidas", datos: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==" })).json();
    let r = await post("/api/vision", { archivo, salida: "defectos", pregunta: "Captura." });
    assert.deepEqual(await r.json(), { modelo: "deepseek/deepseek-v4.1-flash-1214", defectos: [{ que: "####", donde: "B", arreglo: "" }] });
    assert.deepEqual(cuerpos[0].reasoning, { effort: "none" }, "el esfuerzo fijo en alto no aplica aquí");
    assert.match(cuerpos[0].messages[0].content, /no propongas cambiar cifras ni textos/);
    respuesta = "Se ve bien.";
    r = await post("/api/vision", { archivo, salida: "defectos", pregunta: "Captura." });
    assert.equal(r.status, 502);
  } finally { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

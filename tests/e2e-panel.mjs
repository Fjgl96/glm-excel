import { cargarPlaywright } from '../scripts/requisitos-e2e.mjs';
// Prueba completa del panel en un navegador real (Chromium con Playwright), sin Excel y sin gastar API:
//  - un proveedor simulado responde por streaming siguiendo la receta de la skill inmobiliaria,
//  - Office.js y Excel se simulan con tests/excel-falso.js,
//  - se recorre: pedido completo, Deshacer, pregunta con opciones, confirmación rechazada, Detener
//    el panel de agentes (revisor → backlog → ejecutor → verificador independiente) y, con Python,
//    adjuntos (CSV y captura pegada), Python real, visión simulada, importación, 👎 con comentario y «No conforme».
// Uso: node tests/e2e-panel.mjs [carpeta-de-capturas]   (requiere el paquete playwright)
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CAPTURAS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "glm-e2e-"));
let chromium;
try { ({ chromium } = cargarPlaywright()); } catch (e) { console.error(e.message); process.exit(1); }

// ---------- Proveedor simulado (streaming estilo GLM) ----------
const md = fs.readFileSync(path.join(ROOT, "skills/proyecto-inmobiliario/SKILL.md"), "utf8");
// CRLF o LF, según cómo convierta los finales de línea Git al bajar los archivos.
const sinCR = (s) => s.replace(/\r\n/g, "\n");
const JSONS = [...md.matchAll(/```json\r?\n([\s\S]*?)```/g)].map((m) => JSON.parse(sinCR(m[1])));
const CODIGO = [...md.matchAll(/```js\r?\n([\s\S]*?)```/g)].map((m) => sinCR(m[1]))[0];
const plan = (n) => ["Supuestos", "Flujo (primera columna)", "Extender a 12 trimestres", "Resumen", "Formato", "Verificación"]
  .map((texto, i) => ({ texto, estado: i < n ? "hecho" : i === n ? "en_curso" : "pendiente" }));
const tc = (nombre, args) => ({ nombre, args });

const GUIONES = {
  inmobiliario: [
    { razon: "El pedido encaja con la skill de proyecto inmobiliario. La cargo primero.", texto: "Cargo la receta del modelo inmobiliario.", tools: [tc("leer_skill", { nombre: "proyecto-inmobiliario" })] },
    { razon: "Paso 1: supuestos con los valores por defecto.", texto: "Escribo los supuestos.", tools: [tc("plan_pasos", { pasos: plan(0) }), tc("escribir_rango", { hoja: "Supuestos", rango: "A1", valores: JSONS[0] })] },
    { razon: "Paso 2: flujo, primera columna.", texto: "Armo el flujo con la primera columna de periodo.", tools: [tc("plan_pasos", { pasos: plan(1) }), tc("escribir_rango", { hoja: "Flujo", rango: "A1", valores: JSONS[1] })] },
    { razon: "Paso 3: extender.", texto: "Extiendo las fórmulas a los 12 trimestres.", tools: [tc("plan_pasos", { pasos: plan(2) }), tc("copiar_rango", { hoja_origen: "Flujo", origen: "C2:C13", destino: "D2:N13", tipo: "formulas" })] },
    { razon: "Paso 4: resumen.", texto: "Calculo los indicadores.", tools: [tc("plan_pasos", { pasos: plan(3) }), tc("escribir_rango", { hoja: "Resumen", rango: "A1", valores: JSONS[2] })] },
    { razon: "Paso 5: formato.", texto: "Doy formato a las tres hojas.", tools: [tc("plan_pasos", { pasos: plan(4) }), tc("ejecutar_officejs", { descripcion: "Formato de las tres hojas", codigo: CODIGO })] },
    { razon: "Paso 6: verifico.", texto: "Verifico el resumen.", tools: [tc("plan_pasos", { pasos: plan(5) }), tc("leer_rango", { hoja: "Resumen", rango: "A1:B14" })] },
    { razon: "Todo cuadra.", texto: "Listo. Construí el modelo en tres hojas:\n- **Supuestos** (entradas en azul), **Flujo** (12 trimestres) y **Resumen**.\n- Ventas S/ 5,100,000 y utilidad neta S/ 766,335 (margen 15.0%).\n- VAN ≈ S/ 461,175; TIR anual ≈ 50.8%; exposición máxima S/ 1,060,000.\n- Valida precio por m², costo de construcción y plazos.", tools: [tc("plan_pasos", { pasos: plan(6) })] },
  ],
  vista: [
    { razon: "Solo formato.", texto: "", tools: [tc("dar_formato", { hoja: "Hoja1", rango: "B1:B2", formato_numero: "#,##0" })] },
    { razon: "Listo.", texto: "Puse separador de miles en la columna B.", tools: [] },
  ],
  pregunta: [
    { razon: "Falta la moneda.", texto: "", tools: [tc("preguntar_usuario", { pregunta: "¿En qué moneda trabajo?", opciones: ["Soles (S/)", "Dólares (USD)"] })] },
    { razon: "Respondió.", texto: "Perfecto, uso la moneda que elegiste.", tools: [] },
  ],
  riesgo: [
    { razon: "Necesito borrar.", texto: "Voy a limpiar el rango.", tools: [tc("ejecutar_officejs", { descripcion: "Borrar Hoja1!A1:B5", codigo: "context.workbook.worksheets.getItem('Hoja1').getRange('A1:B5').clear(); await context.sync(); return 'ok';" })] },
    { razon: "Rechazado.", texto: "Entendido: no borré nada.", tools: [] },
  ],
  lento: [{ razon: "Pienso despacio. ".repeat(60), texto: "No debería llegar aquí.", tools: [], lento: true }],
  // Panel de agentes: cada rol tiene su propio contexto (se reconoce por el prompt de sistema).
  revisor: [
    { razon: "D32 está en REVISAR: leo su causa.", texto: "Confirmo la causa del control en REVISAR.", tools: [tc("leer_rango", { hoja: "Modelo", rango: "B6:D8" })] },
    { razon: "Registro los hallazgos con evidencia.", texto: "Dejo los hallazgos en el backlog.", tools: [tc("backlog_agregar", { items: [
      { tipo: "Corregir", categoria: "Integridad", hallazgo: "El control «Calibración» (Modelo!D32) está en REVISAR: el ajuste D8 = 8.5 es menor que el precio D6 = 10.", accion: "Subir el ajuste D8 a 10.5.", ubicacion: "Modelo!D8, D32", severidad: "Alta", impacto: 3, esfuerzo: 1, criterio: "D8 ≥ D6 y D32 = OK" },
      { tipo: "Mejorar", categoria: "Supuestos", hallazgo: "El factor 0.85 de D8 está escrito dentro de la fórmula (=D6*0.85).", accion: "Llevar el factor a una celda de supuestos.", ubicacion: "Modelo!D8", severidad: "Media", impacto: 2, esfuerzo: 1, criterio: "D8 no tiene números fijos" },
      { tipo: "Rescatar", categoria: "Integridad", hallazgo: "Bloque de controles OK/REVISAR con bandera global.", ubicacion: "Modelo!D30:D32" },
    ] })] },
    { razon: "Listo.", texto: "**Controles:** 1 en OK y D32 en REVISAR (causa: D8 < D6).\n- **C-01** (P9): subir el ajuste D8; deja todos los controles en OK.\n- Rescatar: el bloque de controles.", tools: [] },
  ],
  ejecutor: [
    { razon: "Leo D8 y lo cambio.", texto: "Subo el ajuste del mes 1.", tools: [tc("escribir_rango", { hoja: "Modelo", rango: "D8", valores: [[10.5]], sobrescribir: true })] },
    { razon: "Informo.", texto: "- Modelo!D8: 8.5 → 10.5\n- D32 debería quedar en OK.", tools: [] },
  ],
  verificador: [
    { razon: "Compruebo el criterio leyendo el libro.", texto: "", tools: [tc("leer_rango", { hoja: "Modelo", rango: "D6:D8" })] },
    { razon: "Cumple.", texto: "", tools: [tc("veredicto", { cumple: true, evidencia: "D8 = 10.5 ≥ D6 = 10, por lo que D32 = OK" })] },
  ],
  // Adjuntos: Python real sobre el CSV, importación, lectura de la captura y su tabla al libro.
  archivos: [
    { razon: "Hay un CSV con ; y coma decimal: lo resumo con Python.", texto: "Resumo las ventas con Python.", tools: [tc("ejecutar_python", { descripcion: "Total por producto",
      codigo: "df = leer('ventas.csv')\nres = df.groupby('Producto', as_index=False)['Monto'].sum()\ntabla(res, 'ventas_por_producto')\nprint('total', round(df['Monto'].sum(), 2))" })] },
    { razon: "Llevo el resumen al libro.", texto: "", tools: [tc("importar_tabla", { archivo: "salidas/ventas_por_producto.csv", hoja: "Ventas por producto" })] },
    (m) => ({ razon: "Leo la captura.", texto: "Extraigo la tabla de la captura.", tools: [tc("ver_imagen", { archivo: captura(m), pregunta: "Extrae la tabla completa", salida: "tabla" })] }),
    (m) => ({ razon: "La paso al libro.", texto: "", tools: [tc("importar_tabla", { archivo: "salidas/" + captura(m).replace(/^archivos\//, "").replace(/\.png$/, "") + "-tabla.csv", hoja: "Desde foto" })] }),
    { razon: "Listo.", texto: "Listo: el total por producto está en «Ventas por producto» (A: 1,239.50 · B: 10.25; total 1,249.75) y la tabla de la captura en «Desde foto» (2 filas, suma 1,620.50).", tools: [] },
  ],
};
// Texto de un mensaje: string o lista de partes (texto + fotos).
const texto = (c) => (Array.isArray(c) ? c.map((p) => (p && p.type === "text" ? p.text : "")).join("\n") : String(c ?? ""));
function captura(mensajes) {
  const u = mensajes.filter((x) => x.role === "user").map((x) => texto(x.content)).join("\n");
  return (/"archivo":"(archivos\/captura-[^"]+\.png)"/.exec(u) || [])[1] || "archivos/captura.png";
}

function elegirGuion(mensajes) {
  const sistema = String(mensajes[0]?.content || "");
  const rol = /# Rol: REVISOR/.test(sistema) ? "revisor" : /# Rol: EJECUTOR/.test(sistema) ? "ejecutor" : /# Rol: VERIFICADOR/.test(sistema) ? "verificador" : null;
  if (rol) return GUIONES[rol][mensajes.filter((m) => m.role === "assistant").length] || { razon: "", texto: "(fin del guion)", tools: [] };
  let iUser = -1;
  mensajes.forEach((m, i) => { if (m.role === "user") iUser = i; });
  const pedido = texto(mensajes[iUser]?.content).toLowerCase();
  const nombre = /defectos de formato/.test(pedido) ? "vista" : /archivos adjuntos/.test(pedido) ? "archivos" : /inmobiliario/.test(pedido) ? "inmobiliario" : /moneda/.test(pedido) ? "pregunta" : /borra/.test(pedido) ? "riesgo" : "lento";
  const paso = mensajes.slice(iUser + 1).filter((m) => m.role === "assistant").length;
  const g = GUIONES[nombre][paso];
  return typeof g === "function" ? g(mensajes) : g || { razon: "", texto: "(fin del guion)", tools: [] };
}

const pedidos = [];
const visiones = [];
const miradas = [];
function proveedor() {
  return http.createServer(async (req, res) => {
    let cuerpo = "";
    for await (const c of req) cuerpo += c;
    const b = JSON.parse(cuerpo || "{}");
    // Visión (sin streaming, con la imagen en el mensaje): responde la tabla como CSV.
    if (b.stream === false && JSON.stringify(b.messages || []).includes("image_url")) {
      // Revisión visual: la primera mirada encuentra un defecto; después de corregir, ninguno.
      if (/Revisas cómo se ve/.test(JSON.stringify(b.messages[0]))) {
        miradas.push(b);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify({ defectos: miradas.length > 1 ? [] : [{ que: "La columna B no tiene separador de miles", donde: "Columna B", arreglo: "usar #,##0" }] }) } }] }));
        return;
      }
      visiones.push(b);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: "```csv\nConcepto,Importe\nAlquiler,1500\nLuz,120.5\n```\nDudas: ninguna." } }], usage: { prompt_tokens: 1200, completion_tokens: 30 } }));
      return;
    }
    // Prueba de conexión del botón «Modelo»: respuesta corta sin streaming.
    if (b.stream === false && /Responde solo: ok/.test(JSON.stringify(b.messages || []))) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] }));
      return;
    }
    pedidos.push(b);
    const g = elegirGuion(b.messages || []);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const eventos = [];
    const id = `call_${pedidos.length}`;
    const trozos = (t, n) => { const out = []; const k = Math.max(1, Math.ceil(t.length / n)); for (let i = 0; i < t.length; i += k) out.push(t.slice(i, i + k)); return out; };
    trozos(g.razon, g.lento ? 200 : 6).forEach((t) => eventos.push({ choices: [{ delta: { reasoning_content: t } }] }));
    trozos(g.texto, 4).forEach((t) => eventos.push({ choices: [{ delta: { content: t } }] }));
    g.tools.forEach((t, i) => {
      const args = JSON.stringify(t.args);
      trozos(args, 3).forEach((a, k) => eventos.push({ choices: [{ delta: { tool_calls: [{ index: i, ...(k === 0 ? { id: `${id}_${i}`, type: "function" } : {}), function: { ...(k === 0 ? { name: t.nombre } : {}), arguments: a } }] } }] }));
    });
    eventos.push({ choices: [{ delta: {}, finish_reason: g.tools.length ? "tool_calls" : "stop" }], usage: { prompt_tokens: 3000 + 400 * pedidos.length, completion_tokens: 250 } });
    let cerrado = false;
    res.on("close", () => { cerrado = true; });
    for (const e of eventos) {
      if (cerrado) return;
      res.write(`data: ${JSON.stringify(e)}\n\n`);
      await new Promise((r) => setTimeout(r, g.lento ? 120 : 25));
    }
    res.end("data: [DONE]\n\n");
  });
}

// ---------- Office.js simulado ----------
const OFFICE_JS = fs.readFileSync(path.join(ROOT, "tests/excel-falso.js"), "utf8") + `
window.__excel = ExcelFalso.crearExcelFalso({ hojas: { Hoja1: { A1: "Dato", B1: 10, A2: "Otro", B2: 20 } } });
window.Excel = window.__excel.Excel;
window.Office = { context: {}, onReady: function (cb) { return new Promise(function (ok) { setTimeout(function () { if (cb) cb({ host: "Excel" }); ok({ host: "Excel" }); }, 0); }); } };
`;

function esperar(cond, ms, que) {
  const t0 = Date.now();
  return new Promise((ok, ko) => {
    (function mirar() {
      Promise.resolve(cond()).then((v) => {
        if (v) return ok(v);
        if (Date.now() - t0 > ms) return ko(new Error("Tiempo agotado esperando: " + que));
        setTimeout(mirar, 100);
      }, ko);
    })();
  });
}
function afirmar(c, msg) { if (!c) throw new Error("Falló: " + msg); console.log("  ✓ " + msg); }
const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

async function main() {
  const prov = proveedor();
  await new Promise((r) => prov.listen(0, "127.0.0.1", r));
  const puerto = 3100 + Math.floor(Math.random() * 500);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "glm-mem-"));
  const memoria = path.join(tmp, "memoria.md"), feedback = path.join(tmp, "feedback.jsonl"), trabajo = path.join(tmp, "trabajo");
  const srv = spawn(process.execPath, [path.join(ROOT, "server.mjs")], {
    env: { ...process.env, PORT: String(puerto), LLM_BASE_URL: `http://127.0.0.1:${prov.address().port}/v1`, LLM_API_KEY: "clave-de-prueba", LLM_MODEL: "glm-prueba", MEMORIA_FILE: memoria,
      FEEDBACK_FILE: feedback, TRABAJO_DIR: trabajo, LOGS_DIR: path.join(CAPTURAS, "logs"), LLM_VISION_MODEL: "glm-vision-prueba",
      LLM_REASONING_EFFORT: "segun-velocidad", LLM_SEND_EFFORT: "true", LLM_TOOL_STREAM: "true", LLM_THINKING: "enabled", LLM_CLEAR_THINKING: "true" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let salida = "";
  srv.stdout.on("data", (d) => { salida += d; });
  srv.stderr.on("data", (d) => { salida += d; });
  const url = await esperar(() => (/listo en (https?:\/\/\S+)/.exec(salida) || [])[1], 10000, "servidor local");
  const navegador = await chromium.launch();
  try {
    const contexto = await navegador.newContext({ viewport: { width: 380, height: 760 }, deviceScaleFactor: 2, ignoreHTTPSErrors: true });
    const pagina = await contexto.newPage();
    const erroresConsola = [];
    pagina.on("pageerror", (e) => erroresConsola.push(String(e)));
    await pagina.route("https://appsforoffice.microsoft.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: OFFICE_JS }));
    await pagina.goto(url + "/taskpane.html");
    await pagina.waitForFunction(() => /glm-prueba/.test(document.getElementById("estado").textContent));
    console.log("1) Pedido completo con la receta inmobiliaria");
    await pagina.click("text=Modelo inmobiliario");
    afirmar(/modelo inmobiliario/.test(await pagina.inputValue("#entrada")), "el acceso directo deja el pedido en la caja para revisarlo");
    await pagina.press("#entrada", "Enter");
    await pagina.waitForSelector("details.razon");
    await pagina.waitForTimeout(700);
    await pagina.screenshot({ path: path.join(CAPTURAS, "1-en-vivo.png") });
    await pagina.waitForSelector(".pie", { timeout: 30000 });
    await pagina.screenshot({ path: path.join(CAPTURAS, "2-terminado.png"), fullPage: false });
    const hojas = await pagina.evaluate(() => window.__excel.hojas());
    afirmar(["Supuestos", "Flujo", "Resumen"].every((h) => hojas.includes(h)), "se crearon Supuestos, Flujo y Resumen");
    afirmar(await pagina.evaluate(() => window.__excel.celda("Flujo", "N13")) === "=SUM($C$12:N12)", "el flujo se extendió hasta el trimestre 11");
    afirmar(await pagina.evaluate(() => window.__excel.formato("Resumen", "B8")) === "0.0%", "se aplicó el formato");
    const okLineas = await pagina.$$eval(".herr.ok", (n) => n.length);
    const errLineas = await pagina.$$eval(".herr.error", (n) => n.length);
    afirmar(okLineas >= 7 && errLineas === 0, `acciones mostradas con ✓ (${okLineas}) y ninguna con error`);
    afirmar(await pagina.isVisible("#plan") && /6\/6/.test(await pagina.textContent("#planAvance")), "el plan quedó 6/6");
    afirmar(/tokens/.test(await pagina.textContent(".pie")), "pie con pasos, tiempo y tokens");
    afirmar((await pagina.textContent(".turno")).includes("766,335"), "respuesta final visible");
    afirmar(!(await pagina.textContent("#chat")).includes("fin del guion") && pedidos.length === 8, "la respuesta que cierra el plan termina el pedido sin otra llamada");
    afirmar(await pagina.evaluate(() => !document.querySelector("#plan details").open), "el plan terminado se pliega");
    const segundoPedido = pedidos[1];
    afirmar(segundoPedido.reasoning_effort === "low" && segundoPedido.stream === true && segundoPedido.tool_stream === true, "cada paso pide streaming, tool_stream y esfuerzo bajo");
    afirmar(/RESUMEN DEL LIBRO/.test(pedidos[0].messages[1].content) && /CONTEXTO ACTUAL/.test(pedidos[0].messages[1].content), "el primer mensaje lleva el mapa del libro y el contexto");
    afirmar(/proyecto-inmobiliario/.test(pedidos[0].messages[0].content), "el prompt lleva el catálogo de skills");

    console.log("2) Deshacer");
    afirmar(!(await pagina.isDisabled("#deshacer")), "Deshacer habilitado");
    await pagina.click("#deshacer");
    await pagina.click(".tarjeta >> text=Deshacer");
    await esperar(() => pagina.evaluate(() => window.__excel.hojas().join(",") === "Hoja1"), 5000, "deshacer");
    afirmar(true, "Deshacer eliminó las hojas creadas");
    await pagina.screenshot({ path: path.join(CAPTURAS, "3-deshacer.png") });

    console.log("2b) Revisar cómo se ve: propone, espera «Corregir» y vuelve a mirar");
    miradas.length = 0;
    await pagina.click("#mirar");
    await pagina.waitForSelector(".tarjeta .defectos li");
    afirmar(/separador de miles — Columna B/.test(await pagina.textContent(".tarjeta .defectos")), "muestra el defecto y dónde está");
    afirmar((await pagina.evaluate(() => window.__excel.formato("Hoja1", "B1"))) !== "#,##0", "no cambia nada antes de aprobar");
    await pagina.screenshot({ path: path.join(CAPTURAS, "3b-revisar-vista.png") });
    await pagina.click('.tarjeta button:text-is("Corregir")');
    await esperar(() => pagina.evaluate(() => /Puse separador/.test(document.querySelector("#chat").textContent) && !document.querySelector("#enviar").hidden), 8000, "corregir formato");
    afirmar((await pagina.evaluate(() => window.__excel.formato("Hoja1", "B1"))) === "#,##0" && miradas.length === 2, "corrige el formato y mira una vez más");
    await pagina.click("#deshacer");
    afirmar(/También devuelvo el formato/.test(await pagina.textContent(".tarjeta >> nth=-1")), "Deshacer avisa que devuelve el formato");
    await pagina.click('.tarjeta >> nth=-1 >> button:text-is("Deshacer")');
    await esperar(() => pagina.evaluate(() => window.__excel.formato("Hoja1", "B1") !== "#,##0"), 5000, "deshacer formato");
    afirmar(true, "y lo devuelve");

    console.log("3) Pregunta con opciones");
    await pagina.click("#nuevo");
    await pagina.fill("#entrada", "Prepara el reporte, pero antes pregúntame la moneda");
    await pagina.press("#entrada", "Enter");
    await pagina.waitForSelector(".tarjeta >> text=¿En qué moneda trabajo?");
    await pagina.screenshot({ path: path.join(CAPTURAS, "4-pregunta.png") });
    await pagina.click(".tarjeta >> text=Dólares (USD)");
    await pagina.waitForSelector(".pie");
    const respuesta = pedidos.at(-1).messages.at(-1);
    afirmar(respuesta.role === "tool" && /Dólares/.test(respuesta.content), "la respuesta elegida llega al modelo");

    console.log("4) Acción riesgosa: se pide confirmación y se rechaza");
    await pagina.fill("#entrada", "borra A1:B5");
    await pagina.press("#entrada", "Enter");
    await pagina.waitForSelector(".tarjeta >> text=¿Aplico este cambio?");
    await pagina.screenshot({ path: path.join(CAPTURAS, "5-confirmar.png") });
    await pagina.click(".tarjeta >> text=Rechazar");
    await pagina.waitForSelector(".turno:last-child .pie");
    afirmar(await pagina.isVisible(".herr.error >> text=Rechazado: Borrar Hoja1!A1:B5"), "la línea de la acción muestra el rechazo");
    afirmar(await pagina.evaluate(() => window.__excel.celda("Hoja1", "A1")) === "Dato", "el libro no cambió");

    console.log("5) Detener a mitad de un paso");
    await pagina.fill("#entrada", "analiza todo con calma");
    await pagina.press("#entrada", "Enter");
    await pagina.waitForSelector("#detener:not([hidden])");
    await pagina.waitForTimeout(1500);
    await pagina.click("#detener");
    await pagina.waitForSelector("text=Detenido");
    afirmar(await pagina.isVisible("#enviar") && await pagina.isHidden("#detener"), "el panel vuelve a quedar listo");
    afirmar(await pagina.isVisible(".msg.aviso >> text=Continuar"), "ofrece Continuar");
    await pagina.screenshot({ path: path.join(CAPTURAS, "6-detenido.png") });

    console.log("6) Panel de agentes: revisar el modelo → backlog → implementar con verificación");
    await pagina.evaluate(() => {
      const x = window.__excel, ws = x.ctx.workbook.worksheets;
      ws.add("Modelo");
      const h = ws.getItem("Modelo");
      h.getRange("B5:D8").formulas = [["1. Supuestos", "", ""], ["Precio", "", 10], ["Crecimiento", "", 0.05], ["Ajuste mes 1", "", "=D6*0.85"]];
      h.getRange("B30:D32").formulas = [["Resultado global", "", '=IF(COUNTIF(D31:D32,"OK")=ROWS(D31:D32),"OK","REVISAR")'], ["Balance cuadra", "", '=IF(ABS(D6)<0.01,"OK","REVISAR")'], ["Calibración", "", '=IF($D$8>=$D$6,"OK","REVISAR")']];
      const hoja = x.libro.hojas.find((y) => y.nombre === "Modelo");
      Object.assign(hoja.calc, { D8: 8.5, D30: "REVISAR", D31: "OK", D32: "REVISAR" });
    });
    await pagina.click("#nuevo");
    await pagina.click("#verBacklog");
    await pagina.waitForSelector(".bl-vacio");
    afirmar(/Todavía no hay backlog/.test(await pagina.textContent("#blLista")), "sin backlog: la vista explica qué hace «Revisar modelo»");
    const antes = pedidos.length;
    await pagina.click("#blRevisar");
    await pagina.waitForSelector(".turno:last-child .pie", { timeout: 30000 });
    await pagina.waitForSelector(".bl-item");
    const rev = pedidos.slice(antes);
    afirmar(rev.length === 3 && rev.every((b) => /# Rol: REVISOR/.test(b.messages[0].content)), "el revisor trabaja en su propio contexto (3 pasos)");
    afirmar(/SEÑALES AUTOMÁTICAS[\s\S]*D32/.test(rev[0].messages[1].content), "recibe el diagnóstico automático ya hecho (D32 en REVISAR)");
    afirmar(!rev[0].tools.some((t) => t.function.name === "escribir_rango"), "el revisor no tiene herramientas de escritura");
    const ids = await pagina.$$eval(".bl-item .bl-id", (n) => n.map((x) => x.textContent));
    afirmar(ids.join(",") === "C-01,M-01,R-01", "la vista Backlog muestra C-01, M-01 y R-01");
    afirmar(await pagina.evaluate(() => document.querySelector(".bl-item input[type=checkbox]").checked), "C-01 queda preseleccionado");
    afirmar(await pagina.evaluate(() => document.querySelectorAll(".bl-item input[type=checkbox]").length) === 2, "Rescatar no se puede marcar para implementar");
    afirmar(/Implementar \(1\)/.test(await pagina.textContent("#blImplementar")), "el botón dice Implementar (1)");
    afirmar((await pagina.textContent("#insignia")) === "2", "la insignia cuenta 2 ítems abiertos");
    afirmar(await pagina.evaluate(() => window.__excel.celda("Backlog", "J2")) === '=IF(AND(ISNUMBER(H2),ISNUMBER(I2)),H2*(4-I2),"")', "la hoja «Backlog» calcula la prioridad");
    await pagina.screenshot({ path: path.join(CAPTURAS, "7-backlog.png") });

    const antes2 = pedidos.length;
    await pagina.click("#blImplementar");
    await pagina.waitForSelector(".tarjeta >> text=Aplicar todo este ítem");
    await pagina.screenshot({ path: path.join(CAPTURAS, "8-confirmar-item.png") });
    await pagina.click(".tarjeta >> text=Aplicar todo este ítem");
    await pagina.waitForSelector(".item-res.ok", { timeout: 30000 });
    await pagina.waitForSelector(".turno:last-child > .msg.bot");
    afirmar(await pagina.evaluate(() => window.__excel.celda("Modelo", "D8")) === 10.5, "el ejecutor cambió Modelo!D8");
    const imp = pedidos.slice(antes2);
    const ver = imp.filter((b) => /# Rol: VERIFICADOR/.test(b.messages[0].content));
    afirmar(ver.length === 2 && ver[0].messages.length === 2 && /INFORME DEL EJECUTOR/.test(ver[0].messages[1].content), "el verificador arranca con contexto limpio: ítem + informe");
    afirmar(ver[0].tools.some((t) => t.function.name === "veredicto") && !ver[0].tools.some((t) => t.function.name === "escribir_rango"), "el verificador solo lee y emite veredicto");
    const estado = await pagina.evaluate(() => String(window.__excel.celda("Backlog", "L2")).replace(/^'/, ""));
    afirmar(estado === "Hecho", "C-01 quedó Hecho en la hoja «Backlog»");
    afirmar(/Verificado: D8 = 10.5/.test(await pagina.evaluate(() => String(window.__excel.celda("Backlog", "M2")))), "con la evidencia del verificador");
    afirmar((await pagina.textContent("#insignia")) === "1", "la insignia baja a 1");
    await pagina.screenshot({ path: path.join(CAPTURAS, "9-implementado.png") });

    await pagina.fill("#entrada", "implementa C-01");
    await pagina.press("#entrada", "Enter");
    await pagina.waitForSelector(".msg.aviso >> text=C-01 ya está Hecho");
    afirmar(true, "pedir por chat un ítem ya hecho avisa sin llamar al modelo");

    const conf = await (await fetch(url + "/api/config")).json();
    if (!conf.python || !conf.python.disponible || !conf.python.libs.pandas) console.log("7) Sin Python con pandas en este equipo: se omite el escenario de archivos");
    else {
      console.log("7) Archivos y fotos: CSV + captura pegada → Python → importar → visión → importar; 👎 con comentario; «No conforme»");
      await pagina.click("#nuevo");
      await pagina.setInputFiles("#archivo", { name: "ventas.csv", mimeType: "text/csv", buffer: Buffer.from("Producto;Monto;Código\nA;1.234,50;007\nB;10,25;008\nA;5,00;009\n", "utf8") });
      await pagina.evaluate((b64) => {
        const bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const dt = new DataTransfer();
        dt.items.add(new File([bytes], "image.png", { type: "image/png" }));
        document.getElementById("entrada").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      }, PNG_1X1);
      await esperar(() => pagina.evaluate(() => document.querySelectorAll(".adj").length === 2 && !document.querySelector(".adj .spinner")), 15000, "subida de adjuntos");
      const chips = await pagina.$$eval(".adj", (n) => n.map((x) => x.textContent));
      afirmar(/ventas\.csv.*3 filas × 3 col\./.test(chips[0]), "el CSV se sube con su vista previa (" + chips[0].replace(/×$/, "") + ")");
      afirmar(/^📷captura-\d{8}-\d{6}\.png1×1/.test(chips[1]), "la captura pegada se adjunta con nombre de fecha y hora");
      await pagina.screenshot({ path: path.join(CAPTURAS, "10-adjuntos.png") });
      const antes3 = pedidos.length;
      await pagina.fill("#entrada", "Resume las ventas por producto y pasa al libro la tabla de la captura");
      await pagina.press("#entrada", "Enter");
      await pagina.waitForSelector(".turno:last-child .pie", { timeout: 40000 });
      afirmar(await pagina.isHidden("#adjuntos"), "los adjuntos salen con el mensaje");
      afirmar(await pagina.isVisible(".msg.usuario .adj-lista img") && /📄 ventas\.csv/.test(await pagina.textContent(".msg.usuario .adj-lista")), "la burbuja muestra la miniatura y el archivo");
      const primero = pedidos[antes3].messages.find((m) => m.role === "user" && /ARCHIVOS ADJUNTOS/.test(texto(m.content)));
      afirmar(primero && /"archivo":"archivos\/ventas\.csv"/.test(texto(primero.content)) && /"decimal":","/.test(texto(primero.content)), "el modelo recibe los adjuntos con su vista previa");
      // Como en Claude: la captura va dentro del mensaje al modelo principal (el CSV no) y sigue ahí en cada paso del pedido.
      const fotos = (m) => (Array.isArray(m && m.content) ? m.content.filter((p) => p.type === "image_url") : []);
      const lista = JSON.parse((/ARCHIVOS ADJUNTOS[^\n]*\n(\[.*\])/.exec(texto(primero.content)) || [])[1] || "[]");
      const cap = lista.find((a) => /^archivos\/captura-.*\.png$/.test(a.archivo)), csv = lista.find((a) => a.archivo === "archivos/ventas.csv");
      afirmar(fotos(primero).length === 1 && fotos(primero)[0].image_url.url === "data:image/png;base64," + PNG_1X1 && cap && cap.en_el_mensaje === true && csv && !csv.en_el_mensaje,
        "la captura viaja dentro del mensaje al modelo principal, como en Claude");
      const pasos = pedidos.slice(antes3).filter((b) => b.stream !== false);
      afirmar(pasos.length >= 4 && pasos.every((b) => fotos(b.messages.find((m) => m.role === "user" && /ARCHIVOS ADJUNTOS/.test(texto(m.content)))).length === 1), "y sigue en cada paso del pedido (" + pasos.length + " pasos)");
      const lineas = await pagina.$$eval(".turno:last-child .herr", (n) => n.map((x) => x.querySelector(".txt").textContent + (x.classList.contains("error") ? " [error]" : "")));
      afirmar(lineas.some((l) => /^Python: Total por producto \(/.test(l)), "Python corrió de verdad (" + lineas.find((l) => /^Python/.test(l)) + ")");
      afirmar(lineas.some((l) => l === "Importado en Ventas por producto!A1:B3: 2 filas × 2 col. (hoja nueva)"), "el resumen se importó al libro");
      afirmar(lineas.some((l) => /^Imagen leída con glm-vision-prueba · tabla de 2 filas → captura-.*-tabla\.csv$/.test(l)), "la captura se leyó con el modelo de visión");
      afirmar(lineas.some((l) => l === "Importado en Desde foto!A1:B3: 2 filas × 2 col. (hoja nueva)") && !lineas.some((l) => /\[error\]/.test(l)), "la tabla de la captura llegó al libro, sin errores");
      afirmar(await pagina.evaluate(() => window.__excel.celda("Ventas por producto", "B2")) === 1239.5, "Ventas por producto!B2 = 1239.5 (coma decimal bien leída)");
      afirmar(await pagina.evaluate(() => window.__excel.celda("Desde foto", "B3")) === 120.5, "Desde foto!B3 = 120.5");
      afirmar(visiones.length === 1 && visiones[0].model === "glm-vision-prueba" && /data:image\/png;base64,/.test(JSON.stringify(visiones[0].messages)), "la foto viaja como imagen al modelo de visión configurado");
      await pagina.click(".turno:last-child .herr >> text=ver salida");
      afirmar(/total 1249\.75/.test(await pagina.textContent(".turno:last-child .herr details:has(summary:text-is('ver salida')) pre")), "«ver salida» muestra lo que imprimió Python");
      await pagina.screenshot({ path: path.join(CAPTURAS, "11-archivos.png") });

      await pagina.click(".turno:last-child .pie .fb >> text=👎");
      await pagina.fill(".fb-caja textarea", "Quiero los montos con dos decimales y el total al final");
      await pagina.check(".fb-caja input[type=checkbox]");
      await pagina.screenshot({ path: path.join(CAPTURAS, "12-feedback.png") });
      await pagina.click(".fb-caja >> text=Enviar");
      await pagina.waitForSelector(".fb-nota >> text=👎 registrado · guardado como preferencia");
      const fb = fs.readFileSync(feedback, "utf8").trim().split("\n").map((l) => JSON.parse(l)).at(-1);
      afirmar(fb.valor === -1 && fb.tipo === "chat" && /dos decimales/.test(fb.comentario) && /Resume las ventas/.test(fb.pedido), "el 👎 queda en feedback.jsonl con el pedido y el comentario");
      afirmar(fb.herramientas.some((h) => h.nombre === "ejecutar_python" && h.ok) && fb.herramientas.some((h) => h.nombre === "ver_imagen" && h.ok), "y con las herramientas que se usaron");
      afirmar(/dos decimales/.test(fs.readFileSync(memoria, "utf8")), "«Guardar como preferencia» lo agrega a la memoria");

      await pagina.click("#verBacklog");
      if (await pagina.isHidden("#backlog")) await pagina.click("#verBacklog");
      await pagina.click(".bl-item:has(.bl-id:text-is('C-01')) summary");
      await pagina.click(".bl-item:has(.bl-id:text-is('C-01')) >> text=↺ No conforme");
      await pagina.fill(".bl-acciones input", "El ajuste debería quedar en una celda de supuestos");
      await pagina.click(".bl-acciones >> text=Reabrir");
      await pagina.waitForSelector(".msg.sistema >> text=C-01 vuelve a Pendiente");
      const ev = await pagina.evaluate(() => String(window.__excel.celda("Backlog", "M2")));
      afirmar(await pagina.evaluate(() => String(window.__excel.celda("Backlog", "L2")).replace(/^'/, "")) === "Pendiente" && /Usuario \(\d{4}-\d{2}-\d{2}\): El ajuste debería quedar en una celda de supuestos · Antes: Verificado/.test(ev), "«No conforme» reabre C-01 con el comentario y la evidencia anterior");
      afirmar(await pagina.evaluate(() => document.querySelector(".bl-item input[type=checkbox]").checked) && /Implementar \(1\)/.test(await pagina.textContent("#blImplementar")), "C-01 queda marcado para implementar de nuevo");
      const fb2 = fs.readFileSync(feedback, "utf8").trim().split("\n").map((l) => JSON.parse(l)).at(-1);
      afirmar(fb2.tipo === "backlog" && fb2.item === "C-01" && fb2.valor === -1, "y queda registrado como feedback del backlog");
      await pagina.screenshot({ path: path.join(CAPTURAS, "13-no-conforme.png") });
    }
    // Un WebP pegado se convierte a PNG en el panel para que pueda ir dentro del mensaje al modelo.
    await pagina.evaluate(async () => {
      const c = document.createElement("canvas"); c.width = 3; c.height = 2;
      const g = c.getContext("2d"); g.fillStyle = "#c00"; g.fillRect(0, 0, 3, 2);
      const b = await new Promise((ok) => c.toBlob(ok, "image/webp"));
      const dt = new DataTransfer();
      dt.items.add(new File([b], "recibo.webp", { type: "image/webp" }));
      document.getElementById("entrada").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await esperar(() => pagina.evaluate(() => document.querySelectorAll(".adj").length === 1 && !document.querySelector(".adj .spinner")), 15000, "subida del WebP");
    const chipWebp = await pagina.textContent(".adj");
    afirmar(/^📷recibo\.png3×2 · convertida a PNG/.test(chipWebp), "un WebP pegado se convierte a PNG para ir dentro del mensaje (" + chipWebp.replace(/×$/, "") + ")");
    await pagina.click(".adj button");
    afirmar(await pagina.isHidden("#adjuntos"), "y se puede quitar antes de enviar");
    console.log("8) Conectar el modelo: «Modelo» muestra la configuración actual y prueba la conexión");
    await pagina.click("#verConfig");
    await pagina.waitForSelector("#config:not([hidden])");
    afirmar(await pagina.inputValue("#cfModelo") === "glm-prueba" && await pagina.inputValue("#cfKey") === "", "muestra el modelo actual y no la key guardada");
    await pagina.click("#cfProbar");
    await pagina.waitForSelector("#cfResultado.ok", { timeout: 15000 });
    afirmar(/Conectado con glm-prueba/.test(await pagina.textContent("#cfResultado")), "la prueba de conexión usa la key guardada y responde");
    await pagina.screenshot({ path: path.join(CAPTURAS, "10-modelo.png") });
    await pagina.click("#cfCerrar");
    afirmar(await pagina.isHidden("#config"), "y se cierra");
    const cfgReal = await (await contexto.request.get(url + "/api/config")).json();
    console.log("8b) El texto de «Modelo» distingue la protección de esta PC de dónde está la key de ahora");
    const intro = async (extra) => {
      // «Modelo» abre con la configuración que el panel ya tiene; aquí se le pasa la del caso directamente.
      await pagina.evaluate((c) => window.YupanaConfig.abrir(c), { ...cfgReal, ...extra });
      await pagina.waitForSelector("#config:not([hidden])");
      const t = await pagina.textContent("#cfIntro");
      await pagina.click("#cfCerrar");
      await pagina.evaluate((c) => window.YupanaConfig.actualizar(c), cfgReal);
      return t;
    };
    afirmar(/cifrada para tu usuario de Windows/.test(await intro({ hasKey: true, keyProtegida: true, proteccionKey: "dpapi" })), "key cifrada: lo dice");
    const sinCifrar = await intro({ hasKey: true, keyProtegida: false, proteccionKey: "dpapi" });
    afirmar(/sin cifrar/.test(sinCifrar) && /Pégala otra vez/.test(sinCifrar), "migración que no pudo: dice que la key de ahora está sin cifrar");
    afirmar(/archivo \.env/.test(await intro({ hasKey: true, keyProtegida: false, proteccionKey: "" })), "sin llavero: dice .env");
    console.log("9) Sin modelo conectado: avisa antes de empezar y solo manda al botón «Modelo»");
    await pagina.route("**/api/config", (r) => r.request().method() === "GET" ? r.fulfill({ contentType: "application/json", body: JSON.stringify({ ...cfgReal, hasKey: false }) }) : r.continue());
    await pagina.evaluate(() => document.dispatchEvent(new CustomEvent("yupana-config-guardada")));
    await pagina.waitForFunction(() => /falta conectar tu modelo/.test(document.getElementById("estado").textContent));
    if (await pagina.isVisible("#config")) await pagina.click("#cfCerrar");
    const antes9 = pedidos.length;
    await pagina.fill("#entrada", "Arma un flujo de caja de 12 meses");
    await pagina.click("#enviar");
    const aviso9 = await pagina.waitForSelector(".msg.aviso >> text=conecta tu modelo", { timeout: 5000 });
    afirmar(/«Modelo»/.test(await aviso9.textContent()) && !/\.env|servidor/.test(await aviso9.textContent()), "el aviso manda solo al botón «Modelo», sin .env ni reiniciar el servidor");
    afirmar(await pagina.isVisible("#config"), "y abre la configuración del modelo");
    afirmar(await pagina.inputValue("#entrada") === "Arma un flujo de caja de 12 meses", "el pedido se queda en la caja");
    await pagina.click("#cfCerrar");
    await pagina.evaluate(() => document.getElementById("blRevisar").click());
    await pagina.waitForTimeout(500);
    afirmar(pedidos.length === antes9, "no llama al modelo ni lee el libro, tampoco con «Revisar modelo»");
    await pagina.unroute("**/api/config");
    if (await pagina.isVisible("#config")) await pagina.click("#cfCerrar");
    await pagina.evaluate(() => document.dispatchEvent(new CustomEvent("yupana-config-guardada")));
    await pagina.waitForFunction(() => /glm-prueba/.test(document.getElementById("estado").textContent));
    afirmar(erroresConsola.length === 0, "sin errores de JavaScript en la página" + (erroresConsola.length ? ": " + erroresConsola.join(" | ") : ""));
    // La bitácora recibió los eventos del panel y del servidor (los que analizan los agentes con npm run logs).
    await pagina.evaluate(() => new Promise((r) => setTimeout(r, 2500)));
    const eventos = fs.existsSync(path.join(CAPTURAS, "logs")) ? fs.readdirSync(path.join(CAPTURAS, "logs")).flatMap((f) => fs.readFileSync(path.join(CAPTURAS, "logs", f), "utf8").trim().split("\n").map((l) => JSON.parse(l))) : [];
    const hay = (o, t) => eventos.some((e) => e.origen === o && e.tipo === t);
    afirmar(hay("servidor", "inicio") && hay("servidor", "llamada_modelo") && hay("panel", "turno") && hay("panel", "herramienta") && hay("panel", "panel_abierto"), "la bitácora registró servidor y panel (" + eventos.length + " eventos)");
    afirmar(!eventos.some((e) => "pedido" in e && e.origen === "panel"), "sin textos del usuario en el log con el nivel por defecto");
    console.log("\nCapturas en " + CAPTURAS);
  } finally {
    await navegador.close();
    srv.kill();
    prov.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

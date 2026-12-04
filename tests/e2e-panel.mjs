// Prueba completa del panel en un navegador real (Chromium con Playwright), sin Excel y sin gastar API:
//  - un proveedor simulado responde por streaming siguiendo la receta de la skill inmobiliaria,
//  - Office.js y Excel se simulan con tests/excel-falso.js,
//  - se recorre: pedido completo, Deshacer, pregunta con opciones, confirmación rechazada y Detener.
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
try { ({ chromium } = require("playwright")); } catch { console.log("Playwright no está instalado: se omite la prueba del panel."); process.exit(0); }

// ---------- Proveedor simulado (streaming estilo GLM) ----------
const md = fs.readFileSync(path.join(ROOT, "skills/proyecto-inmobiliario/SKILL.md"), "utf8");
const JSONS = [...md.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
const CODIGO = [...md.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1])[0];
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
  pregunta: [
    { razon: "Falta la moneda.", texto: "", tools: [tc("preguntar_usuario", { pregunta: "¿En qué moneda trabajo?", opciones: ["Soles (S/)", "Dólares (USD)"] })] },
    { razon: "Respondió.", texto: "Perfecto, uso la moneda que elegiste.", tools: [] },
  ],
  riesgo: [
    { razon: "Necesito borrar.", texto: "Voy a limpiar el rango.", tools: [tc("ejecutar_officejs", { descripcion: "Borrar Hoja1!A1:B5", codigo: "context.workbook.worksheets.getItem('Hoja1').getRange('A1:B5').clear(); await context.sync(); return 'ok';" })] },
    { razon: "Rechazado.", texto: "Entendido: no borré nada.", tools: [] },
  ],
  lento: [{ razon: "Pienso despacio. ".repeat(60), texto: "No debería llegar aquí.", tools: [], lento: true }],
};

function elegirGuion(mensajes) {
  let iUser = -1;
  mensajes.forEach((m, i) => { if (m.role === "user") iUser = i; });
  const pedido = String(mensajes[iUser]?.content || "").toLowerCase();
  const nombre = /inmobiliario/.test(pedido) ? "inmobiliario" : /moneda/.test(pedido) ? "pregunta" : /borra/.test(pedido) ? "riesgo" : "lento";
  const paso = mensajes.slice(iUser + 1).filter((m) => m.role === "assistant").length;
  return GUIONES[nombre][paso] || { razon: "", texto: "(fin del guion)", tools: [] };
}

const pedidos = [];
function proveedor() {
  return http.createServer(async (req, res) => {
    let cuerpo = "";
    for await (const c of req) cuerpo += c;
    const b = JSON.parse(cuerpo || "{}");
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

async function main() {
  const prov = proveedor();
  await new Promise((r) => prov.listen(0, "127.0.0.1", r));
  const puerto = 3100 + Math.floor(Math.random() * 500);
  const memoria = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "glm-mem-")), "memoria.md");
  const srv = spawn(process.execPath, [path.join(ROOT, "server.mjs")], {
    env: { ...process.env, PORT: String(puerto), LLM_BASE_URL: `http://127.0.0.1:${prov.address().port}/v1`, LLM_API_KEY: "clave-de-prueba", LLM_MODEL: "glm-prueba", MEMORIA_FILE: memoria,
      LLM_SEND_EFFORT: "true", LLM_TOOL_STREAM: "true", LLM_THINKING: "enabled", LLM_CLEAR_THINKING: "true" },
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
    await pagina.click("text=Modelo inmobiliario pequeño");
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
    afirmar(erroresConsola.length === 0, "sin errores de JavaScript en la página" + (erroresConsola.length ? ": " + erroresConsola.join(" | ") : ""));
    console.log("\nCapturas en " + CAPTURAS);
  } finally {
    await navegador.close();
    srv.kill();
    prov.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

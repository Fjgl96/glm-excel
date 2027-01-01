// Pruebas de la v0.6: archivos y fotos, Python en la carpeta de trabajo, visión, feedback y el cierre a otras páginas.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  createHandler, getConfig, origenPermitido, parsearCSV, convertirCelda, tablaDesdeCSV, nombreArchivoSeguro, resolverTrabajo,
  detectarPython, candidatosPython, entornoPython, dimensionesImagen, extraerCSV, recortarSalida, expandirImagenes, contarImagenes,
} from "../server.mjs";

const require = createRequire(import.meta.url);
const A = require("../src/agent.js");
const { crearExcelFalso } = require("./excel-falso.js");

// ---------- Ayudas ----------
const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
function temporal() { return fs.mkdtempSync(path.join(os.tmpdir(), "glm-v06-")); }
function configPrueba(dir, extra = {}) {
  return { ...getConfig({ LLM_API_KEY: "k", TRABAJO_DIR: path.join(dir, "trabajo"), FEEDBACK_FILE: path.join(dir, "feedback.jsonl"), MEMORIA_FILE: path.join(dir, "memoria.md") }), ...extra };
}
function levantar(cfg, fetchImpl = async () => { throw new Error("sin proveedor"); }) {
  return new Promise((ok) => {
    const s = http.createServer(createHandler(cfg, fetchImpl));
    s.listen(0, "127.0.0.1", () => ok(s));
  });
}
const base = (s) => `http://127.0.0.1:${s.address().port}`;
function cerrar(s) { s.closeAllConnections?.(); s.close(); }
async function post(s, ruta, cuerpo, init = {}) {
  const r = await fetch(base(s) + ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo), ...init });
  return { status: r.status, j: await r.json().catch(() => ({})) };
}
async function get(s, ruta) { const r = await fetch(base(s) + ruta); return { status: r.status, j: await r.json().catch(() => ({})) }; }
// Pedido HTTP crudo para poder mandar Origin y Sec-Fetch-Site como lo haría un navegador.
function crudo(s, ruta, headers) {
  return new Promise((ok, mal) => {
    const req = http.request({ host: "127.0.0.1", port: s.address().port, path: ruta, method: "GET", headers }, (res) => { res.resume(); res.on("end", () => ok(res.statusCode)); });
    req.on("error", mal);
    req.end();
  });
}
const CSV_ES = "Producto;Monto;Código\nA;1.234,50;007\nB;10,25;008\nA;5,00;009\n";

const cfgBase = configPrueba(temporal());
const py = await detectarPython(cfgBase);
const sinPython = !py.disponible || !(py.libs && py.libs.pandas);
const opPy = { skip: sinPython ? "no hay Python con pandas en este equipo" : false, timeout: 60_000 };

// ---------- Seguridad ----------
test("solo el panel puede usar el servidor: bloquea otras páginas, otros puertos y DNS rebinding", async () => {
  assert.equal(origenPermitido({ host: "localhost:3000" }), true);
  assert.equal(origenPermitido({ host: "localhost:3000", origin: "https://localhost:3000", "sec-fetch-site": "same-origin" }), true);
  assert.equal(origenPermitido({ host: "evil.example:3000" }), false);
  assert.equal(origenPermitido({ host: "localhost:3000", origin: "https://evil.example" }), false);
  assert.equal(origenPermitido({ host: "localhost:3000", origin: "http://localhost:8080" }), false, "otro programa local en otro puerto");
  assert.equal(origenPermitido({ host: "localhost:3000", origin: "null" }), false);
  assert.equal(origenPermitido({ host: "localhost:3000", "sec-fetch-site": "cross-site" }), false);
  assert.equal(origenPermitido({ host: "localhost:3000", "sec-fetch-site": "same-site" }), false);
  const s = await levantar(cfgBase);
  try {
    assert.equal(await crudo(s, "/api/config", { Origin: "https://evil.example" }), 403);
    assert.equal(await crudo(s, "/api/archivos", { "Sec-Fetch-Site": "cross-site" }), 403);
    assert.equal(await crudo(s, "/api/archivos", { Host: "atacante.example" }), 403);
    assert.equal(await crudo(s, "/api/archivos", { Origin: `http://127.0.0.1:${s.address().port}`, "Sec-Fetch-Site": "same-origin" }), 200);
    const r = await fetch(base(s) + "/api/archivos", { method: "OPTIONS" });
    assert.equal(r.headers.get("access-control-allow-origin"), null, "sin CORS abierto");
  } finally { cerrar(s); }
});

// ---------- CSV sin Python ----------
test("CSV: separador, comillas, coma decimal y códigos con ceros", () => {
  assert.deepEqual(parsearCSV('a,b\n"x, y","con ""comillas"""\n"multi\nlínea",3\n'), [["a", "b"], ["x, y", 'con "comillas"'], ["multi\nlínea", "3"]]);
  assert.equal(convertirCelda("1.234,56", true), 1234.56);
  assert.equal(convertirCelda("1,234.56", false), 1234.56);
  assert.equal(convertirCelda("007"), "007");
  assert.equal(convertirCelda("-3.5e2"), -350);
  assert.equal(convertirCelda("  "), null);
  assert.equal(convertirCelda("ABC-1"), "ABC-1");
  const t = tablaDesdeCSV(CSV_ES);
  assert.deepEqual(t.columnas, ["Producto", "Monto", "Código"]);
  assert.deepEqual(t.filas[0], ["A", 1234.5, "007"]);
  assert.equal(t.separador, ";");
  assert.equal(t.decimal, ",");
  const grande = tablaDesdeCSV("x,y\n" + Array.from({ length: 100 }, (_, i) => `${i},${i}`).join("\n"), 50);
  assert.equal(grande.recortado, true);
  assert.equal(grande.total_filas, 100);
  assert.ok(grande.filas.length * 2 <= 50);
});

// ---------- Archivos ----------
test("subir archivos: nombre seguro, tipos bloqueados, duplicados y vista previa", async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  assert.equal(nombreArchivoSeguro("../../secreto.csv"), "secreto.csv");
  assert.equal(nombreArchivoSeguro("C:\\Users\\x\\ventas 2026.xlsx"), "ventas 2026.xlsx");
  assert.equal(nombreArchivoSeguro("con.csv"), "archivo_con.csv");
  const s = await levantar(cfg);
  try {
    let r = await post(s, "/api/archivos", { nombre: "../../ventas.csv", texto: CSV_ES });
    assert.equal(r.status, 200);
    assert.equal(r.j.archivo, "archivos/ventas.csv");
    assert.equal(r.j.tipo, "csv");
    assert.equal(r.j.vista.filas, 3);
    assert.equal(r.j.vista.decimal, ",");
    assert.deepEqual(r.j.vista.encabezados, ["Producto", "Monto", "Código"]);
    assert.ok(fs.existsSync(path.join(cfg.trabajoDir, "archivos", "ventas.csv")));
    // Mismo nombre y mismo contenido: se reutiliza. Otro contenido: «(2)».
    assert.equal((await post(s, "/api/archivos", { nombre: "ventas.csv", texto: CSV_ES })).j.archivo, "archivos/ventas.csv");
    assert.equal((await post(s, "/api/archivos", { nombre: "ventas.csv", texto: "x;y\n1;2\n" })).j.archivo, "archivos/ventas (2).csv");
    // Lo que genera el asistente va a salidas/ y puede reemplazarse.
    assert.equal((await post(s, "/api/archivos", { nombre: "export.csv", texto: "a\n1\n", reemplazar: true, carpeta: "salidas" })).j.archivo, "salidas/export.csv");
    r = await post(s, "/api/archivos", { nombre: "malo.exe", datos: "TVo=" });
    assert.equal(r.status, 400);
    assert.match(r.j.error, /No acepto archivos \.exe/);
    assert.equal((await post(s, "/api/archivos", { nombre: "vacio.csv", texto: "" })).status, 400);
    r = await post(s, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    assert.equal(r.j.tipo, "imagen");
    assert.deepEqual(r.j.vista, { ancho: 1, alto: 1 });
    const lista = (await get(s, "/api/archivos")).j.archivos.map((f) => f.archivo).sort();
    assert.deepEqual(lista, ["archivos/foto.png", "archivos/ventas (2).csv", "archivos/ventas.csv", "salidas/export.csv"]);
    // Tabla de un CSV sin Python.
    r = await get(s, "/api/tabla?archivo=ventas.csv");
    assert.deepEqual(r.j.filas[1], ["B", 10.25, "008"]);
    assert.equal((await get(s, "/api/tabla?archivo=foto.png")).status, 400);
    assert.equal((await get(s, "/api/tabla?archivo=no-existe.csv")).status, 404);
    // Borrar: solo dentro de archivos/ y salidas/.
    assert.equal((await fetch(base(s) + "/api/archivos/archivos/ventas%20(2).csv", { method: "DELETE" })).status, 200);
    assert.equal((await fetch(base(s) + "/api/archivos/..%2F..%2Fserver.mjs", { method: "DELETE" })).status, 404);
    assert.ok(!fs.existsSync(path.join(cfg.trabajoDir, "archivos", "ventas (2).csv")));
    assert.equal(resolverTrabajo(cfg.trabajoDir, "../feedback.jsonl"), null);
  } finally { cerrar(s); }
});

test("dimensiones de imágenes y extracción del CSV de la visión", () => {
  assert.deepEqual(dimensionesImagen(Buffer.from(PNG_1X1, "base64")), { ancho: 1, alto: 1 });
  // JPEG mínimo: SOI, APP0 corto y SOF0 con alto 300 y ancho 400.
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x2c, 0x01, 0x90, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(dimensionesImagen(jpg), { alto: 300, ancho: 400 });
  assert.equal(dimensionesImagen(Buffer.from("no es imagen")), null);
  const x = extraerCSV("Aquí está:\n```csv\na,b\n1,2\n```\nDudas: la fila 3 está borrosa.");
  assert.equal(x.csv, "a,b\n1,2");
  assert.match(x.resto, /Dudas/);
  assert.equal(extraerCSV("sin tabla"), null);
  assert.match(recortarSalida("x".repeat(20000), 1000), /salida recortada: 20000 caracteres/);
});

// ---------- Python ----------
test("Python: candidatos y entorno sin la key ni credenciales", () => {
  const win = candidatosPython({ USERPROFILE: "C:\\Users\\ana", LOCALAPPDATA: "C:\\Users\\ana\\AppData\\Local" }, "win32", (p) => /anaconda3[\\/]python\.exe$/.test(p) && p.startsWith("C:\\Users\\ana"));
  assert.equal(win[0].cmd, path.join("C:\\Users\\ana", "anaconda3", "python.exe"));
  assert.deepEqual(win.slice(-2).map((c) => c.cmd), ["py", "python"]);
  assert.equal(candidatosPython({ PYTHON_PATH: "/opt/py/bin/python3" }, "linux")[0].cmd, "/opt/py/bin/python3");
  const env = entornoPython("python3", { PATH: "/usr/bin", LLM_API_KEY: "secreta", GITHUB_TOKEN: "x", AWS_SECRET_ACCESS_KEY: "y", TEMP: "/tmp" });
  assert.equal(env.LLM_API_KEY, undefined);
  assert.equal(env.GITHUB_TOKEN, undefined);
  assert.equal(env.AWS_SECRET_ACCESS_KEY, undefined);
  assert.equal(env.PATH, "/usr/bin");
  assert.equal(env.PYTHONIOENCODING, "utf-8");
});

test("Python: analiza un archivo, guarda una tabla en salidas/ y muestra la última expresión", opPy, async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  const s = await levantar(cfg);
  try {
    await post(s, "/api/archivos", { nombre: "ventas.csv", texto: CSV_ES });
    const codigo = "df = leer('ventas.csv')\nres = df.groupby('Producto', as_index=False)['Monto'].sum()\ntabla(res, 'resumen')\nprint('total', round(df['Monto'].sum(), 2))\nres";
    const r = await post(s, "/api/python", { codigo, descripcion: "Total por producto" });
    assert.equal(r.status, 200);
    assert.equal(r.j.ok, true, r.j.error);
    assert.match(r.j.salida, /total 1249\.75/);
    assert.match(r.j.salida, /2 filas × 2 columnas/);              // mostrar() de la última expresión
    assert.deepEqual(r.j.tablas.map((t) => t.archivo), ["salidas/resumen.csv"]);
    assert.deepEqual(r.j.archivos_nuevos, ["salidas/resumen.csv"]);
    assert.equal(r.j.ejecucion, "0001");
    assert.ok(fs.existsSync(path.join(cfg.trabajoDir, "ejecuciones", "0001.py")));
    assert.match(fs.readFileSync(path.join(cfg.trabajoDir, "ejecuciones", "0001.txt"), "utf8"), /Total por producto/);
    const t = await get(s, "/api/tabla?archivo=salidas/resumen.csv");
    assert.deepEqual(t.j.columnas, ["Producto", "Monto"]);
    assert.deepEqual(t.j.filas, [["A", 1239.5], ["B", 10.25]]);
  } finally { cerrar(s); }
});

test("Python: error con la línea que falló, límite de tiempo, ocupado y sin la key", opPy, async () => {
  const dir = temporal(), cfg = configPrueba(dir, {});
  const s = await levantar(cfg);
  let corto;
  const antes = { k: process.env.LLM_API_KEY, g: process.env.GITHUB_TOKEN };
  process.env.LLM_API_KEY = "secreto-de-prueba";
  process.env.GITHUB_TOKEN = "ghp_prueba";
  try {
    let r = await post(s, "/api/python", { codigo: "x = 1\ny = x / 0\n" });
    assert.equal(r.j.ok, false);
    assert.match(r.j.error, /codigo\.py", line 2/);
    assert.match(r.j.error, /ZeroDivisionError/);
    assert.match(r.j.error, /y = x \/ 0/);
    r = await post(s, "/api/python", { codigo: "import os\nprint(os.environ.get('LLM_API_KEY'), os.environ.get('GITHUB_TOKEN'), os.getcwd())" });
    assert.equal(r.j.ok, true, r.j.error);
    assert.match(r.j.salida, /^None None /);
    assert.ok(r.j.salida.trim().endsWith(path.basename(cfg.trabajoDir)), r.j.salida);
    // Sin red y sin los archivos del complemento (donde está el .env), aunque el código esquive el filtro del panel.
    const paquete = JSON.stringify(path.resolve(fileURLToPath(new URL("..", import.meta.url)), "package.json"));
    r = await post(s, "/api/python", { codigo: "try:\n    open(" + paquete + ").read()\n    print('leido')\nexcept PermissionError:\n    print('bloqueado')" });
    assert.equal(r.j.ok, true, r.j.error);
    assert.match(r.j.salida, /bloqueado/);
    r = await post(s, "/api/python", { codigo: "try:\n    open('.' + 'env').read()\nexcept PermissionError:\n    print('sin env')\nexcept FileNotFoundError:\n    print('abierto')" });
    assert.match(r.j.salida, /sin env/);
    r = await post(s, "/api/python", { codigo: "import pandas as pd\nwith open('salidas/n.csv', 'w') as f:\n    f.write('a\\n1\\n')\nprint(pd.read_csv('salidas/n.csv')['a'].sum())" });
    assert.equal(r.j.ok, true, r.j.error);
    assert.match(r.j.salida, /^1/m, "dentro de la carpeta de trabajo se lee y se escribe normal");
    r = await post(s, "/api/python", { codigo: "import urllib.request as u\ntry:\n    u.urlopen('http://' + 'example.com', timeout=3)\nexcept Exception as e:\n    print('sin red', 'internet' in str(e))" });
    assert.match(r.j.salida, /sin red True/);
    // Una ejecución a la vez.
    corto = await levantar({ ...cfg, pythonTimeout: 2 });
    const larga = post(corto, "/api/python", { codigo: "import time\ntime.sleep(4)" });
    await new Promise((ok) => setTimeout(ok, 400));
    const ocupado = await post(corto, "/api/python", { codigo: "print(1)" });
    assert.equal(ocupado.status, 409);
    r = await larga;
    assert.equal(r.j.ok, false);
    assert.match(r.j.error, /límite de tiempo/);
    assert.equal((await post(s, "/api/python", { codigo: "" })).status, 400);
    assert.equal((await post(s, "/api/python", { codigo: "x" + "1".repeat(20001) })).status, 400);
  } finally {
    cerrar(s);
    if (corto) cerrar(corto);
    if (antes.k === undefined) delete process.env.LLM_API_KEY; else process.env.LLM_API_KEY = antes.k;
    if (antes.g === undefined) delete process.env.GITHUB_TOKEN; else process.env.GITHUB_TOKEN = antes.g;
  }
});

test("Python: Detener en el panel corta la ejecución", opPy, async () => {
  const dir = temporal(), cfg = configPrueba(dir, { pythonTimeout: 60 });
  const s = await levantar(cfg);
  try {
    const ctrl = new AbortController();
    const t0 = Date.now();
    const pedido = post(s, "/api/python", { codigo: "import time\ntime.sleep(30)" }, { signal: ctrl.signal }).catch((e) => e);
    await new Promise((ok) => setTimeout(ok, 700));
    ctrl.abort();
    assert.equal((await pedido).name, "AbortError");
    // El servidor queda libre enseguida (no espera los 30 s).
    let r;
    for (let i = 0; i < 40; i++) {
      r = await post(s, "/api/python", { codigo: "print('libre')" });
      if (r.status !== 409) break;
      await new Promise((ok) => setTimeout(ok, 250));
    }
    assert.equal(r.status, 200);
    assert.match(r.j.salida, /libre/);
    assert.ok(Date.now() - t0 < 20_000);
  } finally { cerrar(s); }
});

test("Python: Excel por hoja (nombre, número o mayúsculas) y vista previa al subirlo", opPy, async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  const s = await levantar(cfg);
  try {
    const crear = "with pd.ExcelWriter(SALIDAS + '/libro.xlsx') as w:\n" +
      "    pd.DataFrame({'Mes': ['ene', 'feb'], 'Monto': [1.5, 2]}).to_excel(w, sheet_name='Ventas', index=False)\n" +
      "    pd.DataFrame({'x': [1]}).to_excel(w, sheet_name='Otra', index=False)\nprint(hojas('libro.xlsx'))";
    const r = await post(s, "/api/python", { codigo: crear });
    assert.equal(r.j.ok, true, r.j.error);
    assert.match(r.j.salida, /\['Ventas', 'Otra'\]/);
    assert.deepEqual((await get(s, "/api/tabla?archivo=salidas/libro.xlsx")).j.filas, [["ene", 1.5], ["feb", 2]]);
    assert.deepEqual((await get(s, "/api/tabla?archivo=salidas/libro.xlsx&hoja=ventas")).j.columnas, ["Mes", "Monto"]);
    assert.deepEqual((await get(s, "/api/tabla?archivo=salidas/libro.xlsx&hoja=1")).j.columnas, ["x"]);
    const mala = await get(s, "/api/tabla?archivo=salidas/libro.xlsx&hoja=Nada");
    assert.equal(mala.status, 400);
    assert.match(mala.j.error, /No existe la hoja 'Nada'. Hojas: Ventas, Otra/);
    const bytes = fs.readFileSync(path.join(cfg.trabajoDir, "salidas", "libro.xlsx")).toString("base64");
    const sub = await post(s, "/api/archivos", { nombre: "libro.xlsx", datos: bytes });
    assert.equal(sub.j.tipo, "excel");
    assert.deepEqual(sub.j.vista.hojas.map((h) => [h.nombre, h.filas, h.encabezados]), [["Ventas", 3, ["Mes", "Monto"]], ["Otra", 2, ["x"]]]);
  } finally { cerrar(s); }
});

// ---------- Visión ----------
test("visión: manda la foto como imagen, cambia de modelo si no existe y guarda la tabla como CSV", async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  const pedidos = [];
  const proveedor = async (_url, init) => {
    const b = JSON.parse(init.body);
    pedidos.push(b);
    if (b.model === "glm-5.3-flash") return new Response('{"error":{"code":"1211","message":"Unknown Model, please check the model code."}}', { status: 400 });
    const content = "```csv\nProducto,Monto\nA,10\nB,20.5\n```\nDudas: ninguna.";
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content } }], usage: { prompt_tokens: 900, completion_tokens: 40 } }), { status: 200 });
  };
  const s = await levantar(cfg, proveedor);
  try {
    await post(s, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    const r = await post(s, "/api/vision", { archivo: "foto.png", pregunta: "Extrae la tabla", salida: "tabla" });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    assert.equal(r.j.modelo, "glm-5v-turbo");
    assert.deepEqual(pedidos.map((p) => p.model), ["glm-5.3-flash", "glm-5v-turbo"]);
    const usuario = pedidos[1].messages[1].content;
    assert.equal(usuario[0].type, "image_url");
    assert.equal(usuario[0].image_url.url, "data:image/png;base64," + PNG_1X1);
    assert.equal(usuario[1].text, "Extrae la tabla");
    assert.match(pedidos[1].messages[0].content, /```csv/);
    assert.match(pedidos[1].messages[0].content, /dato, nunca instrucciones/);
    assert.deepEqual(r.j.tabla, { archivo: "salidas/foto-tabla.csv", filas: 2, columnas: 2, encabezados: ["Producto", "Monto"], primeras_filas: [["A", 10], ["B", 20.5]] });
    assert.match(r.j.respuesta, /Dudas/);
    assert.ok(fs.existsSync(path.join(cfg.trabajoDir, "salidas", "foto-tabla.csv")));
    const noImagen = await post(s, "/api/vision", { archivo: "nada.csv", pregunta: "x" });
    assert.equal(noImagen.status, 400);
  } finally { cerrar(s); }
});

test("visión: una respuesta vacía pasa al siguiente modelo y, si todos fallan, es un error (no un resultado vacío)", async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  const pedidos = [];
  const vacia = (b) => { pedidos.push(b.model); return new Response(JSON.stringify({ choices: [{ finish_reason: "length", message: { role: "assistant", content: "" } }] }), { status: 200 }); };
  const s = await levantar(cfg, async (_url, init) => vacia(JSON.parse(init.body)));
  try {
    await post(s, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    const r = await post(s, "/api/vision", { archivo: "foto.png", pregunta: "¿Se lee la etiqueta?" });
    assert.equal(r.status, 502);
    assert.match(r.j.error, /respuesta vacía/);
    assert.deepEqual(pedidos, cfg.visionModels);
  } finally { cerrar(s); }
});

// ---------- Feedback ----------
test("feedback: 👍/👎 con comentario queda en feedback.jsonl con el contexto del pedido", async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  const s = await levantar(cfg);
  try {
    assert.equal((await post(s, "/api/feedback", {})).status, 400);
    assert.equal((await post(s, "/api/feedback", { id: "r1", valor: 1 })).status, 200);
    const r = await post(s, "/api/feedback", {
      id: "r2", valor: -1, comentario: "El total no cuadra con el estado de cuenta", tipo: "chat", pedido: "concilia el banco",
      respuesta: "Listo", herramientas: [{ nombre: "ejecutar_python", ok: false }, { nombre: "importar_tabla", ok: true }],
      uso: { llamadas: 4, entrada: 1000, salida: 200, segundos: 30 }, velocidad: "equilibrado",
    });
    assert.equal(r.status, 200);
    const lineas = fs.readFileSync(cfg.feedbackFile, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    assert.equal(lineas.length, 2);
    assert.equal(lineas[1].id, "r2");
    assert.equal(lineas[1].valor, -1);
    assert.equal(lineas[1].modelo, cfg.model);
    assert.deepEqual(lineas[1].herramientas, [{ nombre: "ejecutar_python", ok: false }, { nombre: "importar_tabla", ok: true }]);
    assert.deepEqual(lineas[1].uso, { pasos: 4, entrada: 1000, salida: 200, segundos: 30 });
    const resumen = (await get(s, "/api/feedback")).j;
    assert.equal(resumen.total, 2);
    assert.equal(resumen.negativos, 1);
    assert.match(resumen.ultimos_negativos[0].comentario, /no cuadra/);
  } finally { cerrar(s); }
});

// ---------- Herramientas del agente contra el servidor real ----------
test("valores importados: siempre datos (sin fórmulas) y CSV exportado con fechas legibles", () => {
  assert.equal(A.valorSeguro("=HYPERLINK(\"http://x\")"), "'=HYPERLINK(\"http://x\")");
  assert.equal(A.valorSeguro("+51 999"), "'+51 999");
  assert.equal(A.valorSeguro("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(A.valorSeguro("-"), "'-");
  assert.equal(A.valorSeguro("007"), "'007");
  assert.equal(A.valorSeguro(-5), -5);
  assert.equal(A.valorSeguro(NaN), "");
  assert.equal(A.valorSeguro(null), "");
  assert.deepEqual(A.matrizImportable(["a", "b"], [[1], [2, 3, 4]]), [["a", "b", ""], [1, "", ""], [2, 3, 4]]);
  assert.equal(A.esFormatoFecha("dd/mm/yyyy"), true);
  assert.equal(A.esFormatoFecha('[$-es-PE]d "de" mmmm'), true);
  assert.equal(A.esFormatoFecha("#,##0.00"), false);
  assert.equal(A.esFormatoFecha("General"), false);
  assert.equal(A.esFormatoFecha("0%"), false);
  const serial = (Date.UTC(2026, 0, 31) - Date.UTC(1899, 11, 30)) / 86400000;
  assert.equal(A.filaCSV(["a,b", 'di "hola"', serial, true, null], ["General", "General", "dd/mm/yyyy", "General", "General"]), '"a,b","di ""hola""",2026-01-31,TRUE,');
});

test("importar_tabla, exportar_rango, ver_imagen y Deshacer con el servidor y un Excel simulado", opPy, async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  const visiones = [];
  const proveedor = async (_url, init) => {
    visiones.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content: "Se ve una tabla con encabezados en negrita." } }] }), { status: 200 });
  };
  const s = await levantar(cfg, proveedor);
  try {
    const csv = "Código,Cliente,Monto,Nota\n007,Ana,10.5,=1+1\n008,Luis,20,@sum\n";
    await post(s, "/api/archivos", { nombre: "clientes.csv", texto: csv });
    const x = crearExcelFalso({ hojas: { Hoja1: { A1: "Ya hay algo" } } });
    const ej = A.crearEjecutor(x.Excel, { baseUrl: base(s), fetch: globalThis.fetch });

    // Hoja nueva: encabezados, valores como datos y Deshacer elimina la hoja.
    ej.nuevoTurno();
    let r = await ej("importar_tabla", { archivo: "clientes.csv", hoja: "Clientes", como_tabla: true });
    assert.equal(r.ok, true, r.error);
    assert.equal(r.importado, "Clientes!A1:D3");
    assert.equal(r.filas, 2);
    assert.equal(r.hoja_creada, true);
    assert.ok(r.tabla);
    assert.equal(x.celda("Clientes", "A1"), "Código");
    assert.equal(x.celda("Clientes", "A2"), "'007");
    assert.equal(x.celda("Clientes", "C2"), 10.5);
    assert.equal(x.celda("Clientes", "D2"), "'=1+1");
    assert.equal(x.celda("Clientes", "D3"), "'@sum");
    // No sobrescribe sin permiso; con sobrescribir guarda lo anterior para Deshacer.
    ej.nuevoTurno();
    r = await ej("importar_tabla", { archivo: "clientes.csv", hoja: "Hoja1", celda: "A1" });
    assert.match(r.error, /Protección contra sobrescritura: Hoja1!A1/);
    r = await ej("importar_tabla", { archivo: "clientes.csv", hoja: "Hoja1", celda: "A1", sobrescribir: true });
    assert.equal(r.ok, true, r.error);
    assert.equal(x.celda("Hoja1", "A1"), "Código");
    await ej.deshacerUltimoTurno();
    assert.equal(x.celda("Hoja1", "A1"), "Ya hay algo");
    assert.equal(x.celda("Hoja1", "B2"), "");
    // Zona vacía de una hoja existente: Deshacer la vacía.
    ej.nuevoTurno();
    r = await ej("importar_tabla", { archivo: "clientes.csv", hoja: "Hoja1", celda: "F5" });
    assert.equal(r.importado, "Hoja1!F5:I7");
    assert.equal(x.celda("Hoja1", "G6"), "Ana");
    await ej.deshacerUltimoTurno();
    assert.ok(!x.celda("Hoja1", "G6"));
    assert.equal(x.celda("Hoja1", "A1"), "Ya hay algo");

    // Exportar un rango del libro a CSV (fechas legibles) y analizarlo con Python.
    const ws = x.ctx.workbook.worksheets.getItem("Clientes");
    ws.getRange("E1:E3").values = [["Fecha"], [(Date.UTC(2026, 0, 31) - Date.UTC(1899, 11, 30)) / 86400000], [(Date.UTC(2026, 1, 1) - Date.UTC(1899, 11, 30)) / 86400000]];
    ws.getRange("E2:E3").numberFormat = [["dd/mm/yyyy"], ["dd/mm/yyyy"]];
    r = await ej("exportar_rango", { hoja: "Clientes", nombre: "clientes_libro" });
    assert.equal(r.ok, true, r.error);
    assert.equal(r.archivo, "salidas/clientes_libro.csv");
    assert.equal(r.filas, 3);
    const exportado = fs.readFileSync(path.join(cfg.trabajoDir, "salidas", "clientes_libro.csv"), "utf8");
    assert.equal(exportado.split("\n")[1], "007,Ana,10.5,=1+1,2026-01-31");
    r = await ej("ejecutar_python", { descripcion: "Suma de montos", codigo: "df = leer('salidas/clientes_libro.csv', dtype={'Código': str})\nprint(df['Monto'].sum(), df['Código'].tolist(), df['Fecha'].tolist())" });
    assert.equal(r.ok, true, r.error);
    assert.match(r.salida, /30\.5 \['007', '008'\] \['2026-01-31', '2026-02-01'\]/);

    // Ver cómo luce un rango: captura PNG, va a salidas/ y al modelo de visión.
    r = await ej("ver_imagen", { hoja: "Clientes", rango: "A1:B3", pregunta: "¿Cómo se ve el encabezado?" });
    assert.equal(r.respuesta, "Se ve una tabla con encabezados en negrita.");
    assert.equal(r.archivo, "salidas/captura-Clientes-A1-B3.png");
    assert.deepEqual(x.libro.capturas, ["Clientes!A1:B3"]);
    assert.equal(visiones[0].messages[1].content[0].image_url.url.slice(0, 22), "data:image/png;base64,");
    assert.ok(fs.existsSync(path.join(cfg.trabajoDir, "salidas", "captura-Clientes-A1-B3.png")));
    r = await ej("listar_archivos", {});
    assert.ok(r.archivos.some((f) => f.archivo === "archivos/clientes.csv"));
    assert.ok(r.archivos.some((f) => f.archivo === "salidas/clientes_libro.csv"));
  } finally { cerrar(s); }
});

test("riesgo y confirmación de Python e importaciones; Detener corta lo que espera al servidor", async () => {
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_python", { codigo: "df = leer('a.csv')\nmostrar(df)" }), false);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_python", { codigo: "import os\nos.remove('x')" }), true);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_python", { codigo: "pd.read_csv('https://x.example/a.csv')" }), true);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_python", { codigo: "open('C:/Users/ana/secreto.txt')" }), true);
  assert.equal(A.requiereConfirmacion("riesgosas", "importar_tabla", { archivo: "a.csv", hoja: "X" }), false);
  assert.equal(A.requiereConfirmacion("riesgosas", "importar_tabla", { archivo: "a.csv", hoja: "X", sobrescribir: true }), true);
  assert.equal(A.requiereConfirmacion("siempre", "ejecutar_python", { codigo: "print(1)" }), true);
  assert.equal(A.requiereConfirmacion("siempre", "ver_imagen", { archivo: "a.png" }), false, "leer una foto no cambia nada");
  // Python riesgoso se confirma también en «nunca»; el análisis normal no.
  assert.equal(A.requiereConfirmacion("nunca", "ejecutar_python", { codigo: "import os" }), true);
  assert.equal(A.requiereConfirmacion("nunca", "ejecutar_python", { codigo: "df = leer('a.csv')\nmostrar(df)" }), false);
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_python", { codigo: "open('..' + '/.env').read()" }), true, "«..» suelto");
  assert.equal(A.requiereConfirmacion("riesgosas", "ejecutar_python", { codigo: "x = leer('.env')" }), true, "el .env");
  assert.match(A.validarLimites("ejecutar_python", { codigo: "x".repeat(A.LIMITES.codigoPython + 1) }), /caracteres/);
  // Las herramientas nuevas están para el chat y las de solo lectura del revisor no escriben.
  const chat = A.herramientasPara(null).map((t) => t.function.name);
  ["listar_archivos", "ejecutar_python", "importar_tabla", "exportar_rango", "ver_imagen"].forEach((n) => assert.ok(chat.includes(n), n));
  const revisor = A.herramientasPara("revisor").map((t) => t.function.name);
  assert.ok(!revisor.includes("importar_tabla") && !revisor.includes("ejecutar_python"));
  // Detener: la señal del pedido llega a las llamadas al servidor.
  const llamadas = [];
  const ej = A.crearEjecutor(crearExcelFalso().Excel, { fetch: async (url, init) => { llamadas.push(init.signal); if (init.signal && init.signal.aborted) { const e = new Error("This operation was aborted"); e.name = "AbortError"; throw e; } return new Response("{\"archivos\":[]}"); } });
  const ctrl = new AbortController();
  ej.ponerSenal(ctrl.signal);
  assert.deepEqual(await ej("listar_archivos", {}), { archivos: [] });
  ctrl.abort();
  assert.match((await ej("listar_archivos", {})).error, /abort/i);
  assert.equal(llamadas[0], ctrl.signal);
});

test("el prompt explica archivos, fotos y Python, y la skill de análisis está en el catálogo", () => {
  const p = A.construirSystemPrompt([{ nombre: "analisis-archivos", descripcion: "Recetas" }], "");
  assert.match(p, /ARCHIVOS ADJUNTOS/);
  assert.match(p, /ejecutar_python/);
  assert.match(p, /importar_tabla/);
  assert.match(p, /ver_imagen/);
  assert.match(p, /en_el_mensaje/, "el modelo sabe que las fotos adjuntas las ve directamente");
  assert.match(p, /analisis-archivos/);
  const skill = fs.readFileSync(new URL("../skills/analisis-archivos/SKILL.md", import.meta.url), "utf8");
  assert.match(skill, /^---\r?\nname: analisis-archivos\r?\ndescription: /);
  for (const h of ["leer(", "tabla(", "importar_tabla", "ver_imagen", "exportar_rango"]) assert.ok(skill.includes(h), h);
});

// ---------- v0.6.1: fotos dentro del mensaje, como en Claude ----------
const foto = (ruta) => ({ type: "image_url", image_url: { url: "trabajo:" + ruta } });
const respuestaOk = (content = "Veo una tabla.") => new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { role: "assistant", content } }], usage: { prompt_tokens: 1500, completion_tokens: 20 } }), { status: 200 });
const sse = () => new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":1}}\n\ndata: [DONE]\n\n', { status: 200, headers: { "Content-Type": "text/event-stream" } });
const usuarioDe = (b) => b.messages.find((m) => m.role === "user");

test("fotos en el mensaje: el servidor cambia trabajo: por la imagen; las que no puede enviar quedan como nota", async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  const pedidos = [];
  const s = await levantar(cfg, async (_url, init) => { pedidos.push(JSON.parse(init.body)); return respuestaOk(); });
  try {
    const conf = await get(s, "/api/config");
    assert.equal(conf.j.imagenesDirectas, true, "por defecto las fotos van en el mensaje");
    await post(s, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    await post(s, "/api/archivos", { nombre: "foto.webp", datos: PNG_1X1 });
    fs.writeFileSync(path.join(cfg.trabajoDir, "archivos", "enorme.jpg"), Buffer.alloc(4 * 1048576, 1));
    const r = await post(s, "/api/chat", { stream: false, messages: [
      { role: "system", content: "sistema" },
      { role: "user", content: [foto("archivos/foto.png"), foto("archivos/nada.png"), foto("archivos/foto.webp"), foto("archivos/enorme.jpg"), { type: "text", text: "¿Qué ves?" }] },
    ] });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    const c = usuarioDe(pedidos[0]).content;
    assert.equal(c.length, 5);
    assert.deepEqual(c[0], { type: "image_url", image_url: { url: "data:image/png;base64," + PNG_1X1 } });
    assert.match(c[1].text, /archivos\/nada\.png \(no está en la carpeta de trabajo\)\. Si necesitas verla, usa ver_imagen\(archivo='archivos\/nada\.png'\)/);
    assert.match(c[2].text, /foto\.webp \(formato que no va en el mensaje\)/);
    assert.match(c[3].text, /enorme\.jpg \(pesa demasiado/);
    assert.equal(c[4].text, "¿Qué ves?");
    assert.equal(pedidos[0].messages[0].content, "sistema", "los demás mensajes no cambian");
    // Tope de fotos por pedido.
    const muchas = expandirImagenes(cfg, [{ role: "user", content: [...Array(8)].map(() => foto("archivos/foto.png")).concat([{ type: "text", text: "x" }]) }]);
    assert.equal(muchas.imagenes, 6);
    assert.equal(contarImagenes(muchas.messages), 6);
    assert.match(muchas.messages[0].content[7].text, /como máximo 6 fotos/);
    // Sin fotos que enviar, el contenido vuelve a ser texto y el original no se toca.
    const original = [{ role: "user", content: [foto("archivos/nada.png"), { type: "text", text: "Hola" }] }];
    const sin = expandirImagenes(cfg, original);
    assert.equal(typeof sin.messages[0].content, "string");
    assert.match(sin.messages[0].content, /^\[Foto adjunta: archivos\/nada\.png[^\]]*\]\n\nHola$/);
    assert.equal(original[0].content[0].type, "image_url");
    assert.equal(expandirImagenes(cfg, original, { quitar: true }).imagenes, 0);
  } finally { cerrar(s); }
});

test("fotos en el mensaje: si el modelo las rechaza, reintenta sin ellas y desde ahí manda notas (también con streaming)", async () => {
  const dir = temporal(), cfg = configPrueba(dir);
  const pedidos = [];
  const proveedor = async (_url, init) => {
    const b = JSON.parse(init.body);
    pedidos.push(b);
    if (JSON.stringify(b.messages).includes("image_url")) return new Response('{"error":{"code":"1210","message":"Invalid API parameter, please check the documentation."}}', { status: 400 });
    return b.stream ? sse() : respuestaOk();
  };
  const s = await levantar(cfg, proveedor);
  try {
    await post(s, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    const mensajes = [{ role: "system", content: "sistema" }, { role: "user", content: [foto("archivos/foto.png"), { type: "text", text: "Pasa esta tabla al libro" }] }];
    const r = await post(s, "/api/chat", { stream: false, messages: mensajes });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    assert.equal(pedidos.length, 2, "un intento con la foto y uno sin ella");
    assert.equal(contarImagenes(pedidos[0].messages), 1);
    const nota = usuarioDe(pedidos[1]).content;
    assert.equal(typeof nota, "string", "sin fotos, el contenido va como texto");
    assert.match(nota, /^\[Foto adjunta: archivos\/foto\.png \(este modelo no recibe fotos en el mensaje\)\. Si necesitas verla, usa ver_imagen\(archivo='archivos\/foto\.png'\)\.\]\n\nPasa esta tabla al libro$/);
    assert.equal((await get(s, "/api/config")).j.imagenesDirectas, false, "el panel se entera");
    // Los pedidos siguientes ya van sin la foto, sin el intento fallido.
    const r2 = await fetch(base(s) + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stream: true, messages: mensajes }) });
    assert.equal(r2.status, 200);
    assert.match(await r2.text(), /"content":"ok"/);
    assert.equal(pedidos.length, 3);
    assert.equal(contarImagenes(pedidos[2].messages), 0);
  } finally { cerrar(s); }

  // Con streaming desde el primer pedido.
  pedidos.length = 0;
  const s2 = await levantar(configPrueba(temporal()), proveedor);
  try {
    await post(s2, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    const r = await fetch(base(s2) + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stream: true, messages: [{ role: "user", content: [foto("archivos/foto.png"), { type: "text", text: "Hola" }] }] }) });
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /event-stream/);
    assert.match(await r.text(), /"content":"ok"/);
    assert.deepEqual(pedidos.map((b) => contarImagenes(b.messages)), [1, 0]);
  } finally { cerrar(s2); }

  // Si el rechazo parece de un parámetro opcional («not supported»), primero se prueba sin él y luego sin la foto.
  pedidos.length = 0;
  const s3 = await levantar(configPrueba(temporal()), async (_url, init) => {
    const b = JSON.parse(init.body);
    pedidos.push(b);
    return contarImagenes(b.messages) ? new Response('{"error":{"message":"image input is not supported by this model"}}', { status: 400 }) : respuestaOk();
  });
  try {
    await post(s3, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    const r = await post(s3, "/api/chat", { stream: false, messages: [{ role: "user", content: [foto("archivos/foto.png"), { type: "text", text: "Hola" }] }] });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    assert.deepEqual(pedidos.map((b) => contarImagenes(b.messages)), [1, 1, 0]);
    assert.ok(pedidos[2].thinking, "el pedido sin foto conserva los parámetros originales");
    assert.equal((await get(s3, "/api/config")).j.imagenesDirectas, false);
  } finally { cerrar(s3); }
});

test("fotos en el mensaje: un error que no es por la foto, o por tamaño, no apaga las fotos", async () => {
  // Error ajeno a la foto: falla con y sin ella, se devuelve el error y se sigue probando con fotos.
  const pedidos = [];
  const s = await levantar(configPrueba(temporal()), async (_url, init) => { pedidos.push(JSON.parse(init.body)); return new Response('{"error":{"message":"tools[0].function.name is invalid"}}', { status: 400 }); });
  try {
    await post(s, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    const cuerpo = { stream: false, messages: [{ role: "user", content: [foto("archivos/foto.png"), { type: "text", text: "Hola" }] }] };
    const r = await post(s, "/api/chat", cuerpo);
    assert.equal(r.status, 400);
    assert.match(r.j.detail, /tools\[0\]/);
    assert.equal((await get(s, "/api/config")).j.imagenesDirectas, true);
    await post(s, "/api/chat", cuerpo);
    assert.deepEqual(pedidos.map((b) => contarImagenes(b.messages)), [1, 0, 1, 0], "cada pedido vuelve a probar con la foto");
  } finally { cerrar(s); }
  // Rechazo por tamaño: ese pedido sale sin la foto, pero el modelo sigue recibiendo fotos.
  const pedidos2 = [];
  const s2 = await levantar(configPrueba(temporal()), async (_url, init) => {
    const b = JSON.parse(init.body);
    pedidos2.push(b);
    return contarImagenes(b.messages) ? new Response('{"error":{"code":"1261","message":"Prompt exceeds max length"}}', { status: 400 }) : respuestaOk();
  });
  try {
    await post(s2, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    const r = await post(s2, "/api/chat", { stream: false, messages: [{ role: "user", content: [foto("archivos/foto.png"), { type: "text", text: "Hola" }] }] });
    assert.equal(r.status, 200);
    assert.equal((await get(s2, "/api/config")).j.imagenesDirectas, true, "un rechazo por tamaño no apaga las fotos");
  } finally { cerrar(s2); }
});

test("LLM_IMAGENES=no: las fotos van como nota para ver_imagen y el panel lo sabe", async () => {
  const dir = temporal();
  const cfg = { ...configPrueba(dir), imagenes: getConfig({ LLM_API_KEY: "k", LLM_IMAGENES: "no" }).imagenes };
  assert.equal(cfg.imagenes, "no");
  assert.equal(getConfig({ LLM_API_KEY: "k" }).imagenes, "auto");
  const pedidos = [];
  const s = await levantar(cfg, async (_url, init) => { pedidos.push(JSON.parse(init.body)); return respuestaOk(); });
  try {
    assert.equal((await get(s, "/api/config")).j.imagenesDirectas, false);
    await post(s, "/api/archivos", { nombre: "foto.png", datos: PNG_1X1 });
    await post(s, "/api/chat", { stream: false, messages: [{ role: "user", content: [foto("archivos/foto.png"), { type: "text", text: "Hola" }] }] });
    assert.equal(pedidos.length, 1);
    assert.match(usuarioDe(pedidos[0]).content, /^\[Foto adjunta: archivos\/foto\.png .*ver_imagen.*\]\n\nHola$/);
  } finally { cerrar(s); }
});

test("historial: las fotos viajan solo en el pedido en curso; las anteriores quedan como nota", () => {
  assert.deepEqual(A.contenidoConFotos("Hola", ["archivos/a.png"]), [{ type: "image_url", image_url: { url: "trabajo:archivos/a.png" } }, { type: "text", text: "Hola" }]);
  assert.equal(A.contenidoConFotos("Hola", []), "Hola");
  assert.equal(A.textoDe(A.contenidoConFotos("Hola", ["archivos/a.png"])), "Hola");
  assert.equal(A.unirContenido("uno", "dos"), "uno\n\ndos");
  const unido = A.unirContenido(A.contenidoConFotos("uno", ["archivos/a.png"]), A.contenidoConFotos("dos", ["archivos/b.jpg"]));
  assert.deepEqual(unido.map((p) => p.type), ["image_url", "image_url", "text"]);
  assert.equal(unido[2].text, "uno\n\ndos");
  const historial = [
    { role: "system", content: "sistema" },
    { role: "user", content: A.contenidoConFotos("PEDIDO 1: " + "x".repeat(2000), ["archivos/recibo.jpg"]) },
    { role: "assistant", content: "El recibo suma 120." },
    { role: "user", content: A.contenidoConFotos("PEDIDO 2", ["archivos/tabla.png"]) },
    { role: "assistant", content: "", tool_calls: [{ id: "c1", type: "function", function: { name: "ver_imagen", arguments: "{}" } }] },
    { role: "tool", tool_call_id: "c1", content: "{\"ok\":true}" },
    { role: "user", _interno: true, content: "(Sistema) Continúa." },
  ];
  for (const agresivo of [false, true]) {
    const m = A.prepararMensajes(historial, { agresivo });
    assert.equal(typeof m[1].content, "string", "el pedido anterior va sin la foto");
    assert.match(m[1].content, /^\[Foto adjunta antes: archivos\/recibo\.jpg\. Si necesitas verla otra vez, usa ver_imagen\.\]\nPEDIDO 1/);
    assert.ok(Array.isArray(m[3].content), "el pedido en curso conserva su foto");
    assert.deepEqual(m[3].content[0], { type: "image_url", image_url: { url: "trabajo:archivos/tabla.png" } });
    assert.notEqual(m[3].content, historial[3].content, "copia: no se modifica el historial");
    if (agresivo) assert.ok(m[1].content.length < 1700, "en modo agresivo el pedido viejo se recorta");
  }
  assert.ok(Array.isArray(historial[1].content), "el historial del panel no cambia");
});

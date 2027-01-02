// Instalador sin pasos de desarrollador: certificado propio de localhost, copia a la carpeta de instalación sin
// perder lo de la persona y los accesos directos (arrancar el servidor sin ventana y abrir la app).
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { crearCertificados, revisar, asegurar, leerMarca, huella, RENOVAR_ANTES_DIAS } from "../scripts/instalador/certificado.mjs";
import { copiarInstalacion, revisarOrigen, DATOS_PERSONA } from "../scripts/instalador/instalar.mjs";
import { abrir, salud, vigilar, vigilanteVivo, tomarCanal, puertoLibre, APPS, ESPERA_MIN_MS, ESPERA_MAX_MS } from "../scripts/instalador/abrir.mjs";
import { createHandler, getConfig } from "../server.mjs";

const tmp = (p = "yupana-inst-") => fs.mkdtempSync(path.join(os.tmpdir(), p));

test("certificado: la CA solo firma para localhost y el del servidor sirve HTTPS confiando solo en ella", async () => {
  const c = crearCertificados();
  const ca = new crypto.X509Certificate(c.ca), cert = new crypto.X509Certificate(c.cert);
  assert.equal(ca.ca, true);
  assert.equal(cert.ca, false);
  assert.ok(cert.checkIssued(ca) && cert.verify(ca.publicKey));
  assert.ok(cert.checkPrivateKey(crypto.createPrivateKey(c.key)));
  assert.match(cert.subjectAltName, /DNS:localhost/);
  assert.match(cert.subjectAltName, /127\.0\.0\.1/);
  assert.ok((new Date(cert.validTo) - Date.now()) / 86_400_000 <= 398, "no más de 397 días");
  assert.ok(!/PRIVATE/.test(c.ca + c.cert), "la clave de la CA no sale");
  // Restricción de nombres en la CA: la CA no sirve para ningún otro sitio.
  const der = Buffer.from(c.ca.replace(/-----[^-]+-----|\s/g, ""), "base64");
  assert.ok(der.includes(Buffer.from([0x06, 0x03, 0x55, 0x1d, 0x1e])), "lleva nameConstraints");
  const s = https.createServer({ key: c.key, cert: c.cert }, (q, r) => r.end("hola")).listen(0);
  await new Promise((r) => s.once("listening", r));
  try {
    const cuerpo = await new Promise((ok, mal) => https.get({ host: "localhost", port: s.address().port, ca: c.ca }, (r) => { let b = ""; r.on("data", (d) => (b += d)).on("end", () => ok(b)); }).on("error", mal));
    assert.equal(cuerpo, "hola");
  } finally { s.close(); }
});

test("certificado: asegurar crea una vez, no toca uno válido y renueva el que vence pronto", () => {
  const dir = tmp();
  assert.equal(revisar(dir).motivo, "falta");
  const a = asegurar(dir);
  assert.equal(a.creado, true);
  assert.equal(leerMarca(dir).huella, a.huella);
  assert.equal(a.huella, huella(new crypto.X509Certificate(fs.readFileSync(path.join(dir, "ca.crt")))));
  const antes = fs.readFileSync(path.join(dir, "localhost.crt"), "utf8");
  const b = asegurar(dir);
  assert.equal(b.creado, false);
  assert.equal(fs.readFileSync(path.join(dir, "localhost.crt"), "utf8"), antes, "uno válido no se toca");
  const despues = new Date(Date.now() + (397 - RENOVAR_ANTES_DIAS + 2) * 86_400_000);
  assert.equal(revisar(dir, despues).motivo, "vence pronto");
  const c = asegurar(dir, despues);
  assert.equal(c.creado, true);
  assert.deepEqual(leerMarca(dir).anteriores, [a.huella], "recuerda la CA anterior para poder quitarla al desinstalar");
  if (process.platform !== "win32") assert.equal(fs.statSync(path.join(dir, "localhost.key")).mode & 0o777, 0o600);
});

test("certificado: uno que no firmó ca.crt o con la clave cambiada se rehace", () => {
  const dir = tmp();
  asegurar(dir);
  const otro = crearCertificados();
  fs.writeFileSync(path.join(dir, "ca.crt"), otro.ca);
  assert.equal(revisar(dir).motivo, "ca.crt no firmó el certificado");
  asegurar(dir);
  fs.writeFileSync(path.join(dir, "localhost.key"), otro.key);
  assert.equal(revisar(dir).motivo, "la clave no corresponde al certificado");
});

function paquete() {
  const p = tmp("yupana-paq-");
  const app = (nombre, extra = {}) => {
    fs.mkdirSync(path.join(p, nombre, "src"), { recursive: true });
    fs.writeFileSync(path.join(p, nombre, "package.json"), JSON.stringify({ name: nombre, version: "9.9.9" }));
    fs.writeFileSync(path.join(p, nombre, "server.mjs"), "// nuevo\n");
    fs.writeFileSync(path.join(p, nombre, "src", "panel.js"), "nuevo\n");
    for (const [f, v] of Object.entries(extra)) { fs.mkdirSync(path.dirname(path.join(p, nombre, f)), { recursive: true }); fs.writeFileSync(path.join(p, nombre, f), v); }
  };
  app("glm-excel", { ".git/HEAD": "x", "node_modules/a.js": "x" });
  app("glm-word");
  app("glm-ppt");
  fs.mkdirSync(path.join(p, "node"));
  fs.writeFileSync(path.join(p, "node", "node.exe"), "binario");
  return p;
}

test("copiar: instala el paquete sin .git ni node_modules y deja instalado.json", () => {
  const p = paquete(), destino = path.join(tmp(), "Yupana");
  const r = copiarInstalacion({ origen: p, destino });
  assert.deepEqual(r.partes, ["node", "glm-excel", "glm-word", "glm-ppt"]);
  assert.equal(fs.readFileSync(path.join(destino, "glm-excel", "server.mjs"), "utf8"), "// nuevo\n");
  assert.ok(fs.existsSync(path.join(destino, "node", "node.exe")));
  assert.ok(!fs.existsSync(path.join(destino, "glm-excel", ".git")));
  assert.ok(!fs.existsSync(path.join(destino, "glm-excel", "node_modules")));
  assert.equal(JSON.parse(fs.readFileSync(path.join(destino, "instalado.json"), "utf8")).version, "9.9.9");
  assert.deepEqual(fs.readdirSync(path.dirname(destino)), ["Yupana"], "no quedan carpetas .nuevo ni .viejo");
});

test("copiar: una actualización conserva .env, memoria, trabajo, valoraciones y logs de la instalación", () => {
  const p = paquete(), destino = path.join(tmp(), "Yupana");
  copiarInstalacion({ origen: p, destino });
  const ex = path.join(destino, "glm-excel");
  fs.writeFileSync(path.join(ex, ".env"), "LLM_MODEL=mio\n");
  fs.writeFileSync(path.join(ex, "memoria.md"), "recuerdo\n");
  fs.mkdirSync(path.join(ex, "trabajo", "sub"), { recursive: true });
  fs.writeFileSync(path.join(ex, "trabajo", "sub", "libro.csv"), "a,b\n");
  fs.writeFileSync(path.join(ex, "feedback.jsonl"), "{}\n");
  fs.writeFileSync(path.join(destino, "glm-word", ".env"), "WORD=1\n");
  fs.writeFileSync(path.join(ex, "server.mjs"), "// viejo\n");
  // El paquete nuevo trae un .env de ejemplo en la raíz de la app: no debe pisar el de la persona.
  fs.writeFileSync(path.join(p, "glm-excel", ".env"), "LLM_MODEL=del-paquete\n");
  const r = copiarInstalacion({ origen: p, destino });
  assert.equal(fs.readFileSync(path.join(ex, ".env"), "utf8"), "LLM_MODEL=mio\n");
  assert.equal(fs.readFileSync(path.join(ex, "memoria.md"), "utf8"), "recuerdo\n");
  assert.equal(fs.readFileSync(path.join(ex, "trabajo", "sub", "libro.csv"), "utf8"), "a,b\n");
  assert.equal(fs.readFileSync(path.join(ex, "feedback.jsonl"), "utf8"), "{}\n");
  assert.equal(fs.readFileSync(path.join(destino, "glm-word", ".env"), "utf8"), "WORD=1\n");
  assert.equal(fs.readFileSync(path.join(ex, "server.mjs"), "utf8"), "// nuevo\n", "el código sí se actualiza");
  assert.ok(r.datos.every((d) => d.de === "instalacion"));
});

test("copiar: sin instalación previa, recupera lo conservado por el desinstalador y si no, el .env de la carpeta del ZIP", () => {
  const p = paquete(), destino = path.join(tmp(), "Yupana"), conservado = tmp("yupana-cons-");
  fs.mkdirSync(path.join(conservado, "glm-excel"), { recursive: true });
  fs.writeFileSync(path.join(conservado, "glm-excel", "memoria.md"), "guardada\n");
  fs.writeFileSync(path.join(p, "glm-excel", ".env"), "LLM_MODEL=zip\n");
  const r = copiarInstalacion({ origen: p, destino, conservado });
  assert.equal(fs.readFileSync(path.join(destino, "glm-excel", "memoria.md"), "utf8"), "guardada\n");
  assert.equal(fs.readFileSync(path.join(destino, "glm-excel", ".env"), "utf8"), "LLM_MODEL=zip\n");
  assert.deepEqual(r.datos.map((d) => `${d.item}:${d.de}`).sort(), [".env:paquete", "memoria.md:conservado"]);
});

test("copiar: rechaza una carpeta que no es Yupana y un destino dentro del paquete", () => {
  assert.equal(revisarOrigen(tmp()).ok, false);
  const p = paquete();
  assert.throws(() => copiarInstalacion({ origen: p, destino: path.join(p, "dentro") }), /no puede estar dentro/);
  assert.throws(() => copiarInstalacion({ origen: tmp(), destino: path.join(tmp(), "Y") }), /glm-excel/);
});

test("copiar: la lista de datos de la persona cubre todo lo que las apps ignoran en git", () => {
  const ignorados = fs.readFileSync(new URL("../.gitignore", import.meta.url), "utf8");
  for (const item of [".env", "memoria.md", "trabajo", "feedback.jsonl", "logs"]) {
    assert.ok(ignorados.includes(item), item);
    assert.ok(DATOS_PERSONA["glm-excel"].includes(item), item);
  }
});

test("abrir: si el vigilante no corre, lo lanza, espera a la app y abre el programa de Office", async () => {
  let arriba = false, lanzados = 0, abierto = "";
  const r = await abrir("word", {
    hayVigilante: async () => false, revisarSalud: async () => arriba,
    lanzar: () => { lanzados++; setTimeout(() => { arriba = true; }, 30); },
    abrirApp: (p) => { abierto = p; }, aviso: () => assert.fail("no debería avisar"), pausaMs: 10, esperaMs: 2000,
  });
  assert.deepEqual(r, { ok: true, lanzado: true });
  assert.equal(lanzados, 1);
  assert.equal(abierto, "winword");
});

test("abrir: con el vigilante corriendo no lanza otro; «servidor» no abre ningún programa", async () => {
  let abierto = "";
  const r = await abrir("servidor", { hayVigilante: async () => true, revisarSalud: async () => true, lanzar: () => assert.fail("ya corría"), abrirApp: (p) => { abierto = p; } });
  assert.deepEqual(r, { ok: true, lanzado: false });
  assert.equal(abierto, "");
});

test("abrir: Word sin key en Excel no espera en vano: pide conectar el modelo y abre Excel", async () => {
  let aviso = "", abierto = "";
  const r = await abrir("word", {
    hayVigilante: async () => true, revisarSalud: async (puerto) => puerto === APPS.excel.puerto, leerEstado: async () => ({ app: "glm-excel", key: false }),
    lanzar: () => assert.fail("Excel ya corría"), abrirApp: (p) => { abierto = p; }, aviso: (t) => { aviso = t; }, pausaMs: 5, esperaMs: 60_000,
  });
  assert.equal(r.sinKey, true);
  assert.match(aviso, /conecta tu modelo en Excel/);
  assert.equal(abierto, "excel");
});

test("abrir: si la app no contesta, avisa dónde está el motivo y no abre Office", async () => {
  let aviso = "", abierto = "";
  const r = await abrir("powerpoint", {
    hayVigilante: async () => true, revisarSalud: async (puerto) => puerto === APPS.excel.puerto, leerEstado: async () => ({ app: "glm-excel", key: true }), lanzar: () => assert.fail("Excel ya corría"),
    abrirApp: (p) => { abierto = p; }, aviso: (t) => { aviso = t; }, pausaMs: 5, esperaMs: 40,
  });
  assert.equal(r.ok, false);
  assert.match(aviso, /PowerPoint no respondió/);
  assert.match(aviso, /yupana\.log/);
  assert.equal(abierto, "");
  await assert.rejects(abrir("access", { hayVigilante: async () => true, revisarSalud: async () => true }), /No sé abrir/);
});

test("Excel responde /api/salud con su nombre, sin datos de la configuración, y abrir lo reconoce", async () => {
  const c = crearCertificados();
  const cfg = { ...getConfig({ LLM_API_KEY: "sk-no-debe-salir" }), logsDir: "" };
  const s = https.createServer({ key: c.key, cert: c.cert }, createHandler(cfg)).listen(0);
  await new Promise((r) => s.once("listening", r));
  try {
    const puerto = s.address().port;
    const cuerpo = await new Promise((ok, mal) => https.get({ host: "localhost", port: puerto, path: "/api/salud", ca: c.ca }, (r) => { let b = ""; r.on("data", (d) => (b += d)).on("end", () => ok(b)); }).on("error", mal));
    assert.deepEqual(Object.keys(JSON.parse(cuerpo)).sort(), ["app", "key", "version"]);
    assert.equal(JSON.parse(cuerpo).app, "glm-excel");
    assert.equal(JSON.parse(cuerpo).key, true);
    assert.ok(!cuerpo.includes("sk-no-debe-salir"));
    assert.equal(await salud(puerto, "glm-excel", { ca: c.ca }), true);
    assert.equal(await salud(puerto, "glm-word", { ca: c.ca }), false, "otra app en ese puerto no cuenta");
    assert.equal(await salud(puerto, "glm-excel", { ca: crearCertificados().ca }), false, "con otra CA no confía");
  } finally { s.close(); }
});

// En Windows el canal del vigilante es un named pipe; en los demás, un socket en una carpeta.
let nCanal = 0;
function canalPrueba() {
  if (process.platform === "win32") return `\\\\.\\pipe\\yupana-prueba-${process.pid}-${++nCanal}`;
  return path.join(tmp(), "v.sock");
}

test("vigilar: si Yupana se cae lo vuelve a arrancar, esperando más cada vez que se cae seguido", async () => {
  const canal = canalPrueba();
  const esperas = [];
  let t = 0;
  const r = await vigilar({
    canal, vueltas: 4, revisarSalud: async () => false, libre: async () => true, aviso: () => assert.fail("no debería avisar"),
    correr: async () => { t += 1000; return 1; }, esperar: async (ms) => { esperas.push(ms); }, ahora: () => t,
  });
  assert.equal(r.arranques, 4);
  assert.deepEqual(esperas, [ESPERA_MIN_MS * 2, ESPERA_MIN_MS * 4, ESPERA_MIN_MS * 8, ESPERA_MIN_MS * 16]);
  assert.equal(await vigilanteVivo(canal), false, "al terminar suelta el canal");
});

test("vigilar: después de un buen rato arriba, la espera vuelve a ser corta", async () => {
  const esperas = [];
  let t = 0;
  await vigilar({
    canal: canalPrueba(), vueltas: 2, revisarSalud: async () => false, libre: async () => true,
    correr: async () => { t += 11 * 60_000; return 1; }, esperar: async (ms) => { esperas.push(ms); }, ahora: () => t,
  });
  assert.deepEqual(esperas, [ESPERA_MIN_MS, ESPERA_MIN_MS]);
});

test("vigilar: si algo ya atiende a Excel no arranca otro, y si otro programa ocupa el puerto avisa una sola vez", async () => {
  let arranques = 0, avisos = [];
  const r = await vigilar({
    canal: canalPrueba(), vueltas: 2, revisarSalud: async () => true, libre: async () => assert.fail("no hace falta mirar"),
    correr: async () => { arranques++; }, esperar: async () => {},
  });
  assert.equal(r.arranques, 0);
  const esperas = [];
  await vigilar({
    canal: canalPrueba(), vueltas: 3, revisarSalud: async () => false, libre: async () => false,
    correr: async () => { arranques++; }, aviso: (t) => avisos.push(t), esperar: async (ms) => { esperas.push(ms); },
  });
  assert.equal(arranques, 0);
  assert.equal(avisos.length, 1);
  assert.match(avisos[0], /puerto 3000/);
  assert.deepEqual(esperas, [ESPERA_MAX_MS, ESPERA_MAX_MS, ESPERA_MAX_MS]);
});

test("vigilar: no corren dos vigilantes a la vez, y un canal que quedó de uno muerto no estorba", async () => {
  const canal = canalPrueba();
  const primero = await tomarCanal(canal);
  assert.ok(primero);
  assert.equal(await vigilanteVivo(canal), true);
  const r = await vigilar({ canal, vueltas: 1, correr: async () => assert.fail("ya había vigilante") });
  assert.equal(r.motivo, "ya_hay_vigilante");
  await new Promise((ok) => primero.close(ok));
  assert.equal(await vigilanteVivo(canal), false);
  if (process.platform !== "win32") fs.writeFileSync(canal, "");   // lo que deja un vigilante que murió sin cerrar
  const segundo = await tomarCanal(canal);
  assert.ok(segundo, "toma el canal aunque haya quedado el archivo");
  await new Promise((ok) => segundo.close(ok));
});

test("puertoLibre distingue un puerto ocupado", async () => {
  const s = net.createServer().listen(0, "localhost");
  await new Promise((r) => s.once("listening", r));
  try { assert.equal(await puertoLibre(s.address().port), false); } finally { s.close(); }
});

test("copiar: trae el .env, la memoria y el trabajo de la carpeta donde Yupana estaba antes", () => {
  const p = paquete(), destino = path.join(tmp(), "Yupana");
  const viejo = tmp("yupana-viejo-");
  fs.mkdirSync(path.join(viejo, "glm-excel", "trabajo"), { recursive: true });
  fs.writeFileSync(path.join(viejo, "glm-excel", ".env"), "LLM_BASE_URL=https://api.deepseek.com/v1\n");
  fs.writeFileSync(path.join(viejo, "glm-excel", "trabajo", "a.csv"), "1\n");
  fs.mkdirSync(path.join(viejo, "glm-ppt"));
  fs.writeFileSync(path.join(viejo, "glm-ppt", ".env"), "PORT=3011\n");
  fs.writeFileSync(path.join(p, "glm-excel", ".env"), "del zip\n");
  const r = copiarInstalacion({ origen: p, destino, anteriores: [viejo, destino, p, path.join(tmp(), "no-existe")] });
  assert.equal(fs.readFileSync(path.join(destino, "glm-excel", ".env"), "utf8"), "LLM_BASE_URL=https://api.deepseek.com/v1\n", "la anterior gana a la del ZIP");
  assert.ok(fs.existsSync(path.join(destino, "glm-excel", "trabajo", "a.csv")));
  assert.equal(fs.readFileSync(path.join(destino, "glm-ppt", ".env"), "utf8"), "PORT=3011\n");
  assert.ok(r.datos.filter((d) => d.de === "anterior").every((d) => d.carpeta === viejo));
});

test("quienContesta reconoce Excel nuevo y viejo (sin /api/salud) y no confunde otro programa", async () => {
  const { quienContesta } = await import("../scripts/instalador/instalar.mjs");
  const c = crearCertificados();
  const servir = (h) => new Promise((ok) => { const s = https.createServer({ key: c.key, cert: c.cert }, h).listen(0, "localhost", () => ok(s)); });
  const json = (res, o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
  const nuevo = await servir((q, r) => q.url === "/api/salud" ? json(r, { app: "glm-word" }) : (r.writeHead(404), r.end()));
  const viejo = await servir((q, r) => q.url === "/api/config" ? json(r, { model: "glm", provider: "api.z.ai", hasKey: true }) : (r.writeHead(404), r.end()));
  const otro = await servir((q, r) => json(r, { hola: 1 }));
  try {
    assert.equal(await quienContesta(nuevo.address().port), "glm-word");
    assert.equal(await quienContesta(viejo.address().port), "glm-excel");
    assert.equal(await quienContesta(otro.address().port), "");
  } finally { nuevo.close(); viejo.close(); otro.close(); }
});

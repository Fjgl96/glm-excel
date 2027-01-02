// Lo que hacen los accesos directos de Yupana instalado. Se asegura de que el vigilante esté corriendo, espera a
// que la app pedida responda y abre Excel, Word o PowerPoint. Con «servidor» solo deja el vigilante corriendo
// (así arranca con Windows).
//
// El vigilante («vigilar») corre sin ventana mientras dure la sesión de Windows: arranca Yupana y, si se cae, lo
// vuelve a arrancar (con esperas crecientes si se cae seguido). Así Excel, Word y PowerPoint, abiertos desde su
// ícono de siempre, encuentran Yupana listo sin que la persona abra nada. Lo que escribe Yupana queda en
// %LOCALAPPDATA%\Yupana\yupana.log. Si otro programa ocupa el puerto de Excel, lo avisa una vez y espera.
//
// Uso: node abrir.mjs excel|word|powerpoint|servidor|vigilar
import { spawn } from "node:child_process";
import fs from "node:fs";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ_EXCEL = path.resolve(AQUI, "..", "..");
export const APPS = {
  excel: { puerto: 3000, app: "glm-excel", programa: "excel", nombre: "Excel" },
  word: { puerto: 3012, app: "glm-word", programa: "winword", nombre: "Word" },
  powerpoint: { puerto: 3011, app: "glm-ppt", programa: "powerpnt", nombre: "PowerPoint" },
};
export const ESPERA_MS = 40_000;
const MAX_LOG = 5 * 1024 * 1024;

export const carpetaDatos = () => path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), ".local", "share"), "Yupana");
export const archivoLog = () => path.join(carpetaDatos(), "yupana.log");
function leerCa() { try { return fs.readFileSync(path.join(os.homedir(), ".office-addin-dev-certs", "ca.crt")); } catch { return undefined; } }

// Lo que contesta /api/salud en ese puerto (por HTTPS, confiando solo en la CA local), o null si nadie contesta.
export function estado(puerto, { ca = leerCa(), timeoutMs = 2000, host = "localhost" } = {}) {
  return new Promise((listo) => {
    const req = https.get({ host, port: puerto, path: "/api/salud", ca, timeout: timeoutMs }, (res) => {
      let cuerpo = "";
      res.setEncoding("utf8");
      res.on("data", (d) => { if (cuerpo.length < 4096) cuerpo += d; });
      res.on("end", () => { try { listo(res.statusCode === 200 ? JSON.parse(cuerpo) : null); } catch { listo(null); } });
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => listo(null));
  });
}
// ¿Responde la app esperada en su puerto? Otra app en ese puerto no cuenta.
export async function salud(puerto, app, opciones) { const e = await estado(puerto, opciones); return !!e && e.app === app; }

function prepararLog() {
  const f = archivoLog();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  try { if (fs.statSync(f).size > MAX_LOG) fs.renameSync(f, f + ".1"); } catch { /* no había */ }
  return f;
}

// Arranca yupana.mjs sin ventana, con su salida al log, y resuelve con su código de salida cuando termina.
export function correrServidor({ raiz = RAIZ_EXCEL, node = process.execPath } = {}) {
  const f = prepararLog();
  const fd = fs.openSync(f, "a");
  fs.writeSync(fd, `\n--- ${new Date().toISOString()} Yupana arranca ---\n`);
  const hijo = spawn(node, [path.join(raiz, "yupana.mjs")], { cwd: raiz, windowsHide: true, stdio: ["ignore", fd, fd] });
  fs.closeSync(fd);
  return new Promise((listo) => { hijo.on("exit", (c) => listo(c === null ? 1 : c)); hijo.on("error", () => listo(1)); });
}

// ¿Está libre el puerto? (Nadie escucha en localhost ahí.)
export function puertoLibre(puerto) {
  return new Promise((listo) => {
    const s = net.createServer();
    s.once("error", () => listo(false));
    s.listen(puerto, "localhost", () => s.close(() => listo(true)));
  });
}

// Que no haya dos vigilantes: el vigilante escucha en un canal local (un named pipe en Windows) mientras vive. Si
// otro ya lo tiene, el segundo se va. El sistema lo suelta solo si el proceso muere, así que no queda una marca
// vieja que confunda (como pasaría con un archivo con el PID).
export function canalVigilante() {
  if (process.platform === "win32") return `\\\\.\\pipe\\yupana-vigilante-${String(os.userInfo().username || "").replace(/[^\w.-]/g, "")}`;
  return path.join(carpetaDatos(), "vigilante.sock");
}
export function vigilanteVivo(canal = canalVigilante()) {
  return new Promise((listo) => {
    const c = net.connect(canal);
    c.once("connect", () => { c.destroy(); listo(true); });
    c.once("error", () => listo(false));
  });
}
export function tomarCanal(canal = canalVigilante()) {
  const escuchar = () => new Promise((listo) => {
    const s = net.createServer((c) => c.end());
    s.once("error", (e) => listo({ error: e }));
    s.listen(canal, () => listo({ server: s }));
  });
  return (async () => {
    if (process.platform !== "win32") fs.mkdirSync(path.dirname(canal), { recursive: true });
    let r = await escuchar();
    if (r.server) return r.server;
    if (await vigilanteVivo(canal)) return null;
    // Un socket que quedó de un vigilante que murió (solo pasa fuera de Windows): se borra y se toma.
    if (process.platform !== "win32") { try { fs.rmSync(canal, { force: true }); } catch { /* sigue */ } r = await escuchar(); if (r.server) return r.server; }
    return null;
  })();
}

export function lanzarVigilante({ node = process.execPath } = {}) {
  const hijo = spawn(node, [fileURLToPath(import.meta.url), "vigilar"], { cwd: RAIZ_EXCEL, detached: true, windowsHide: true, stdio: "ignore" });
  hijo.unref();
  return hijo.pid;
}

export const ESPERA_MIN_MS = 2_000, ESPERA_MAX_MS = 60_000, ESTABLE_MS = 10 * 60_000;

// Bucle del vigilante. Con vueltas se corta (para las pruebas); sin él, corre hasta que cierren la sesión.
export async function vigilar(o = {}) {
  const { correr = correrServidor, revisarSalud = salud, libre = puertoLibre, aviso = avisar, esperar = dormir,
    ahora = Date.now, vueltas = Infinity, canal = canalVigilante() } = o;
  const servidorCanal = await tomarCanal(canal);
  if (!servidorCanal) return { motivo: "ya_hay_vigilante" };
  const soltar = () => { try { servidorCanal.close(); } catch { /* ya cerrado */ } };
  let espera = ESPERA_MIN_MS, avisado = false, arranques = 0;
  try {
    for (let i = 0; i < vueltas; i++) {
      // Si algo ya atiende a Excel (por ejemplo, un Yupana abierto a mano), no se arranca otro: se mira de nuevo luego.
      if (await revisarSalud(APPS.excel.puerto, APPS.excel.app)) { espera = ESPERA_MIN_MS; await esperar(30_000); continue; }
      if (!(await libre(APPS.excel.puerto))) {
        if (!avisado) { aviso(`Otro programa está usando el puerto ${APPS.excel.puerto}, que Yupana necesita. Ciérralo y Yupana arrancará solo.`); avisado = true; }
        await esperar(ESPERA_MAX_MS);
        continue;
      }
      avisado = false;
      const inicio = ahora();
      arranques++;
      await correr();
      espera = ahora() - inicio >= ESTABLE_MS ? ESPERA_MIN_MS : Math.min(espera * 2, ESPERA_MAX_MS);
      await esperar(espera);
    }
  } finally { soltar(); }
  return { arranques };
}

export function abrirPrograma(programa) {
  if (process.platform !== "win32") return;
  spawn("cmd.exe", ["/d", "/c", "start", "", programa], { detached: true, windowsHide: true, stdio: "ignore" }).unref();
}

// Aviso visible aunque no haya ventana: un cuadro de mensaje de Windows. El texto va por una variable de
// entorno, nunca dentro del comando.
export function avisar(texto) {
  console.error(texto);
  if (process.platform !== "win32" || process.env.YUPANA_PRUEBA === "1") return;
  spawn("powershell.exe", ["-NoProfile", "-WindowStyle", "Hidden", "-Command",
    "Add-Type -AssemblyName PresentationFramework; [void][System.Windows.MessageBox]::Show($env:YUPANA_AVISO, 'Yupana')"],
  { env: { ...process.env, YUPANA_AVISO: texto }, detached: true, windowsHide: true, stdio: "ignore" }).unref();
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

export async function abrir(que, o = {}) {
  const { revisarSalud = salud, leerEstado = estado, lanzar = lanzarVigilante, hayVigilante = vigilanteVivo,
    abrirApp = abrirPrograma, aviso = avisar, esperaMs = ESPERA_MS, pausaMs = 500 } = o;
  const objetivo = que === "servidor" ? APPS.excel : APPS[que];
  if (!objetivo) throw new Error(`No sé abrir «${que}». Usa excel, word, powerpoint o servidor.`);
  let lanzado = false;
  // El vigilante se lanza siempre que no esté: aunque Yupana ya responda, es él quien lo levanta si se cae.
  if (!(await hayVigilante())) { lanzar(); lanzado = true; }
  const hasta = Date.now() + esperaMs;
  // Word y PowerPoint arrancan cuando ya hay key: si Excel responde sin key, no tiene sentido esperar.
  const sinKey = async () => { if (objetivo === APPS.excel) return false; const e = await leerEstado(APPS.excel.puerto); return !!e && e.app === APPS.excel.app && e.key === false; };
  let ok = await revisarSalud(objetivo.puerto, objetivo.app);
  while (!ok && Date.now() < hasta) {
    if (await sinKey()) {
      aviso(`Antes de usar Yupana en ${objetivo.nombre}, conecta tu modelo en Excel: Inicio > Yupana > Modelo. ${objetivo.nombre} usa esa misma configuración; después vuelve a abrir este acceso directo.`);
      abrirApp(APPS.excel.programa);
      return { ok: false, lanzado, sinKey: true };
    }
    await dormir(pausaMs);
    ok = await revisarSalud(objetivo.puerto, objetivo.app);
  }
  if (!ok) {
    aviso(`Yupana para ${objetivo.nombre} no respondió. ${lanzado ? "Lo intenté arrancar, pero" : "Yupana está abierto, pero"} esa parte no contesta. ` +
      `El motivo está en ${archivoLog()}. Puedes volver a abrir el acceso directo o reinstalar Yupana.`);
    return { ok: false, lanzado };
  }
  if (que !== "servidor") abrirApp(objetivo.programa);
  return { ok: true, lanzado };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "vigilar") vigilar().then(() => process.exit(0), () => process.exit(1));
  else abrir(process.argv[2] || "excel").then((r) => process.exit(r.ok ? 0 : 1), (e) => { avisar(e.message); process.exit(1); });
}

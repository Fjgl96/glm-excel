// Lo que hacen los accesos directos de Yupana instalado: arranca el servidor en segundo plano si no está
// corriendo (sin ventana negra; lo que escribe queda en %LOCALAPPDATA%\Yupana\yupana.log), espera a que la app
// pedida responda y abre Excel, Word o PowerPoint. Con «servidor» solo lo deja corriendo (inicio de Windows).
//
// Uso: node abrir.mjs excel|word|powerpoint|servidor
import { spawn } from "node:child_process";
import fs from "node:fs";
import https from "node:https";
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

// Arranca yupana.mjs separado de este proceso, sin ventana, con su salida al log.
export function lanzarServidor({ raiz = RAIZ_EXCEL, node = process.execPath } = {}) {
  const f = prepararLog();
  const fd = fs.openSync(f, "a");
  fs.writeSync(fd, `\n--- ${new Date().toISOString()} Yupana arranca ---\n`);
  const hijo = spawn(node, [path.join(raiz, "yupana.mjs")], { cwd: raiz, detached: true, windowsHide: true, stdio: ["ignore", fd, fd] });
  hijo.unref();
  fs.closeSync(fd);
  return hijo.pid;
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
  const { revisarSalud = salud, leerEstado = estado, lanzar = lanzarServidor, abrirApp = abrirPrograma, aviso = avisar, esperaMs = ESPERA_MS, pausaMs = 500 } = o;
  const objetivo = que === "servidor" ? APPS.excel : APPS[que];
  if (!objetivo) throw new Error(`No sé abrir «${que}». Usa excel, word, powerpoint o servidor.`);
  let lanzado = false;
  if (!(await revisarSalud(APPS.excel.puerto, APPS.excel.app))) { lanzar(); lanzado = true; }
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
  abrir(process.argv[2] || "excel").then((r) => process.exit(r.ok ? 0 : 1), (e) => { avisar(e.message); process.exit(1); });
}

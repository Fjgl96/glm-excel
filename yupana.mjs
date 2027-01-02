// Yupana en un solo proceso y una sola ventana: Excel (este repo), Word (glm-word) y PowerPoint (glm-ppt).
// Cada app sigue en su puerto (3000, 3012 y 3011), así cada panel conserva su propio origen: el panel de Word
// no puede usar la API de Excel (Python, archivos, memoria) aunque corran en el mismo proceso.
//
// Orden: Excel primero (PowerPoint se conecta con él al abrir). Si Excel no arranca, no se abre nada más y el
// proceso termina con código 1. Después, Word y PowerPoint a la vez, cada uno con un tiempo máximo: una app que
// se cuelga no deja esperando a la otra.
//
// Antes de importar una app se lee su package.json: tiene que llamarse como se espera y declarar la versión del
// contrato de arranque (yupana.arranque). Importar un módulo ya ejecuta su código, así que esa comprobación va
// antes. No protege contra una carpeta reemplazada a propósito: eso lo verificará el instalador.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { arrancar as arrancarExcel } from "./server.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));

export const CONTRATO_ARRANQUE = 1;
export const ESPERA_APP_MS = 20_000;
export const APPS = [
  { carpeta: "glm-word", nombre: "Word", nodeMinimo: "20.6" },
  { carpeta: "glm-ppt", nombre: "PowerPoint", nodeMinimo: "20.6" },
];

// Lee el package.json de una carpeta candidata: { ok, version } si es la app esperada con el contrato de arranque,
// { ok: false, motivo } si no ("otra_app", "sin_arranque", "contrato_distinto"), o null si no hay app ahí.
export function revisarApp(dir, carpeta, leer = (f) => fs.readFileSync(f, "utf8"), existe = fs.existsSync) {
  if (!existe(path.join(dir, "server.mjs")) || !existe(path.join(dir, "package.json"))) return null;
  let pkg;
  try { pkg = JSON.parse(leer(path.join(dir, "package.json"))); } catch { return { ok: false, motivo: "otra_app" }; }
  if (!pkg || pkg.name !== carpeta) return { ok: false, motivo: "otra_app" };
  const contrato = pkg.yupana && pkg.yupana.arranque;
  if (contrato === undefined) return { ok: false, motivo: "sin_arranque", version: pkg.version };
  if (contrato !== CONTRATO_ARRANQUE) return { ok: false, motivo: "contrato_distinto", version: pkg.version };
  return { ok: true, version: pkg.version };
}

// Dónde está una app: primero la carpeta hermana (como en Yupana-Windows.zip), luego dentro de glm-excel. Se usa
// la primera que cumple el contrato; si ninguna lo cumple, se informa el motivo de la primera que se encontró.
export function buscarApp(carpeta, raiz = ROOT, leer, existe = fs.existsSync) {
  let primera = null;
  for (const dir of [path.join(raiz, "..", carpeta), path.join(raiz, carpeta)]) {
    const r = revisarApp(dir, carpeta, leer, existe);
    if (!r) continue;
    if (r.ok) return { ...r, archivo: path.join(dir, "server.mjs") };
    if (!primera) primera = { ...r, dir };
  }
  return primera;
}

export function nodeAlcanza(version, minimo) {
  const a = String(version).split(".").map(Number), b = String(minimo).split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return true;
}

const primeraLinea = (e) => String((e && e.message) || e).split("\n")[0].slice(0, 300);

function conTiempo(promesa, ms) {
  let t;
  return Promise.race([
    promesa.finally(() => clearTimeout(t)),
    new Promise((ok) => { t = setTimeout(() => ok({ tiempo: true }), ms); }),
  ]);
}

async function arrancarApp(app, { raiz, importar, versionNode, log, leer, existe, opciones, esperaMs }) {
  const hallada = buscarApp(app.carpeta, raiz, leer, existe);
  if (!hallada) return { estado: "falta" };
  if (!hallada.ok) return { estado: hallada.motivo === "otra_app" ? "otra_app" : "sin_arranque", version: hallada.version };
  if (!nodeAlcanza(versionNode, app.nodeMinimo)) return { estado: "node_viejo" };
  try {
    const intento = (async () => {
      const mod = await importar(hallada.archivo);
      if (typeof mod.arrancar !== "function") return { estado: "sin_arranque", version: hallada.version };
      const x = await mod.arrancar({ log, ...(opciones || {}) });
      return x.error ? { estado: "error", error: x.error } : { estado: "listo", server: x.server, version: hallada.version };
    })();
    const r = await conTiempo(intento, esperaMs);
    if (!r.tiempo) return r;
    // Se pasó del tiempo: si termina de arrancar después, queda abierta y se avisa; si falla, también se avisa.
    intento.then((tarde) => log(tarde.estado === "listo" ? `${app.nombre}: abierto (tardó más de lo normal).` : describirEstado(app.nombre, tarde, app.nodeMinimo)),
      (e) => log(`${app.nombre}: no arrancó. ${primeraLinea(e)}`));
    return { estado: "tiempo" };
  } catch (e) {
    return { estado: "error", error: primeraLinea(e) };
  }
}

// Texto para la persona, una línea por app.
export function describirEstado(nombre, a, minimo = "20.6") {
  switch (a.estado) {
    case "listo": return `${nombre}: abierto.`;
    case "falta": return `${nombre}: no está instalado junto a Excel (carpeta glm-${nombre === "Word" ? "word" : "ppt"}).`;
    case "sin_arranque": return `${nombre}: la carpeta es de una versión anterior${a.version ? ` (v${a.version})` : ""}. Actualízala para abrirla desde aquí; mientras, su acceso directo la abre aparte.`;
    case "otra_app": return `${nombre}: la carpeta no es de Yupana para ${nombre}. No la abrí.`;
    case "node_viejo": return `${nombre}: necesita Node.js ${minimo} o superior. Excel funciona igual.`;
    case "tiempo": return `${nombre}: no terminó de arrancar en ${ESPERA_APP_MS / 1000} segundos. Las demás siguen; revisa los mensajes de arriba.`;
    case "error": return `${nombre}: no arrancó. ${a.error}`;
    default: return `${nombre}: ${a.estado}.`;
  }
}

// Devuelve { excel, apps: { Word: { estado, … }, PowerPoint: … } }. Nunca lanza.
export async function arrancarYupana({
  raiz = ROOT, excel = arrancarExcel, importar = (f) => import(pathToFileURL(f).href),
  versionNode = process.versions.node, log = console.log, leer, existe = fs.existsSync, opcionesApp = {},
  esperaMs = ESPERA_APP_MS,
} = {}) {
  let rExcel;
  try { rExcel = await excel({ log }); } catch (e) { rExcel = { error: "No pude abrir el servidor de Excel: " + primeraLinea(e) }; }
  if (!rExcel || rExcel.error) return { excel: rExcel || { error: "No pude abrir el servidor de Excel." }, apps: {} };
  const resultados = await Promise.allSettled(APPS.map((app) =>
    arrancarApp(app, { raiz, importar, versionNode, log, leer, existe, opciones: opcionesApp[app.nombre], esperaMs })));
  const apps = {};
  APPS.forEach((app, i) => {
    const r = resultados[i];
    apps[app.nombre] = r.status === "fulfilled" ? r.value : { estado: "error", error: primeraLinea(r.reason) };
  });
  // En una instalación nueva todavía no hay key: Word y PowerPoint no arrancan hasta que la persona la guarda
  // en el panel de Excel. Cuando lo hace, se vuelven a intentar las que quedaron con error, sin reiniciar Yupana.
  let reintentando = null;
  const reintentar = () => {
    if (reintentando) return reintentando;
    reintentando = (async () => {
      for (const app of APPS) {
        if (apps[app.nombre].estado !== "error") continue;
        const r = await arrancarApp(app, { raiz, importar, versionNode, log, leer, existe, opciones: opcionesApp[app.nombre], esperaMs });
        if (r.estado === "listo") { apps[app.nombre] = r; log(`${app.nombre}: abierto, con la configuración que guardaste.`); }
      }
    })().finally(() => { reintentando = null; });
    return reintentando;
  };
  if (rExcel.handler) rExcel.handler.alGuardarConfig = reintentar;
  return { excel: rExcel, apps, reintentar };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Una excepción que nadie atrapó deja el proceso en un estado desconocido, y ahora atiende a las tres apps:
  // se anota una línea (sin la pila, que puede traer datos) y se cierra con código 1, para que quien lo lanzó sepa
  // que Yupana se detuvo. Los errores de cada pedido ya se atrapan dentro de cada servidor.
  const cerrar = (tipo) => (e) => {
    console.error(`Yupana se detuvo por un error inesperado (${tipo}): ${primeraLinea(e)}`);
    console.error("Vuelve a abrir Yupana con el acceso directo. Si se repite, manda los logs de la carpeta logs.");
    process.exit(1);
  };
  process.on("uncaughtException", cerrar("excepción"));
  process.on("unhandledRejection", cerrar("promesa rechazada"));
  arrancarYupana().then(({ excel, apps }) => {
    if (excel.error) { console.error(excel.error); process.exit(1); }
    console.log("");
    console.log("Excel: abierto.");
    for (const app of APPS) console.log(describirEstado(app.nombre, apps[app.nombre], app.nodeMinimo));
    console.log("Deja esta ventana abierta mientras uses Yupana. Aquí verás el tiempo y los tokens de cada llamada.");
  }, cerrar("arranque"));
}

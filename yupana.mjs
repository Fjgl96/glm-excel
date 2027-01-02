// Yupana en un solo proceso y una sola ventana: Excel (este repo), Word (glm-word) y PowerPoint (glm-ppt).
// Cada app sigue en su puerto (3000, 3012 y 3011), así cada panel conserva su propio origen: el panel de Word
// no puede usar la API de Excel (Python, archivos, memoria) aunque corran en el mismo proceso.
// Word y PowerPoint se buscan en carpetas hermanas (../glm-word) o dentro de esta (./glm-word). Si una no está,
// o no arranca, se avisa y las demás siguen. Excel arranca primero: PowerPoint se conecta con él al abrir.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { arrancar as arrancarExcel } from "./server.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));

export const APPS = [
  { carpeta: "glm-word", nombre: "Word", nodeMinimo: "20.6" },
  { carpeta: "glm-ppt", nombre: "PowerPoint", nodeMinimo: "20.6" },
];

export function buscarApp(carpeta, raiz = ROOT, existe = fs.existsSync) {
  for (const dir of [path.join(raiz, "..", carpeta), path.join(raiz, carpeta)]) {
    const server = path.join(dir, "server.mjs");
    if (existe(server)) return server;
  }
  return null;
}

export function nodeAlcanza(version, minimo) {
  const a = String(version).split(".").map(Number), b = String(minimo).split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return true;
}

// Devuelve { excel, apps: { Word: { estado, error? }, PowerPoint: … } }. estado: "listo", "falta",
// "node_viejo", "error" o "sin_arranque" (una versión de la app anterior al lanzador único).
export async function arrancarYupana({
  raiz = ROOT, excel = arrancarExcel, importar = (f) => import(pathToFileURL(f).href),
  versionNode = process.versions.node, log = console.log, existe = fs.existsSync, opcionesApp = {},
} = {}) {
  const rExcel = await excel({ log });
  if (rExcel.error) return { excel: rExcel, apps: {} };
  const apps = {};
  for (const app of APPS) {
    const archivo = buscarApp(app.carpeta, raiz, existe);
    if (!archivo) { apps[app.nombre] = { estado: "falta" }; continue; }
    if (!nodeAlcanza(versionNode, app.nodeMinimo)) {
      apps[app.nombre] = { estado: "node_viejo" };
      log(`Yupana para ${app.nombre} necesita Node.js ${app.nodeMinimo} o superior (tienes ${versionNode}). Excel funciona igual.`);
      continue;
    }
    try {
      const mod = await importar(archivo);
      if (typeof mod.arrancar !== "function") {
        apps[app.nombre] = { estado: "sin_arranque" };
        log(`Yupana para ${app.nombre} es de una versión anterior: actualiza la carpeta ${app.carpeta} para abrirla desde aquí.`);
        continue;
      }
      const r = await mod.arrancar({ log, ...(opcionesApp[app.nombre] || {}) });
      if (r.error) { apps[app.nombre] = { estado: "error", error: r.error }; log(`Yupana para ${app.nombre} no arrancó: ${r.error}`); }
      else apps[app.nombre] = { estado: "listo", server: r.server };
    } catch (e) {
      apps[app.nombre] = { estado: "error", error: e.message };
      log(`Yupana para ${app.nombre} no arrancó: ${e.message}`);
    }
  }
  return { excel: rExcel, apps };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Un error inesperado se registra pero no tumba el servidor.
  process.on("uncaughtException", (e) => console.error("Error no controlado:", e?.message || e));
  process.on("unhandledRejection", (e) => console.error("Promesa rechazada:", e?.message || e));
  arrancarYupana().then(({ excel, apps }) => {
    if (excel.error) { console.error(excel.error); process.exit(1); }
    const listas = ["Excel", ...Object.entries(apps).filter(([, a]) => a.estado === "listo").map(([n]) => n)];
    console.log(`Abiertos en esta ventana: ${listas.join(", ")}.`);
    console.log("Deja esta ventana abierta mientras uses Yupana. Aquí verás el tiempo y los tokens de cada llamada.");
  });
}

// Copia Yupana a su carpeta de instalación (por defecto %LOCALAPPDATA%\Programs\Yupana) sin perder nada de la
// persona: la configuración (.env), la memoria, la carpeta de trabajo, las valoraciones y los logs de cada app.
// Lo llama instalar.ps1; aquí va todo lo que no depende de Windows, para poder probarlo en cualquier sistema.
//
// Los datos de la persona se toman, en este orden: de la instalación que ya existe, de lo que el desinstalador
// guardó aparte (conservado), de las carpetas donde Yupana estaba antes (el instalador las encuentra por los
// accesos directos viejos y el registro de Office) y, si no hay nada, de la carpeta desde la que se instala.
// Así quien venía usando Yupana desde la carpeta del ZIP no pierde su proveedor, su memoria ni su trabajo.
//
// Uso: node instalar.mjs copiar <origen> <destino> [conservado] [anterior ...]   → imprime el resultado en JSON.
import fs from "node:fs";
import https from "node:https";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PARTES = ["node", "glm-excel", "glm-word", "glm-ppt"];
export const DATOS_PERSONA = {
  "glm-excel": [".env", "memoria.md", "feedback.jsonl", "trabajo", "logs"],
  "glm-word": [".env", "logs"],
  "glm-ppt": [".env", "logs"],
};
const FUERA = new Set([".git", "node_modules", "dist", "capturas-e2e"]);

// Revisa que la carpeta de origen sea un paquete de Yupana: tiene glm-excel con su package.json.
export function revisarOrigen(origen) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(origen, "glm-excel", "package.json"), "utf8"));
    if (pkg.name !== "glm-excel") return { ok: false, motivo: "glm-excel no es Yupana para Excel" };
    return { ok: true, version: pkg.version, partes: PARTES.filter((p) => fs.existsSync(path.join(origen, p))) };
  } catch { return { ok: false, motivo: "no encontré glm-excel junto al instalador" }; }
}

function esDatoPersona(parte, relativo) {
  const lista = DATOS_PERSONA[parte] || [];
  const primero = relativo.split(/[\\/]/)[0];
  return lista.includes(primero);
}

export function copiarInstalacion({ origen, destino, conservado = "", anteriores = [] }) {
  const r = revisarOrigen(origen);
  if (!r.ok) throw new Error(r.motivo);
  origen = path.resolve(origen); destino = path.resolve(destino);
  if (destino === origen || destino.startsWith(origen + path.sep)) throw new Error("la carpeta de instalación no puede estar dentro de la carpeta del paquete");
  anteriores = anteriores.map((a) => path.resolve(a)).filter((a) => a !== destino && a !== origen && fs.existsSync(path.join(a, "glm-excel")));
  const sufijo = `${process.pid}-${Date.now().toString(36)}`;
  const nuevo = `${destino}.nuevo-${sufijo}`, viejo = `${destino}.viejo-${sufijo}`;
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const datos = [];
  try {
    for (const parte of r.partes) {
      const de = path.join(origen, parte);
      fs.cpSync(de, path.join(nuevo, parte), {
        recursive: true,
        filter: (f) => {
          const rel = path.relative(de, f);
          if (!rel) return true;
          if (rel.split(/[\\/]/).some((s) => FUERA.has(s))) return false;
          return !esDatoPersona(parte, rel);
        },
      });
    }
    for (const [parte, lista] of Object.entries(DATOS_PERSONA)) {
      if (!r.partes.includes(parte)) continue;
      for (const item of lista) {
        const fuentes = [
          ["instalacion", path.join(destino, parte, item)],
          ["conservado", conservado && path.join(conservado, parte, item)],
          ...anteriores.map((a) => ["anterior", path.join(a, parte, item)]),
          ["paquete", path.join(origen, parte, item)],
        ];
        const hallada = fuentes.find(([, f]) => f && fs.existsSync(f));
        if (!hallada) continue;
        fs.cpSync(hallada[1], path.join(nuevo, parte, item), { recursive: true });
        datos.push({ parte, item, de: hallada[0], ...(hallada[0] === "anterior" ? { carpeta: path.dirname(path.dirname(hallada[1])) } : {}) });
      }
    }
    fs.writeFileSync(path.join(nuevo, "instalado.json"), JSON.stringify({ version: r.version, partes: r.partes, fecha: new Date().toISOString() }, null, 2) + "\n");
  } catch (e) {
    fs.rmSync(nuevo, { recursive: true, force: true });
    throw e;
  }
  // Cambio de carpetas: la anterior se aparta, la nueva entra y solo entonces se borra la anterior.
  const habia = fs.existsSync(destino);
  if (habia) fs.renameSync(destino, viejo);
  try { fs.renameSync(nuevo, destino); }
  catch (e) {
    if (habia) { try { fs.renameSync(viejo, destino); } catch { /* queda en viejo */ } }
    fs.rmSync(nuevo, { recursive: true, force: true });
    throw e;
  }
  if (habia) fs.rmSync(viejo, { recursive: true, force: true });
  return { version: r.version, partes: r.partes, datos, destino };
}

function pedirJson(puerto, ruta, timeoutMs) {
  return new Promise((listo) => {
    const req = https.get({ host: "localhost", port: puerto, path: ruta, rejectUnauthorized: false, timeout: timeoutMs }, (res) => {
      let b = "";
      res.setEncoding("utf8");
      res.on("data", (d) => { if (b.length < 8192) b += d; });
      res.on("end", () => { try { listo(res.statusCode === 200 ? JSON.parse(b) : null); } catch { listo(null); } });
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => listo(null));
  });
}

// ¿Qué app de Yupana contesta en ese puerto? Solo sirve para reconocer un Yupana anterior antes de cerrarlo:
// por eso acepta cualquier certificado (el de una instalación vieja puede no estar en la carpeta de siempre).
// Excel antes de esta versión no tenía /api/salud: se reconoce por la forma de /api/config.
export async function quienContesta(puerto, { timeoutMs = 2000 } = {}) {
  const s = await pedirJson(puerto, "/api/salud", timeoutMs);
  if (s && /^glm-(excel|word|ppt)$/.test(s.app)) return s.app;
  const c = await pedirJson(puerto, "/api/config", timeoutMs);
  if (c && typeof c.hasKey === "boolean" && "model" in c && "provider" in c) return "glm-excel";
  return "";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === "quien") {
  quienContesta(Number(process.argv[3])).then((app) => { console.log(app); process.exit(0); });
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [accion, origen, destino, conservado, ...anteriores] = process.argv.slice(2);
  if (accion !== "copiar" || !origen || !destino) { console.error("Uso: node instalar.mjs copiar <origen> <destino> [conservado] [anterior ...]"); process.exit(2); }
  try { console.log(JSON.stringify(copiarInstalacion({ origen, destino, conservado, anteriores: anteriores.filter(Boolean) }))); }
  catch (e) { console.error(e.message); process.exit(1); }
}

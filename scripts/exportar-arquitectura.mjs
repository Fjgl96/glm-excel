// Exporta la arquitectura del asistente a un CSV: módulos, secciones del prompt, roles,
// herramientas, skills, guías, límites y funciones de celda, con su texto completo.
// Se genera desde el código real, así que siempre refleja la versión actual.
// Uso: npm run arquitectura   →   docs/arquitectura-modulos.csv
// El CSV va separado por «;» y en UTF-8 con BOM para que Excel en español lo abra bien.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { listarSkills, listarGuias } from "../server.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const A = require(path.join(ROOT, "src/agent.js"));
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");
const VERSION = JSON.parse(leer("package.json")).version;
const MAX_CELDA = 32000; // Excel admite 32.767 caracteres por celda

const filas = [];
let n = 0;
function fila(capa, nombre, origen, usadoPor, descripcion, texto) {
  texto = String(texto || "");
  // Los textos más largos que una celda de Excel se parten en varias filas.
  const partes = texto.length > MAX_CELDA ? Math.ceil(texto.length / MAX_CELDA) : 1;
  for (let p = 0; p < partes; p++) {
    filas.push({
      id: String(++n).padStart(3, "0"), capa, nombre: partes > 1 ? `${nombre} (parte ${p + 1} de ${partes})` : nombre,
      origen, usado_por: usadoPor, descripcion, caracteres: texto.length, texto: texto.slice(p * MAX_CELDA, (p + 1) * MAX_CELDA),
    });
  }
}

const ROLES = Object.keys(A.ROLES);
const nombreRol = (r) => A.ROLES[r].nombre;

// ---------- 1. Módulos (archivos) ----------
function cabecera(rel) {
  const t = leer(rel);
  let m = /^\s*\/\*([\s\S]*?)\*\//.exec(t);
  if (m) return m[1].split("\n").map((l) => l.replace(/^\s*\*?\s?/, "")).join("\n").trim();
  m = /^(?:#.*\n)*\s*"""([\s\S]*?)"""/.exec(t);
  if (m) return m[1].trim();
  const lineas = []; for (const l of t.split("\n")) { if (/^\s*\/\//.test(l)) lineas.push(l.replace(/^\s*\/\/\s?/, "")); else if (lineas.length) break; }
  return lineas.join("\n").trim();
}
const MODULOS = [
  ["server.mjs", "Servidor local (Node)"],
  ["src/agent.js", "Núcleo del agente (panel y pruebas)"],
  ["src/analisis.js", "Análisis estructural del libro"],
  ["src/taskpane.js", "Panel de chat (interfaz)"],
  ["src/functions.js", "Funciones de celda =GLM.*"],
  ["python/runner.py", "Ejecutor de Python"],
  ["manifest.xml", "Manifiesto del complemento de Office"],
  ["tests/excel-falso.js", "Excel simulado para pruebas"],
  ["bitacora.mjs", "Bitácora: logs estructurados (compartido con glm-ppt)"],
  ["scripts/prueba-integral.mjs", "Prueba integral de los dos complementos"],
  ["scripts/ver-logs.mjs", "Resumen de logs de los dos complementos"],
];
for (const [rel, desc] of MODULOS) {
  if (!fs.existsSync(path.join(ROOT, rel))) continue;
  const lineas = leer(rel).split("\n").length;
  fila("Módulo", rel, rel, "", `${desc} · ${lineas} líneas`, rel.endsWith(".xml") ? leer(rel) : cabecera(rel));
}

// ---------- 2. Secciones del prompt de sistema ----------
const chatSecciones = A.SYSTEM_PROMPT;
for (const [clave, lineas] of Object.entries(A.SECCIONES)) {
  const texto = lineas.join("\n");
  const usan = (chatSecciones.includes(texto) ? ["Chat"] : []).concat(ROLES.filter((r) => A.ROLES[r].secciones.includes(clave)).map(nombreRol));
  fila("Prompt: sección", clave, "src/agent.js · SECCIONES", usan.join(", "), lineas[0].replace(/^#\s*/, ""), texto);
}

// ---------- 3. Roles del panel de agentes ----------
for (const r of ROLES) {
  const R = A.ROLES[r];
  const herrs = A.herramientasPara(r).map((t) => t.function.name);
  const desc = [
    `Secciones: ${R.secciones.join(", ")}`,
    `Skills inyectadas: ${(R.skills || []).join(", ") || "ninguna"}`,
    `Catálogo de guías: ${R.guias ? "sí" : "no"}`,
    `Máx. pasos: ${R.maxPasos}`,
    R.terminarCon ? `Termina con: ${R.terminarCon}` : "",
    `Herramientas (${herrs.length}): ${herrs.join(", ")}`,
  ].filter(Boolean).join(" · ");
  fila("Rol", R.nombre, "src/agent.js · ROLES", R.nombre, desc, R.prompt);
}

// ---------- 4. Herramientas ----------
for (const t of A.HERRAMIENTAS) {
  const f = t.function;
  const usan = ["Chat"].filter(() => A.herramientasPara(null).some((x) => x.function.name === f.name))
    .concat(ROLES.filter((r) => A.herramientasPara(r).some((x) => x.function.name === f.name)).map(nombreRol));
  const tipo = A.HERRAMIENTAS_ESCRITURA[f.name] ? "Escribe en el libro o la PC" : "Solo lectura / control";
  fila("Herramienta", f.name, "src/agent.js · HERRAMIENTAS", usan.join(", "), tipo,
    f.description + "\n\nParámetros:\n" + JSON.stringify(f.parameters.properties, null, 2) +
    (f.parameters.required && f.parameters.required.length ? "\nObligatorios: " + f.parameters.required.join(", ") : ""));
}

// ---------- 5. Skills ----------
for (const k of listarSkills()) {
  const usan = ["Chat (catálogo)"].concat(ROLES.filter((r) => (A.ROLES[r].skills || []).includes(k.nombre)).map((r) => nombreRol(r) + " (inyectada)"));
  fila("Skill", k.nombre, `skills/${k.carpeta}/SKILL.md`, usan.join(", "), k.descripcion, leer(`skills/${k.carpeta}/SKILL.md`));
}

// ---------- 6. Guías de conocimiento ----------
const conGuias = ["Chat"].concat(ROLES.filter((r) => A.ROLES[r].guias).map(nombreRol)).join(", ");
for (const g of listarGuias()) fila("Guía", g.nombre, `conocimiento/${g.archivo}`, conGuias + " (con leer_guia)", g.descripcion, leer(`conocimiento/${g.archivo}`));

// ---------- 7. Prompt completo, tal como lo recibe el modelo (sin preferencias del usuario) ----------
const skills = listarSkills(), guias = listarGuias();
const textosSkills = Object.fromEntries(skills.map((k) => [k.nombre, leer(`skills/${k.carpeta}/SKILL.md`)]));
fila("Prompt: completo", "Chat", "src/agent.js · construirSystemPrompt", "Chat", "Secciones + catálogo de guías + catálogo de skills",
  A.construirSystemPrompt(skills.map(({ nombre, descripcion }) => ({ nombre, descripcion })), "", guias));
for (const r of ROLES) {
  fila("Prompt: completo", nombreRol(r), "src/agent.js · sistemaRol", nombreRol(r), "Secciones del rol + instrucciones + skills inyectadas + catálogos",
    A.sistemaRol(r, { textosSkills, skills: skills.map(({ nombre, descripcion }) => ({ nombre, descripcion })), guias }));
}

// ---------- 8. Límites ----------
const fuente = leer("src/agent.js");
for (const [clave, valor] of Object.entries(A.LIMITES)) {
  const m = new RegExp(`\\b${clave}:\\s*[^,]+,\\s*//\\s*(.*)`).exec(fuente);
  fila("Límite", clave, "src/agent.js · LIMITES", "Agente", m ? m[1].trim() : "", String(valor));
}

// ---------- 9. Funciones de celda ----------
for (const f of JSON.parse(leer("src/functions.json")).functions) {
  const params = (f.parameters || []).map((p) => `${p.name}${p.optional ? " (opcional)" : ""}: ${p.description}`).join("\n");
  fila("Función de celda", "=GLM." + f.name, "src/functions.js", "Cualquier celda del libro", f.description, "Parámetros:\n" + params);
}

// ---------- CSV ----------
const COLS = ["id", "capa", "nombre", "origen", "usado_por", "descripcion", "caracteres", "texto"];
const esc = (v) => { const s = String(v ?? ""); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = "﻿" + [COLS.join(";")].concat(filas.map((f) => COLS.map((c) => esc(f[c])).join(";"))).join("\r\n") + "\r\n";
const salida = path.join(ROOT, "docs", "arquitectura-modulos.csv");
fs.mkdirSync(path.dirname(salida), { recursive: true });
fs.writeFileSync(salida, csv, "utf8");
const resumen = {};
for (const f of filas) resumen[f.capa] = (resumen[f.capa] || 0) + 1;
console.log(`Arquitectura v${VERSION}: ${filas.length} filas → ${path.relative(ROOT, salida)}`);
console.log(Object.entries(resumen).map(([k, v]) => `  ${k}: ${v}`).join("\n"));

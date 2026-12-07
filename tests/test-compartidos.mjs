// bitacora.mjs, scripts/prueba-integral.mjs y scripts/ver-logs.mjs deben ser iguales en glm-excel y glm-ppt
// (AGENTS.md, regla 4). Si el repositorio hermano está en la carpeta de al lado, se comparan; si no, se omite.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HERMANO = path.resolve(ROOT, "..", "glm-ppt");
const COMPARTIDOS = ["bitacora.mjs", "scripts/prueba-integral.mjs", "scripts/ver-logs.mjs"];
const leer = (f) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");

test("archivos compartidos idénticos en glm-excel y glm-ppt", { skip: !fs.existsSync(path.join(HERMANO, "bitacora.mjs")) && "glm-ppt no está en ../glm-ppt" }, () => {
  const distintos = COMPARTIDOS.filter((f) => !fs.existsSync(path.join(HERMANO, f)) || leer(path.join(ROOT, f)) !== leer(path.join(HERMANO, f)));
  assert.deepEqual(distintos, [], "Copia estos archivos al otro repositorio en el mismo ciclo (AGENTS.md, regla 4): " + distintos.join(", "));
});

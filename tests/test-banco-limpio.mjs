// El código del asistente no puede reconocer las frases de los casos del banco de escenarios.
// Si lo hace, el banco mide reglas escritas para él y no la capacidad del modelo, y el mismo pedido
// dicho de otra forma se comporta distinto. La prueba compara cada secuencia de 3 palabras de los
// pedidos del banco con el código de src/ (sin tildes ni mayúsculas). Las secuencias que aparecen en
// 3 o más casos son la plantilla común del banco y no cuentan, igual que las que son casi todo conectores.
// Un caso con sus variantes (*-variante) y gemelos (*-ambigua) cuenta como uno: repiten su pedido.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { RESPUESTA_POR_DEFECTO } from "../scripts/escenarios.mjs";

const raiz = new URL("../", import.meta.url);
const normalizar = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const CONECTORES = new Set("a al con como de del el en es la las lo los mas no o para por que se si sin su sus un una y".split(" "));
// Términos de Excel o de finanzas que el código usa por su cuenta, no para reconocer un caso.
// Agregar una frase aquí exige poder explicar por qué no es una regla escrita para el banco.
const GENERICAS = new Set(["de calibri 11", "capital de trabajo", "costo por hora", "el diagnostico final", "ni cambiar el", "valores y formulas"]);

function frasesDelBanco() {
  const dir = new URL("tests/escenarios/", raiz);
  const casos = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")));
  const porFrase = new Map();
  for (const c of casos) {
    const textos = [c.pedido, ...(c.turnos || []).map((t) => (typeof t === "string" ? t : t && t.pedido))].filter(Boolean);
    const vistas = new Set();
    for (const t of textos) {
      const p = normalizar(t).split(" ");
      for (let i = 0; i + 3 <= p.length; i++) {
        const tri = p.slice(i, i + 3);
        if (tri.filter((x) => CONECTORES.has(x)).length >= 2 || tri.some((x) => /^[a-z]{1,3}\d+$/.test(x))) continue;
        vistas.add(tri.join(" "));
      }
    }
    const familia = c.variante_de || c.gemelo_de || c.id;
    for (const f of vistas) porFrase.set(f, (porFrase.get(f) || new Set()).add(familia));
  }
  return [...porFrase].filter(([, ids]) => ids.size < 3).map(([f, ids]) => ({ frase: f, casos: [...ids] }));
}

test("el código de src/ no contiene frases propias de los casos del banco", () => {
  const dir = new URL("src/", raiz);
  const codigo = " " + readdirSync(dir).filter((f) => /\.(js|html)$/.test(f)).map((f) => normalizar(readFileSync(new URL(f, dir), "utf8"))).join(" ") + " ";
  const frases = frasesDelBanco();
  assert.ok(frases.length > 50, "no se encontraron los pedidos del banco");
  const encontradas = frases.filter((x) => !GENERICAS.has(x.frase) && codigo.includes(" " + x.frase + " "));
  assert.deepEqual(encontradas, [], "Frases del banco en el código: " + encontradas.map((x) => `«${x.frase}» (${x.casos.join(", ")})`).join("; "));
});

// Cuando un caso no trae respuesta del usuario, el arnés contesta RESPUESTA_POR_DEFECTO. Si el asistente
// la reconoce (en el código, las guías o las skills), el caso mide esa regla y no el criterio del modelo.
test("la respuesta por defecto del banco no aparece en el código, las guías ni las skills", () => {
  const frase = " " + normalizar(RESPUESTA_POR_DEFECTO) + " ";
  const archivos = [
    ...readdirSync(new URL("src/", raiz)).filter((f) => /\.(js|html)$/.test(f)).map((f) => "src/" + f),
    ...readdirSync(new URL("conocimiento/", raiz)).filter((f) => f.endsWith(".md")).map((f) => "conocimiento/" + f),
    ...readdirSync(new URL("skills/", raiz)).map((d) => "skills/" + d + "/SKILL.md"),
  ];
  assert.ok(archivos.length > 10, "no se encontraron los archivos del asistente");
  const con = archivos.filter((f) => (" " + normalizar(readFileSync(new URL(f, raiz), "utf8")) + " ").includes(frase));
  assert.deepEqual(con, [], "La respuesta por defecto del banco aparece en: " + con.join(", "));
});

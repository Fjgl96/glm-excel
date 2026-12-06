// Pruebas de la v0.5: diseño de contexto (mapa, patrones, diagnóstico), backlog en hoja y panel de agentes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../src/agent.js");
const AN = require("../src/analisis.js");
const { crearExcelFalso } = require("./excel-falso.js");

// ---------- Ayudas ----------
function llamada(id, nombre, args) {
  return { id, type: "function", function: { name: nombre, arguments: typeof args === "string" ? args : JSON.stringify(args) } };
}
function respuestaJSON(r) {
  const msg = { role: "assistant", content: r.content || "" };
  if (r.tool_calls) msg.tool_calls = r.tool_calls;
  const fin = r.finish_reason || (r.tool_calls ? "tool_calls" : "stop");
  return new Response(JSON.stringify({ choices: [{ finish_reason: fin, message: msg }], usage: r.usage }), { status: 200, headers: { "content-type": "application/json" } });
}
function rolDe(body) {
  const s = String(body.messages[0].content);
  if (/# Rol: REVISOR/.test(s)) return "revisor";
  if (/# Rol: EJECUTOR/.test(s)) return "ejecutor";
  if (/# Rol: VERIFICADOR/.test(s)) return "verificador";
  return "chat";
}
// Modelo simulado que responde según el rol (lo detecta en el prompt de sistema).
function modeloRoles(guion) {
  const enviados = { revisor: [], ejecutor: [], verificador: [], chat: [] };
  const f = async (_url, init) => {
    const body = JSON.parse(init.body);
    const rol = rolDe(body);
    enviados[rol].push(body);
    const r = (guion[rol] || []).shift();
    if (!r) throw new Error("El modelo simulado no tiene más respuestas para " + rol);
    return respuestaJSON(typeof r === "function" ? r(body, init) : r);
  };
  f.enviados = enviados;
  return f;
}
function serialFinTrimestre(anio, q) { return (Date.UTC(anio, 3 * q + 3, 0) - Date.UTC(1899, 11, 30)) / 86400000; }
const nombres = (tools) => tools.map((t) => t.function.name);

// Modelo de prueba: supuestos, tabla de escenarios con valores fijos, motor trimestral J:Y con totales
// anuales D:G de rangos fijos, una constante entre fórmulas, una fórmula fuera de patrón y controles.
function libroModelo() {
  const M = {
    B1: "Modelo de prueba", B3: "Checks:", D3: { f: "=D30", v: "REVISAR" },
    B5: "1. Supuestos", B6: "Precio", D6: 10, B7: "Crecimiento", D7: 0.05, B8: "Ajuste mes 1", D8: { f: "=D6*0.85", v: 8.5 },
    B10: "Resultados por escenario", B11: "Base", D11: 100, E11: 200, F11: 300,
    B12: "Optimista", D12: 120, E12: 240, F12: 360, B13: "Conservador", D13: 80, E13: 160, F13: 240,
    B15: "2. Motor", D15: "2027", E15: "2028", F15: "2029", G15: "2030",
    B16: "Ventas", B17: "Costos", B18: "Utilidad",
    B30: "Resultado global", D30: { f: '=IF(COUNTIF(D31:D32,"OK")=ROWS(D31:D32),"OK","REVISAR")', v: "REVISAR" },
    B31: "Balance cuadra", D31: { f: '=IF(ABS(D18)<0.01,"OK","REVISAR")', v: "OK" },
    B32: "Calibración del mes 1", D32: { f: '=IF($D$8>=$D$6,"OK","REVISAR")', v: "REVISAR" },
  };
  const col = (n) => AN.numeroACol(n);
  for (let k = 0; k < 16; k++) {
    const c = col(10 + k), prev = col(9 + k);
    M[c + "15"] = serialFinTrimestre(2027 + Math.floor(k / 4), k % 4);
    M[c + "16"] = k === 0 ? "=$D$6" : "=" + prev + "16*(1+$D$7)";
    M[c + "17"] = "=" + c + "16/2";
    M[c + "18"] = "=" + c + "16-" + c + "17";
  }
  M.P16 = 500;            // valor escrito entre fórmulas
  M.T17 = "=S16/3";       // fórmula fuera del patrón de su fila
  ["16", "17", "18"].forEach((f) => {
    ["D", "E", "F", "G"].forEach((c, a) => { M[c + f] = "=SUM(" + col(10 + 4 * a) + f + ":" + col(13 + 4 * a) + f + ")"; });
  });
  return crearExcelFalso({
    hojas: { Modelo: M, Notas: { A1: "Notas del modelo" } },
    nombres: [{ name: "Viejo", formula: "=#REF!", type: "Error" }, { name: "Tasa", formula: "=Modelo!$D$7", type: "Range" }],
    congelado: { Modelo: { filas: 20, cols: 3 } },
    seleccion: { hoja: "Modelo", dir: "D6" },
  });
}

// ---------- A1 → R1C1 ----------
test("A1 → R1C1: relativas, absolutas, otras hojas, textos y funciones con dígitos", () => {
  assert.equal(AN.formulaAR1C1("=J148*J151", 150, 10), "=R[-2]C*R[1]C");
  assert.equal(AN.formulaAR1C1("=SUM(J152:U152)", 152, 4), "=SUM(RC[6]:RC[17])");
  assert.equal(AN.formulaAR1C1("=$D$3+Hoja2!B5", 5, 5), "=R3C4+Hoja2!RC[-3]");
  assert.equal(AN.formulaAR1C1("=LOG10(A1)", 4, 4), "=LOG10(R[-3]C[-3])");
  assert.equal(AN.formulaAR1C1('=IF(A1="B2",1,0)', 1, 2), '=IF(RC[-1]="B2",1,0)');
  assert.equal(AN.formulaAR1C1("texto", 1, 1), "texto");
  // Dos celdas con la misma fórmula copiada tienen la misma R1C1.
  assert.equal(AN.formulaAR1C1("=K16*(1+$D$7)", 16, 12), AN.formulaAR1C1("=L16*(1+$D$7)", 16, 13));
});

// ---------- Mapa, patrones y señales ----------
test("mapa_hoja: secciones (aunque la fila repita las fechas), eje trimestral y controles con su causa", async () => {
  const x = libroModelo();
  const ej = A.crearEjecutor(x.Excel);
  const m = await ej("mapa_hoja", { hoja: "Modelo" });
  assert.ok(m.secciones.some((s) => s.fila === 15 && /2\. Motor/.test(s.titulo)), JSON.stringify(m.secciones));
  assert.deepEqual(m.ejes_tiempo[0], { fila: 15, columnas: "J:Y", n: 16, paso: "trimestral", desde: "2027-03", hasta: "2030-12" });
  assert.equal(m.controles.ok, 1);
  assert.match(m.controles.revisar[0], /^D32 .*causa: =IF\(\$D\$8>=\$D\$6/);
  assert.ok(m.controles.revisar.some((t) => /^D30 .*resume otros controles/.test(t)));
  assert.ok(JSON.stringify(m).length < 4000);
});

test("patrones_formulas: una fórmula por tramo, totales con rangos fijos agrupados y alertas", async () => {
  const x = libroModelo();
  const ej = A.crearEjecutor(x.Excel);
  const p = await ej("patrones_formulas", { hoja: "Modelo", rango: "B16:Y18" });
  const f16 = p.filas.find((f) => f.fila === 16);
  assert.deepEqual(f16.tramos[0], { columnas: "D:G", n: 4, rangos_fijos: true, formula: "D16: =SUM(J16:M16) … G16: =SUM(V16:Y16)" });
  assert.ok(f16.alertas.some((a) => /constante_entre_formulas · valor escrito 500/.test(a)), JSON.stringify(f16));
  const f17 = p.filas.find((f) => f.fila === 17);
  assert.ok(f17.alertas.some((a) => /rompe_patron · T17/.test(a)));
  const f18 = p.filas.find((f) => f.fila === 18);
  assert.deepEqual(f18.tramos[1], { columnas: "J:Y", n: 16, formula: "J18: =J16-J17" });
  const grande = await ej("patrones_formulas", { hoja: "Modelo", rango: "A1:Z1000" });
  assert.match(grande.error, /máximo 20000/);
});

test("diagnostico_libro: causa antes que agregados, todas las señales con su celda y sin leer la hoja Backlog", async () => {
  const x = libroModelo();
  const ej = A.crearEjecutor(x.Excel);
  await ej("backlog_agregar", { items: [{ tipo: "Corregir", hallazgo: "x", accion: "y", criterio: "z" }] });
  const d = await ej("diagnostico_libro", {});
  assert.ok(!d.hojas_revisadas.some((h) => /Backlog/.test(h)));
  assert.equal(d.senales[0].tipo, "control_revisar");
  assert.equal(d.senales[0].celda, "D32");
  assert.equal(d.senales[0].rol, "causa");
  const de = (tipo) => d.senales.filter((s) => s.tipo === tipo);
  assert.equal(de("control_revisar").length, 3);
  assert.deepEqual(de("nombre_roto").map((s) => s.nombre), ["Viejo"]);
  assert.deepEqual(de("tabla_valores_fijos").map((s) => s.rango), ["D11:F13"]);
  assert.deepEqual(de("rangos_fijos").map((s) => s.celdas[0]), ["D16:G18"]);
  assert.deepEqual(de("constante_entre_formulas").map((s) => s.celdas[0]), ["P16"]);
  assert.deepEqual(de("rompe_patron").map((s) => s.celdas[0]), ["T17"]);
  assert.deepEqual(de("numero_fijo").map((s) => s.celda), ["D8"]); // la tolerancia 0.01 de D31 no cuenta
  assert.equal(de("paneles_inmovilizados")[0].rango, "A1:C20");
  assert.equal(d.conteo.control_revisar, 3);
});

test("señales: rangos fijos de toda la hoja en un solo hallazgo; sumas resumen no cuentan como rangos fijos", () => {
  const valores = [], formulas = [];
  for (let i = 0; i < 40; i++) {
    const r = i + 1;
    const fila = ["Línea " + r, "", "", "", "", "", "", ""], ff = fila.slice();
    if (i % 10 < 5) for (let a = 0; a < 4; a++) { ff[2 + a] = "=SUM(" + AN.numeroACol(10 + 3 * a) + r + ":" + AN.numeroACol(12 + 3 * a) + r + ")"; fila[2 + a] = 0; }
    valores.push(fila); formulas.push(ff);
  }
  const d = AN.preparar({ hoja: "H", direccion: "A1:H40", valores, formulas, r1c1: AN.matrizR1C1(formulas, 1, 1) });
  const rf = AN.senales(d).filter((s) => s.tipo === "rangos_fijos");
  assert.equal(rf.length, 1);
  assert.equal(rf[0].patron_en_toda_la_hoja, true);
  assert.equal(rf[0].filas_afectadas, 20);
  assert.deepEqual(rf[0].bloques, ["C1:F5", "C11:F15", "C21:F25", "C31:F35"]);
  // Una tabla resumen que enlaza celdas sueltas de otra hoja no es «rangos fijos».
  const v2 = [["Método", 1, 2, 3, 4]], f2 = [["Método", "=Modelo!D25", "=Modelo!D442", "=Modelo!D451", "=Modelo!D25"]];
  const d2 = AN.preparar({ hoja: "R", direccion: "A1:E1", valores: v2, formulas: f2, r1c1: AN.matrizR1C1(f2, 1, 1) });
  assert.equal(AN.senales(d2).filter((s) => s.tipo === "rangos_fijos").length, 0);
});

test("números fijos: tolerancias y centinelas no cuentan; factores y horizontes sí", () => {
  assert.deepEqual(AN.numerosFijos('=IF(ABS(A1)<0.01,"OK","REVISAR")'), []);
  assert.deepEqual(AN.numerosFijos("=IF(A1>0,B1,999)"), []);
  assert.deepEqual(AN.numerosFijos("=E61*0.85"), ["0.85"]);
  assert.deepEqual(AN.numerosFijos("=(J145-1)/59"), ["59"]);
  assert.deepEqual(AN.numerosFijos("=B5*(1+20%)"), ["20%"]);
});

test("pedidos: revisar el modelo e implementar ítems por ID", () => {
  assert.equal(AN.pideRevision("Revisa este modelo y arma el backlog"), true);
  assert.equal(AN.pideRevision("arma un backlog de mejoras"), true);
  assert.equal(AN.pideRevision("revisa la fórmula de B5"), false);
  assert.equal(AN.pideRevision("audita este libro sin modificar nada"), false);
  assert.deepEqual(AN.idsPedidos("implementa C-1 y m-03, luego C-01"), ["C-01", "M-03"]);
  assert.equal(AN.idsPedidos("¿qué es C-01?"), null);
});

// ---------- Backlog en la hoja «Backlog» ----------
test("backlog: crea la hoja, asigna IDs, calcula prioridad, guarda textos como texto y Deshacer lo revierte", async () => {
  const x = libroModelo();
  const ej = A.crearEjecutor(x.Excel);
  ej.nuevoTurno();
  const r = await ej("backlog_agregar", { items: [
    { tipo: "Corregir", categoria: "Integridad", hallazgo: "=SUM(J16:M16) usa rangos fijos por año", accion: "Fórmula copiable", ubicacion: "Modelo!D16:G18", severidad: "Alta", impacto: 3, esfuerzo: 1, criterio: "D16:G18 con una fórmula relativa" },
    { tipo: "mejorar", hallazgo: "Escenarios iguales", accion: "Diferenciar", criterio: "-0.2 de diferencia mínima" },
    { tipo: "Rescatar", hallazgo: "Bloque de controles con bandera global", ubicacion: "Modelo!D30:D32" },
    { tipo: "Corregir", hallazgo: "sin criterio", accion: "x" },
  ] });
  assert.deepEqual(r.agregados, ["C-01", "M-01", "R-01"]);
  assert.equal(r.descartados.length, 1);
  assert.equal(x.celda("Backlog", "A1"), "ID");
  assert.equal(x.celda("Backlog", "D2"), "'=SUM(J16:M16) usa rangos fijos por año"); // texto, nunca fórmula
  assert.equal(x.celda("Backlog", "J2"), '=IF(AND(ISNUMBER(H2),ISNUMBER(I2)),H2*(4-I2),"")');
  const txt = (k) => String(x.celda("Backlog", k)).replace(/^'/, "");
  assert.equal(txt("L2"), "Pendiente");
  assert.equal(txt("L4"), "Vigente");
  assert.equal(x.celda("Backlog", "J4"), "");
  assert.equal(x.formato("Backlog", "D2"), "@");
  assert.equal(x.formato("Backlog", "J2"), "General");
  assert.deepEqual(x.congelado("Backlog"), { filas: 1, cols: 0 });
  const leido = await ej("backlog_leer", {});
  assert.equal(leido.total, 3);
  assert.equal(leido.items[0].hallazgo, "=SUM(J16:M16) usa rangos fijos por año"); // texto, no fórmula
  assert.equal(leido.items[1].criterio, "-0.2 de diferencia mínima");
  // Segundo lote: sigue la numeración.
  const r2 = await ej("backlog_agregar", { items: [{ tipo: "Corregir", hallazgo: "Otro", accion: "a", criterio: "b", impacto: 1, esfuerzo: 3 }] });
  assert.deepEqual(r2.agregados, ["C-02"]);
  assert.match((await A.contextoTurno(x.Excel)).backlog, /^4 ítems · Pendiente 3 · Vigente 1 · siguientes: C-01 \[Pendiente, P9\]/);
  // Deshacer el pedido elimina la hoja creada.
  assert.equal((await ej.deshacerUltimoTurno()).revertidos >= 1, true);
  assert.ok(!x.hojas().includes("Backlog"));
});

test("backlog_actualizar: cambia solo estado, evidencia y fecha; Deshacer vuelve al estado anterior", async () => {
  const x = libroModelo();
  const ej = A.crearEjecutor(x.Excel);
  await ej("backlog_agregar", { items: [{ tipo: "Corregir", hallazgo: "h", accion: "a", criterio: "c" }] });
  ej.nuevoTurno();
  const r = await ej("backlog_actualizar", { id: "c-01", estado: "listo", evidencia: "- D32 = OK y D30 = OK" });
  assert.deepEqual(r, { ok: true, id: "C-01", estado: "Hecho" });
  const fila = (await ej("backlog_leer", {})).items[0];
  assert.equal(fila.estado, "Hecho");
  assert.equal(fila.evidencia, "- D32 = OK y D30 = OK");
  assert.match(String(fila.actualizado), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.equal(x.celda("Backlog", "D2"), "'h"); // el hallazgo no se tocó (guardado como texto)
  assert.match((await ej("backlog_actualizar", { id: "C-09", estado: "Hecho" })).error, /No existe/);
  assert.match((await ej("backlog_actualizar", { id: "C-01", estado: "Quizás" })).error, /Estado no válido/);
  await ej.deshacerUltimoTurno();
  assert.equal((await ej("backlog_leer", {})).items[0].estado, "Pendiente");
});

// ---------- Roles ----------
test("una consulta sobre implementar un ítem conserva la ruta de chat", () => {
  assert.equal(A.AN.idsPedidos("¿Cómo implementarías C-01?"), null);
  assert.equal(A.AN.idsPedidos("No implementes C-01 todavía"), null);
  assert.equal(A.AN.idsPedidos("Implementa C-01 excepto C-02"), null);
  assert.deepEqual(A.AN.idsPedidos("Por favor, implementa C-01"), ["C-01"]);
});

test("el revisor y el verificador pueden inspeccionar un rango como imagen", () => {
  for (const rol of ["revisor", "verificador"]) assert.ok(nombres(A.herramientasPara(rol)).includes("ver_imagen"));
});
test("roles: cada uno ve solo sus herramientas y su prompt", () => {
  const rev = nombres(A.herramientasPara("revisor"));
  assert.ok(rev.includes("backlog_agregar") && rev.includes("diagnostico_libro"));
  assert.ok(!rev.includes("escribir_rango") && !rev.includes("ejecutar_officejs") && !rev.includes("veredicto"));
  const eje = nombres(A.herramientasPara("ejecutor"));
  assert.ok(eje.includes("escribir_rango") && eje.includes("patrones_formulas"));
  assert.ok(!eje.includes("backlog_actualizar") && !eje.includes("backlog_agregar") && !eje.includes("veredicto"));
  const ver = nombres(A.herramientasPara("verificador"));
  assert.ok(ver.includes("veredicto") && !ver.includes("escribir_rango") && !ver.includes("backlog_actualizar"));
  assert.ok(!nombres(A.herramientasPara()).includes("veredicto"));

  const ctx = { textosSkills: { "implementar-backlog": "---\nname: implementar-backlog\n---\n# Receta X", "estandares-modelado": "# Estándar Y" }, skills: [{ nombre: "modelo-dcf", descripcion: "DCF" }, { nombre: "implementar-backlog", descripcion: "i" }], memoria: "- Moneda: S/" };
  const pe = A.sistemaRol("ejecutor", ctx);
  assert.match(pe, /# Rol: EJECUTOR/);
  assert.match(pe, /# Protocolo de trabajo/);
  assert.match(pe, /# Skill implementar-backlog\n# Receta X/);
  assert.ok(!/name: implementar-backlog/.test(pe));
  assert.match(pe, /- modelo-dcf: DCF/);
  assert.match(pe, /Moneda: S\//);
  const pv = A.sistemaRol("verificador", ctx);
  assert.match(pv, /# Rol: VERIFICADOR/);
  assert.ok(!/# Protocolo de trabajo/.test(pv) && !/# Revisión y backlog/.test(pv));
  assert.match(A.sistemaRol("revisor", {}), /# Rol: REVISOR/);
});

test("agente con rol: rechaza herramientas fuera del rol y agrega instrucciones extra al sistema", async () => {
  const x = libroModelo();
  const f = modeloRoles({ chat: [
    { tool_calls: [llamada("1", "escribir_rango", { hoja: "Modelo", rango: "Z1", valores: [["x"]] })] },
    { content: "Entendido." },
  ] });
  const h = [{ role: "system", content: "base" }, { role: "user", content: "hola" }];
  const r = await A.ejecutarAgente(h, A.crearEjecutor(x.Excel), { fetch: f, rol: "revisor", sistemaExtra: "EXTRA" });
  assert.equal(r.texto, "Entendido.");
  assert.equal(x.celda("Modelo", "Z1"), undefined);
  assert.match(h.find((m) => m.role === "tool").content, /no está disponible para el rol Revisor/);
  assert.equal(f.enviados.chat[0].messages[0].content, "base\n\nEXTRA");
  assert.equal(h[0].content, "base"); // el historial no guarda el extra
  assert.ok(!nombres(f.enviados.chat[0].tools).includes("escribir_rango"));
});

test("verificador: si responde con texto se le recuerda cerrar con veredicto (cumple como texto se normaliza)", async () => {
  const x = libroModelo();
  const f = modeloRoles({ verificador: [
    { content: "Creo que cumple." },
    { tool_calls: [llamada("sin-lectura", "veredicto", { cumple: true, evidencia: "D32 = OK" })] },
    { tool_calls: [llamada("lectura", "leer_rango", { hoja: "Modelo", rango: "D32" })] },
    { tool_calls: [llamada("1", "veredicto", { cumple: "sí", evidencia: "D32 = OK" })] },
  ] });
  const h = [{ role: "system", content: A.sistemaRol("verificador") }, { role: "user", content: "ÍTEM: x" }];
  const r = await A.ejecutarAgente(h, A.crearEjecutor(x.Excel), { fetch: f, rol: "verificador" });
  assert.deepEqual(r.veredicto, { cumple: true, evidencia: "D32 = OK" });
  assert.match(f.enviados.verificador[2].messages.at(-1).content, /Lee el rango/);
  assert.match(f.enviados.verificador[1].messages.at(-1).content, /Termina llamando a la herramienta veredicto/);
});

// ---------- Orquestador ----------
const ITEM = { id: "C-01", tipo: "Corregir", hallazgo: "D32 en REVISAR: el ajuste D8 es 8.5 (< precio D6 = 10)", accion: "Subir el ajuste a 10.5", ubicacion: "Modelo!D8", criterio: "D32 = OK y D30 = OK" };
async function libroConItem() {
  const x = libroModelo();
  const ej = A.crearEjecutor(x.Excel);
  await ej("backlog_agregar", { items: [{ tipo: "Corregir", hallazgo: ITEM.hallazgo, accion: ITEM.accion, ubicacion: ITEM.ubicacion, criterio: ITEM.criterio, impacto: 3, esfuerzo: 1 }] });
  return { x, ej };
}
const escribirD8 = (id) => ({ content: "Cambio el ajuste.", tool_calls: [llamada(id, "escribir_rango", { hoja: "Modelo", rango: "D8", valores: [[10.5]], sobrescribir: true })] });

test("implementarItem: ejecutor → verificador independiente → Hecho con evidencia", async () => {
  const { x, ej } = await libroConItem();
  const f = modeloRoles({
    ejecutor: [escribirD8("e1"), { content: "- Modelo!D8: 8.5 → 10.5\n- D32 debería quedar en OK" }],
    verificador: [
      { tool_calls: [llamada("v1", "leer_rango", { hoja: "Modelo", rango: "D8" })] },
      { tool_calls: [llamada("v2", "veredicto", { cumple: true, evidencia: "D8 = 10.5 ≥ D6 = 10, por lo tanto D32 = OK" })] },
    ],
  });
  const etapas = [], estados = [];
  ej.nuevoTurno();
  const r = await A.implementarItem(ITEM, ej, { fetch: f, contexto: { textosSkills: { "implementar-backlog": "RECETA" } } }, {
    etapa: (n, i) => { etapas.push(n + i); return {}; }, alEstado: (e) => estados.push(e),
  });
  assert.equal(r.estado, "Hecho");
  assert.equal(r.intentos, 1);
  assert.equal(x.celda("Modelo", "D8"), 10.5);
  assert.deepEqual(etapas, ["ejecutor0", "verificador0"]);
  assert.deepEqual(estados, ["En curso", "Hecho"]);
  const it = (await ej("backlog_leer", {})).items[0];
  assert.equal(it.estado, "Hecho");
  assert.match(it.evidencia, /^Verificado: D8 = 10.5/);
  // Contextos separados: el verificador no ve el historial del ejecutor, solo su informe.
  const ej0 = f.enviados.ejecutor[0], ver0 = f.enviados.verificador[0];
  assert.match(ej0.messages[0].content, /# Skill implementar-backlog\nRECETA/);
  assert.match(ej0.messages[1].content, /ÍTEM DEL BACKLOG A IMPLEMENTAR:\nID: C-01/);
  assert.equal(ver0.messages.length, 2);
  assert.match(ver0.messages[1].content, /INFORME DEL EJECUTOR[\s\S]*8.5 → 10.5/);
  assert.ok(!nombres(ej0.tools).includes("backlog_actualizar"));
  assert.ok(nombres(ver0.tools).includes("veredicto") && !nombres(ver0.tools).includes("escribir_rango"));
  // Deshacer revierte el ítem completo: celda del modelo y estado del backlog.
  await ej.deshacerUltimoTurno();
  assert.equal(x.celda("Modelo", "D8"), "=D6*0.85");
  assert.equal((await ej("backlog_leer", {})).items[0].estado, "Pendiente");
});

test("implementarItem: si el verificador rechaza, el ejecutor reintenta con lo que faltó", async () => {
  const { ej } = await libroConItem();
  const f = modeloRoles({
    ejecutor: [
      { content: "Listo (no cambié nada)." },
      (body) => { assert.match(body.messages.at(-1).content, /\(Verificador independiente\)[\s\S]*Falta: D8 sigue en 8.5/); return escribirD8("e2"); },
      { content: "- D8: 8.5 → 10.5" },
    ],
    verificador: [
      { tool_calls: [llamada("v1", "veredicto", { cumple: false, evidencia: "D8 = 8.5", faltante: "D8 sigue en 8.5" })] },
      { tool_calls: [llamada("lectura", "leer_rango", { hoja: "Modelo", rango: "D8" })] },
      { tool_calls: [llamada("v2", "veredicto", { cumple: true, evidencia: "D8 = 10.5" })] },
    ],
  });
  const r = await A.implementarItem(ITEM, ej, { fetch: f }, {});
  assert.equal(r.estado, "Hecho");
  assert.equal(r.intentos, 2);
});

test("implementarItem: si no se cumple tras el reintento queda en Revisar con lo que falta", async () => {
  const { ej } = await libroConItem();
  const no = (id) => ({ tool_calls: [llamada(id, "veredicto", { cumple: false, evidencia: "D30 = REVISAR", faltante: "D30 sigue en REVISAR" })] });
  const f = modeloRoles({ ejecutor: [{ content: "a" }, { content: "b" }], verificador: [no("v1"), no("v2")] });
  const r = await A.implementarItem(ITEM, ej, { fetch: f }, {});
  assert.equal(r.estado, "Revisar");
  const it = (await ej("backlog_leer", {})).items[0];
  assert.equal(it.estado, "Revisar");
  assert.match(it.evidencia, /^Falta: D30 sigue en REVISAR · Leído: D30 = REVISAR/);
});

test("implementarItem: al detenerlo el ítem vuelve a Pendiente", async () => {
  const { ej } = await libroConItem();
  const ctl = new AbortController();
  const f = modeloRoles({ ejecutor: [() => { ctl.abort(); throw Object.assign(new Error("abortado"), { name: "AbortError" }); }] });
  await assert.rejects(A.implementarItem(ITEM, ej, { fetch: f, signal: ctl.signal }, {}), (e) => e.name === "AbortError");
  const it = (await ej("backlog_leer", {})).items[0];
  assert.equal(it.estado, "Pendiente");
  assert.match(it.evidencia, /Interrumpido/);
});

test("revisarModelo: entrega el diagnóstico ya hecho, solo lectura + backlog, y deja los ítems en la hoja", async () => {
  const x = libroModelo();
  const ej = A.crearEjecutor(x.Excel);
  const f = modeloRoles({ revisor: [
    (body) => {
      const u = body.messages[1].content;
      assert.match(u, /^PEDIDO: revisa este libro[\s\S]*Foco del usuario: escenarios/);
      assert.match(u, /RESUMEN DEL LIBRO:/);
      assert.match(u, /SEÑALES AUTOMÁTICAS[\s\S]*"celda":"D32"/);
      assert.match(u, /BACKLOG ACTUAL: todavía no hay backlog/);
      assert.ok(!nombres(body.tools).includes("escribir_rango"));
      return { tool_calls: [llamada("r1", "backlog_agregar", { items: [
        { tipo: "Corregir", categoria: "Integridad", hallazgo: "D32 = REVISAR porque D8 = 8.5 < D6 = 10", accion: "Subir D8", ubicacion: "Modelo!D8", severidad: "Alta", impacto: 3, esfuerzo: 1, criterio: "D32 y D30 = OK" },
        { tipo: "Rescatar", hallazgo: "Bloque de controles con bandera global", ubicacion: "Modelo!D30:D32" },
      ] })] };
    },
    { content: "Controles: 1 OK, D32 en REVISAR (causa D8). Prioridad: C-01." },
  ] });
  const ctx = [];
  const r = await A.revisarModelo(ej, { fetch: f, foco: "escenarios" }, { alContexto: (n, res) => ctx.push(n + (res ? "✓" : "…")) });
  assert.match(r.texto, /Prioridad: C-01/);
  assert.deepEqual(ctx, ["resumen_libro…", "resumen_libro✓", "diagnostico_libro…", "diagnostico_libro✓", "backlog_leer…", "backlog_leer✓"]);
  const b = await A.leerBacklogLibro(x.Excel);
  assert.deepEqual(b.items.map((i) => i.id + " " + i.estado), ["C-01 Pendiente", "R-01 Vigente"]);
});

test("skills de la v0.5 presentes y receta 3E inmoviliza solo la columna de etiquetas", () => {
  for (const n of ["revision-modelo", "implementar-backlog", "estandares-modelado"]) {
    const md = fs.readFileSync(new URL(`../skills/${n}/SKILL.md`, import.meta.url), "utf8");
    assert.match(md, new RegExp(`^---\\r?\\nname: ${n}\\r?\\ndescription: .{40,}\\r?\\n---`));
    assert.ok(md.length < 14000, n + " es demasiado larga para inyectarla en el rol");
  }
  const tres = fs.readFileSync(new URL("../skills/tres-estados/SKILL.md", import.meta.url), "utf8");
  assert.ok(!/freezeAt\("A1:A18"\)/.test(tres));
  assert.match(tres, /freezeColumns\(1\)/);
  assert.ok(!fs.existsSync(new URL("../skills/auditoria-libro/SKILL.md", import.meta.url)));
});

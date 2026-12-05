/* Funciones personalizadas: =GLM.PREGUNTAR(), =GLM.CLASIFICAR(), =GLM.EXTRAER().
   Guardan en memoria las respuestas para no repetir llamadas (y no gastar cuota)
   cada vez que Excel recalcula. */
(function (root) {
  "use strict";
  var cache = new Map();

  function matrizATexto(m) {
    if (m === undefined || m === null) return "";
    if (!Array.isArray(m)) return String(m);
    return m.map(function (fila) { return (Array.isArray(fila) ? fila : [fila]).join("\t"); }).join("\n").trim();
  }

  async function preguntarCorto(sistema, usuario) {
    var clave = sistema + "\u0000" + usuario;
    if (cache.has(clave)) return cache.get(clave);
    var p = root.GLMAgent.llamarModelo(
      [{ role: "system", content: sistema }, { role: "user", content: usuario }],
      // Esfuerzo bajo y margen amplio: GLM siempre razona y el razonamiento cuenta en max_tokens.
      { esfuerzo: "low", max_tokens: 4096, stream: false, temperature: 0.2 }
    ).then(function (m) {
      var t = String(m.content || "").trim();
      if (!t && m.finish_reason === "length") throw new Error("El modelo no alcanzó a responder; acorta la pregunta.");
      return t;
    });
    cache.set(clave, p);
    try { return await p; } catch (e) { cache.delete(clave); throw e; }
  }

  function errorCelda(e) {
    var CF = root.CustomFunctions;
    if (CF && CF.Error) return new CF.Error(CF.ErrorCode.notAvailable, String((e && e.message) || e).slice(0, 200));
    return e;
  }

  var BASE = "Responde solo con el resultado, sin explicaciones ni formato Markdown. Responde en el idioma de la pregunta.";

  async function PREGUNTAR(pregunta, contexto) {
    try {
      var ctx = matrizATexto(contexto);
      return await preguntarCorto(BASE + " Sé breve: cabe en una celda de Excel.", ctx ? pregunta + "\n\nDatos (separados por tabulaciones):\n" + ctx : pregunta);
    } catch (e) { throw errorCelda(e); }
  }

  async function CLASIFICAR(texto, categorias) {
    try {
      var lista = Array.isArray(categorias)
        ? [].concat.apply([], categorias).map(String).filter(Boolean)
        : String(categorias).split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      var r = await preguntarCorto(BASE + " Devuelve exactamente una de estas categorías: " + lista.join(" | "), texto);
      var hit = lista.find(function (c) { return c.toLowerCase() === r.toLowerCase(); });
      return hit || r;
    } catch (e) { throw errorCelda(e); }
  }

  async function EXTRAER(texto, que) {
    try { return await preguntarCorto(BASE + " Si el dato no aparece, responde: N/D", "Extrae " + que + " del siguiente texto:\n" + texto); }
    catch (e) { throw errorCelda(e); }
  }

  var api = { PREGUNTAR: PREGUNTAR, CLASIFICAR: CLASIFICAR, EXTRAER: EXTRAER, _cache: cache };
  if (root.CustomFunctions && root.CustomFunctions.associate) {
    root.CustomFunctions.associate("PREGUNTAR", PREGUNTAR);
    root.CustomFunctions.associate("CLASIFICAR", CLASIFICAR);
    root.CustomFunctions.associate("EXTRAER", EXTRAER);
  }
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

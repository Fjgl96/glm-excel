/* Panel de chat: conversa con el modelo y le deja usar herramientas sobre el libro. */
(function () {
  "use strict";
  var A = window.GLMAgent;
  var historial;
  var ocupado = false;
  var $ = function (id) { return document.getElementById(id); };

  var skills = [], guias = [];
  var skillsListo = Promise.resolve();
  function promptSistema() { return A.construirSystemPrompt(skills, guias); }
  function reiniciar() { historial = [{ role: "system", content: promptSistema() }]; panelPlan = null; }
  async function cargarSkills() {
    try { var r = await fetch("/api/skills"); skills = await r.json(); } catch (e) { skills = []; }
    try { var g = await fetch("/api/guias"); guias = await g.json(); } catch (e) { guias = []; }
    historial[0].content = promptSistema();
  }
  var panelPlan = null;
  function mostrarPlan(pasos) {
    if (!panelPlan) panelPlan = agregar("plan", "");
    panelPlan.innerHTML = "";
    var t = document.createElement("strong"); t.textContent = "Plan"; panelPlan.appendChild(t);
    (pasos || []).forEach(function (p) {
      var d = document.createElement("div");
      d.textContent = (p.estado === "hecho" ? "✓ " : p.estado === "en_curso" ? "✱ " : "○ ") + p.texto;
      if (p.estado === "hecho") d.className = "hecho";
      panelPlan.appendChild(d);
    });
  }

  function agregar(clase, texto) {
    var d = document.createElement("div");
    d.className = "msg " + clase; d.textContent = texto;
    $("chat").appendChild(d); $("chat").scrollTop = $("chat").scrollHeight;
    return d;
  }

  var ETIQUETAS = {
    leer_csv: "Leyendo (CSV)", leer_dimensiones: "Leyendo anchos y altos de", leer_guia: "Consultando la guía", copiar_rango: "Copiando a", leer_skill: "Cargando la skill", resumen_libro: "Mapeando el libro", listar_hojas: "Revisando las hojas", leer_tabla: "Leyendo la tabla", buscar: "Buscando", ejecutar_officejs: "Ejecutando código", seleccion_actual: "Leyendo tu selección", leer_rango: "Leyendo",
    escribir_rango: "Escribiendo en", crear_hoja: "Creando la hoja", dar_formato: "Dando formato a", crear_tabla: "Creando tabla en",
  };
  function describir(nombre, a) {
    if (nombre === "ejecutar_officejs") return "Ejecutando código: " + (a.descripcion || "");
    if (nombre === "copiar_rango") return "Copiando " + a.origen + " → " + (a.hoja_destino || a.hoja_origen) + " · " + a.destino + (a.tipo ? " (" + a.tipo + ")" : "");
    if (nombre === "leer_skill") return "Cargando la skill " + a.nombre;
    if (nombre === "leer_guia") return "Consultando la guía " + a.nombre;
    if (nombre === "buscar") return "Buscando “" + a.texto + "”";
    var donde = [a.hoja, a.rango, a.nombre].filter(Boolean).join(" · ");
    return (ETIQUETAS[nombre] || nombre) + (donde ? " " + donde : "");
  }

  // Confirmación dentro del panel (Office no admite window.confirm).
  function confirmar(nombre, args) {
    if (!$("confirmar").checked) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var d = agregar("confirmar", "¿Aplicar este cambio? " + describir(nombre, args));
      if (args.codigo) {
        var pc = document.createElement("pre");
        pc.textContent = String(args.codigo);
        d.appendChild(pc);
      }
      if (args.valores) {
        var pre = document.createElement("pre");
        pre.textContent = args.valores.slice(0, 20).map(function (f) { return [].concat(f).join("\t"); }).join("\n") + (args.valores.length > 20 ? "\n…" : "");
        d.appendChild(pre);
      }
      var si = document.createElement("button"); si.textContent = "Aplicar";
      var no = document.createElement("button"); no.textContent = "Rechazar"; no.className = "sec"; no.style.marginLeft = "6px";
      function fin(v) { si.disabled = no.disabled = true; d.appendChild(document.createTextNode(v ? "  ✓ aplicado" : "  ✗ rechazado")); resolve(v); }
      si.onclick = function () { fin(true); }; no.onclick = function () { fin(false); };
      d.appendChild(document.createElement("br")); d.appendChild(si); d.appendChild(no);
      $("chat").scrollTop = $("chat").scrollHeight;
    });
  }

  async function enviar(ev) {
    if (ev) ev.preventDefault();
    var texto = $("entrada").value.trim();
    if (!texto || ocupado) return;
    ocupado = true; $("enviar").disabled = true; $("entrada").value = "";
    agregar("usuario", texto);
    await skillsListo;
    if (historial.length === 1) historial[0].content = promptSistema();
    var contenido = texto;
    if (!historial.some(function (m) { return m.role === "user"; })) {
      // Primer mensaje: adjunta el mapa del libro para que el modelo se oriente.
      try {
        var mapa = await A.resumenLibro(window.Excel);
        var j = JSON.stringify(mapa);
        if (j.length > 12000) j = j.slice(0, 12000) + "…(recortado; usa leer_rango para más)";
        contenido = "RESUMEN DEL LIBRO:\n" + j + "\n\nPEDIDO DEL USUARIO:\n" + texto;
        agregar("paso", "→ Mapeando el libro");
      } catch (e) { /* si falla, sigue sin resumen */ }
    }
    try {
      var ctxTurno = await A.contextoTurno(window.Excel);
      contenido = "CONTEXTO ACTUAL: " + JSON.stringify(ctxTurno) + "\n\n" + contenido;
    } catch (e) { /* sin contexto */ }
    historial.push({ role: "user", content: contenido });
    var pensando = agregar("paso", "Pensando…");
    var t0 = Date.now();
    var reloj = setInterval(function () { pensando.textContent = "Pensando… " + Math.round((Date.now() - t0) / 1000) + " s"; }, 1000);
    try {
      var respuesta = await A.ejecutarAgente(historial, A.crearEjecutor(window.Excel), {}, {
        confirmar: confirmar,
        alPaso: function (n, a) { if (n === "plan_pasos") mostrarPlan(a.pasos); else agregar("paso", "→ " + describir(n, a)); },
      });
      pensando.remove();
      agregar("bot", respuesta || "(sin respuesta)");
    } catch (e) {
      pensando.remove();
      agregar("error", "Error: " + ((e && e.message) || e));
      // Quita el turno fallido para que la conversación siga siendo válida.
      while (historial.length > 1 && historial[historial.length - 1].role !== "user") historial.pop();
      historial.pop();
    } finally {
      clearInterval(reloj);
      ocupado = false; $("enviar").disabled = false; $("entrada").focus();
    }
  }

  async function verEstado() {
    try {
      var r = await fetch("/api/config"); var c = await r.json();
      $("estado").textContent = c.hasKey ? c.model + " · " + c.provider : "falta la API key en .env";
      $("estado").className = "estado " + (c.hasKey ? "ok" : "mal");
    } catch (e) { $("estado").textContent = "servidor local apagado"; $("estado").className = "estado mal"; }
  }

  Office.onReady(function () {
    reiniciar();
    skillsListo = cargarSkills();
    $("form").addEventListener("submit", enviar);
    $("entrada").addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) enviar(e); });
    $("nuevo").addEventListener("click", function () { reiniciar(); $("chat").innerHTML = ""; agregar("sistema", "Conversación nueva."); });
    verEstado();
  });
})();

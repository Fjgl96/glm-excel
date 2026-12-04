/* Panel de chat del Asistente GLM.
   Muestra en vivo el razonamiento, el texto y cada acción sobre el libro; permite Detener,
   Deshacer, responder preguntas con opciones y confirmar los cambios riesgosos. */
(function () {
  "use strict";
  var A = window.GLMAgent;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Estado ----------
  var historial = [];
  var ejecutor = null;            // uno por conversación: guarda las instantáneas para Deshacer
  var skills = [];
  var memoria = "";
  var recursosListos = Promise.resolve();
  var ocupado = false;
  var controlador = null;         // AbortController del pedido en curso
  var notaParaModelo = "";        // aviso que viaja con el siguiente mensaje (p. ej. tras Deshacer)
  var pendientes = [];            // tarjetas que esperan respuesta; se cierran al Detener
  var pegadoAbajo = true;         // el chat sigue el final salvo que el usuario suba a leer

  // ---------- Preferencias del panel (solo en este equipo) ----------
  var CLAVE_PREFS = "asistente-glm-preferencias";
  function leerPrefs() { try { return JSON.parse(localStorage.getItem(CLAVE_PREFS) || "{}") || {}; } catch (e) { return {}; } }
  function guardarPrefs() {
    try { localStorage.setItem(CLAVE_PREFS, JSON.stringify({ velocidad: $("velocidad").value, confirmacion: $("confirmacion").value })); }
    catch (e) { /* sin almacenamiento: no pasa nada */ }
  }
  function elegirOpcion(select, valor) {
    if (Array.prototype.some.call(select.options, function (o) { return o.value === valor; })) select.value = valor;
  }

  // ---------- Utilidades de interfaz ----------
  function el(tag, clase, texto) {
    var d = document.createElement(tag);
    if (clase) d.className = clase;
    if (texto != null) d.textContent = texto;
    return d;
  }
  function boton(texto, clase, alPulsar) {
    var b = el("button", clase || "", texto);
    b.type = "button";
    b.addEventListener("click", alPulsar);
    return b;
  }
  function alFinal() { var c = $("chat"); if (pegadoAbajo) c.scrollTop = c.scrollHeight; }
  function agregar(nodo, padre) { (padre || $("chat")).appendChild(nodo); alFinal(); return nodo; }
  function mensaje(clase, texto, padre) { return agregar(el("div", "msg " + clase, texto), padre); }
  function miles(n) { n = Number(n) || 0; return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  function segundos(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    return s < 1 ? "<1 s" : s < 60 ? s + " s" : Math.floor(s / 60) + " min " + (s % 60) + " s";
  }
  function recortar(t, n) { t = String(t == null ? "" : t); return t.length > n ? t.slice(0, n) + "…" : t; }
  function errorAbortado() { var e = new Error("Detenido por el usuario"); e.name = "AbortError"; return e; }
  function ajustarAltura() { var t = $("entrada"); t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 2, 160) + "px"; }

  // ---------- Estado del servidor ----------
  var temporizadorEstado = null;
  function ponerEstado(texto, clase) { var e = $("estado"); e.textContent = texto; e.className = "estado " + (clase || ""); }
  async function verEstado() {
    clearTimeout(temporizadorEstado);
    try {
      var r = await fetch("/api/config", { cache: "no-store" });
      var c = await r.json();
      if (c.hasKey) ponerEstado(c.model + " · " + c.provider, "ok");
      else ponerEstado("falta la API key en .env", "mal");
    } catch (e) {
      ponerEstado("servidor local apagado: ábrelo con el acceso directo", "mal");
      temporizadorEstado = setTimeout(verEstado, 8000);
    }
  }

  // ---------- Conversación ----------
  function promptSistema() { return A.construirSystemPrompt(skills, memoria); }

  async function cargarRecursos() {
    var r = await Promise.all([
      fetch("/api/skills").then(function (x) { return x.ok ? x.json() : []; }).catch(function () { return []; }),
      fetch("/api/memoria").then(function (x) { return x.ok ? x.json() : {}; }).catch(function () { return {}; }),
    ]);
    skills = Array.isArray(r[0]) ? r[0] : [];
    memoria = (r[1] && r[1].texto) || "";
    if (historial[0] && historial[0].role === "system") historial[0].content = promptSistema();
  }

  function nuevaConversacion() {
    historial = [{ role: "system", content: promptSistema() }];
    ejecutor = A.crearEjecutor(window.Excel, {
      alGuardarMemoria: function (t) { memoria = t; historial[0].content = promptSistema(); },
    });
    notaParaModelo = "";
    $("chat").innerHTML = "";
    $("plan").hidden = true;
    $("planLista").innerHTML = "";
    mostrarBienvenida();
    actualizarBotones();
  }

  function mostrarBienvenida() {
    $("chat").appendChild($("tplBienvenida").content.cloneNode(true));
    Array.prototype.forEach.call($("chat").querySelectorAll(".chip"), function (b) {
      b.addEventListener("click", function () { enviar(b.getAttribute("data-texto")); });
    });
  }
  function quitarBienvenida() { var b = $("chat").querySelector(".bienvenida"); if (b) b.remove(); }

  // Si el último mensaje del historial es del usuario (p. ej. tras un error), se fusiona.
  function agregarAlHistorial(contenido) {
    var ult = historial[historial.length - 1];
    if (ult && ult.role === "user") { ult.content = String(ult.content || "") + "\n\n" + contenido; delete ult._interno; }
    else historial.push({ role: "user", content: contenido });
  }

  // ---------- Plan ----------
  function mostrarPlan(pasos) {
    pasos = Array.isArray(pasos) ? pasos : [];
    var lista = $("planLista");
    lista.innerHTML = "";
    var hechos = 0;
    pasos.forEach(function (p) {
      var estado = (p && p.estado) || "pendiente";
      if (estado === "hecho") hechos++;
      var li = el("li", "p-" + estado);
      li.appendChild(el("span", "icono", estado === "hecho" ? "✓" : estado === "en_curso" ? "●" : "○"));
      li.appendChild(el("span", null, (p && p.texto) || ""));
      lista.appendChild(li);
    });
    $("planAvance").textContent = pasos.length ? "· " + hechos + "/" + pasos.length : "";
    $("plan").hidden = !pasos.length;
    // Con todo hecho se pliega para dejar espacio al chat (se puede abrir de nuevo).
    $("plan").querySelector("details").open = hechos < pasos.length;
  }

  // ---------- Descripción de acciones ----------
  var VERBOS = {
    resumen_libro: "Mapeando el libro", listar_hojas: "Revisando las hojas", seleccion_actual: "Leyendo tu selección",
    leer_rango: "Leyendo", leer_csv: "Leyendo (CSV)", leer_tabla: "Leyendo la tabla", buscar: "Buscando",
    escribir_rango: "Escribiendo en", copiar_rango: "Copiando", crear_hoja: "Creando la hoja", dar_formato: "Dando formato a",
    crear_tabla: "Creando una tabla en", ejecutar_officejs: "Ejecutando código", plan_pasos: "Actualizando el plan",
    preguntar_usuario: "Preguntándote", leer_skill: "Cargando la skill", guardar_preferencia: "Guardando tu preferencia",
  };
  var PREPARANDO = {
    escribir_rango: "la escritura", copiar_rango: "la copia", ejecutar_officejs: "el código", plan_pasos: "el plan",
    dar_formato: "el formato", preguntar_usuario: "una pregunta", crear_tabla: "la tabla", leer_rango: "la lectura",
  };
  function donde(hoja, rango) { return hoja && rango ? hoja + "!" + rango : (hoja || rango || ""); }

  function describir(nombre, a) {
    a = a || {};
    switch (nombre) {
      case "ejecutar_officejs": return "Ejecutando código: " + (a.descripcion || "Office.js");
      case "copiar_rango":
        return "Copiando " + donde(a.hoja_origen, a.origen) + " → " + donde(a.hoja_destino || a.hoja_origen, a.destino) +
          (a.tipo && a.tipo !== "todo" ? " (" + a.tipo + ")" : "");
      case "leer_skill": return "Cargando la skill «" + (a.nombre || "") + "»";
      case "buscar": return "Buscando «" + (a.texto || "") + "»" + (a.hoja ? " en " + a.hoja : "");
      case "guardar_preferencia": return "Guardando tu preferencia: " + recortar(a.texto, 80);
      case "escribir_rango": {
        var filas = Array.isArray(a.valores) ? a.valores.length : 0;
        return "Escribiendo en " + donde(a.hoja, a.rango) + (filas ? " (" + filas + " fila" + (filas === 1 ? "" : "s") + ")" : "") + (a.sobrescribir ? " · sobrescribe" : "");
      }
      default: {
        var d = donde(a.hoja, a.rango) || a.nombre || "";
        return (VERBOS[nombre] || nombre) + (d ? " " + d : "");
      }
    }
  }

  function describirCorto(nombre, a) {
    a = a || {};
    if (nombre === "ejecutar_officejs") return a.descripcion || "código Office.js";
    if (nombre === "escribir_rango") return "escribir en " + donde(a.hoja, a.rango);
    if (nombre === "copiar_rango") return "copiar a " + donde(a.hoja_destino || a.hoja_origen, a.destino);
    return describir(nombre, a);
  }

  function describirHecho(nombre, a, r) {
    a = a || {}; r = r || {};
    switch (nombre) {
      case "escribir_rango": return "Escrito en " + (r.escrito || donde(a.hoja, a.rango)) + (r.hoja_creada ? " (hoja nueva)" : "");
      case "copiar_rango": return "Copiado a " + (r.pegado || donde(a.hoja_destino || a.hoja_origen, a.destino));
      case "leer_rango": case "leer_csv": return "Leído " + donde(a.hoja, r.rango || a.rango || "rango usado");
      case "leer_tabla": return "Tabla «" + (a.nombre || "") + "» leída" + (r.filas_totales != null ? " (" + r.filas_totales + " filas)" : "");
      case "buscar": return "Búsqueda «" + (a.texto || "") + "»: " + ((r.coincidencias || []).length) + " coincidencia(s)";
      case "resumen_libro": case "listar_hojas": return "Libro mapeado";
      case "seleccion_actual": return "Selección leída: " + donde(r.hoja, r.rango);
      case "crear_hoja": return r.ya_existia ? "La hoja «" + (a.nombre || "") + "» ya existía" : "Hoja «" + (a.nombre || "") + "» creada";
      case "dar_formato": return "Formato aplicado a " + donde(a.hoja, a.rango);
      case "crear_tabla": return "Tabla «" + (r.tabla || a.nombre || "") + "» creada en " + donde(a.hoja, a.rango);
      case "ejecutar_officejs": return "Código ejecutado: " + (a.descripcion || "Office.js");
      case "leer_skill": return "Skill «" + (a.nombre || "") + "» cargada";
      case "guardar_preferencia": return "Preferencia guardada: " + recortar(a.texto, 80);
      default: return describir(nombre, a);
    }
  }

  // ---------- Líneas de acción (✎ preparando · ⟳ ejecutando · ✓ / ✗) ----------
  function nuevaLinea(padre, texto, estado) {
    var nodo = el("div", "herr " + (estado || "run"));
    var fila = el("div", "linea");
    var icono = el("span", "icono");
    icono.appendChild(el("span", "spinner"));
    var txt = el("span", "txt", texto || "");
    fila.appendChild(icono);
    fila.appendChild(txt);
    nodo.appendChild(fila);
    agregar(nodo, padre);
    return { nodo: nodo, icono: icono, txt: txt, estado: estado || "run" };
  }
  function marcarLinea(l, estado, texto, detalle) {
    l.estado = estado;
    l.nodo.className = "herr " + estado;
    l.icono.textContent = estado === "ok" ? "✓" : estado === "error" ? "✗" : "";
    if (estado === "run" || estado === "prep") l.icono.appendChild(el("span", "spinner"));
    if (texto != null) l.txt.textContent = texto;
    if (detalle) l.nodo.appendChild(el("div", "detalle" + (estado === "error" ? " alerta" : ""), recortar(detalle, 300)));
    alFinal();
  }

  // ---------- Un paso = una llamada al modelo ----------
  function nuevoPaso(vista) {
    cerrarPaso(vista);
    var p = {
      t0: Date.now(), tFinRazon: 0, razon: "", pendRazon: "", texto: "", pendTexto: "",
      lineas: [], porIndice: {}, cursor: 0, nodoTexto: null, cerrado: false,
    };
    p.nodo = agregar(el("div", "paso"), vista.cont);
    p.det = el("details", "razon");
    var sum = el("summary");
    p.spin = el("span", "spinner");
    p.flecha = el("span", "flecha", "▶");
    p.etiqueta = el("span", "etq", "Pensando…");
    p.vistaPrevia = el("span", "vista");
    sum.appendChild(p.spin); sum.appendChild(p.flecha); sum.appendChild(p.etiqueta); sum.appendChild(p.vistaPrevia);
    p.det.appendChild(sum);
    p.cuerpo = el("div", "cuerpo");
    p.det.appendChild(p.cuerpo);
    p.nodo.appendChild(p.det);
    p.reloj = setInterval(function () { refrescarEtiqueta(p); }, 500);
    vista.paso = p;
    alFinal();
  }

  function ultimaFrase(t) { t = t.replace(/\s+/g, " ").trim(); return t.length > 90 ? "…" + t.slice(-90) : t; }
  function refrescarEtiqueta(p) {
    if (p.tFinRazon) return;
    p.etiqueta.textContent = "Pensando… " + segundos(Date.now() - p.t0);
    if (p.razon) p.vistaPrevia.textContent = "· " + ultimaFrase(p.razon);
  }

  // El razonamiento termina cuando llega el primer texto o la primera acción.
  function finRazon(p) {
    if (p.tFinRazon) return;
    p.tFinRazon = Date.now();
    volcarRazon(p);
    p.spin.style.display = "none";
    if (p.razon) { p.etiqueta.textContent = "Pensó " + segundos(p.tFinRazon - p.t0); p.vistaPrevia.textContent = ""; }
    else p.det.hidden = true;
  }

  function agregarRazon(p, delta) {
    p.razon += delta;
    p.pendRazon += delta;
    if (!p.flushRazon) p.flushRazon = setTimeout(function () { volcarRazon(p); }, 80);
  }
  function volcarRazon(p) {
    clearTimeout(p.flushRazon); p.flushRazon = null;
    if (!p.pendRazon) return;
    var c = p.cuerpo, abajo = c.scrollHeight - c.scrollTop - c.clientHeight < 30;
    c.appendChild(document.createTextNode(p.pendRazon));
    p.pendRazon = "";
    if (abajo) c.scrollTop = c.scrollHeight;
  }

  function agregarTexto(p, delta) {
    finRazon(p);
    if (!p.nodoTexto) p.nodoTexto = mensaje("bot vivo", "", p.nodo);
    p.texto += delta;
    p.pendTexto += delta;
    if (!p.flushTexto) p.flushTexto = setTimeout(function () { volcarTexto(p); }, 60);
  }
  function volcarTexto(p) {
    clearTimeout(p.flushTexto); p.flushTexto = null;
    if (!p.pendTexto || !p.nodoTexto) return;
    p.nodoTexto.appendChild(document.createTextNode(p.pendTexto));
    p.pendTexto = "";
    alFinal();
  }

  function lineaPreparando(p, e) {
    finRazon(p);
    var l = p.porIndice[e.indice];
    if (!l) { l = nuevaLinea(p.nodo, "", "prep"); p.porIndice[e.indice] = l; p.lineas.push(l); }
    if (l.estado === "prep") {
      l.txt.textContent = "Preparando " + (PREPARANDO[e.nombre] || (e.nombre ? "«" + e.nombre + "»" : "una acción")) +
        (e.largo ? " · " + Number(e.largo).toLocaleString("es") + " caracteres" : "");
    }
  }

  function finPaso(vista, msg) {
    var p = vista.paso;
    if (!p) return;
    clearInterval(p.reloj);
    if (msg && !p.razon && msg.reasoning_content) {
      // Sin streaming: el razonamiento llega entero al final.
      p.razon = msg.reasoning_content;
      p.cuerpo.textContent = msg.reasoning_content;
    }
    finRazon(p);
    volcarTexto(p);
    if (!msg) return;
    var texto = String(msg.content || "").trim();
    if (texto) {
      if (!p.nodoTexto) {
        p.nodoTexto = el("div", "msg bot");
        p.nodo.insertBefore(p.nodoTexto, p.lineas.length ? p.lineas[0].nodo : null);
      }
      p.nodoTexto.className = "msg bot";
      p.nodoTexto.innerHTML = A.markdownAHtml(texto);
      vista.ultimoTexto = texto;
    } else if (p.nodoTexto) {
      p.nodoTexto.remove();
      p.nodoTexto = null;
    }
    alFinal();
  }

  // Cierra el paso: las acciones que no llegaron a ejecutarse se marcan.
  function cerrarPaso(vista) {
    var p = vista.paso;
    if (!p || p.cerrado) return;
    p.cerrado = true;
    clearInterval(p.reloj);
    finRazon(p);
    volcarTexto(p);
    p.lineas.forEach(function (l) {
      if (l.estado === "prep" || l.estado === "run") marcarLinea(l, "error", l.txt.textContent + " · no se completó");
    });
  }

  function lineaActual(p) {
    var l = p.lineas[p.cursor];
    if (!l) { l = nuevaLinea(p.nodo, "", "run"); p.lineas.push(l); }
    return l;
  }

  function herrEjecutando(p, nombre, args) {
    marcarLinea(lineaActual(p), "run", describir(nombre, args));
  }

  function herrResultado(p, nombre, args, res) {
    var l = lineaActual(p);
    p.cursor++;
    res = res || {};
    var error = res.error;
    if (!error && (nombre === "plan_pasos" || nombre === "preguntar_usuario")) { l.nodo.remove(); return; }
    if (error && /^El usuario rechazó/.test(error)) { marcarLinea(l, "error", "Rechazado: " + describirCorto(nombre, args)); return; }
    if (error) { marcarLinea(l, "error", describir(nombre, args), error); return; }
    marcarLinea(l, "ok", describirHecho(nombre, args, res));
    if (res.errores_excel && res.errores_excel.length) {
      l.nodo.appendChild(el("div", "detalle alerta", "Excel muestra errores: " + res.errores_excel.slice(0, 4).join(" · ") + (res.errores_excel.length > 4 ? "…" : "")));
    }
    if (nombre === "ejecutar_officejs" && args && args.codigo) {
      var d = el("details");
      d.appendChild(el("summary", null, "ver código"));
      var pre = el("pre");
      pre.textContent = String(args.codigo);
      d.appendChild(pre);
      l.nodo.appendChild(d);
    }
    alFinal();
  }

  // ---------- Tarjetas: confirmar y preguntar ----------
  function quitarPendiente(x) { pendientes = pendientes.filter(function (y) { return y !== x; }); }
  function cerrarPendientes() { pendientes.slice().forEach(function (x) { x.cerrar(); }); pendientes = []; }
  function padreTarjeta(vista) { return vista.paso ? vista.paso.nodo : vista.cont; }

  function tablaPrevia(valores) {
    var t = el("table", "tabla-previa");
    valores.slice(0, 8).forEach(function (fila) {
      var tr = el("tr");
      [].concat(fila).slice(0, 6).forEach(function (v) { tr.appendChild(el("td", null, v == null ? "" : String(v))); });
      t.appendChild(tr);
    });
    return t;
  }

  function motivoRiesgo(nombre, args) {
    if (args && args.sobrescribir) return "Sobrescribe celdas que ya tienen contenido.";
    if (nombre === "ejecutar_officejs" && A.esRiesgosa(nombre, args)) return "El código modifica, inserta o borra contenido del libro.";
    return "";
  }

  function tarjetaConfirmar(vista, nombre, args) {
    return new Promise(function (resolve) {
      var t = agregar(el("div", "tarjeta"), padreTarjeta(vista));
      t.appendChild(el("strong", null, "¿Aplico este cambio?"));
      t.appendChild(el("div", null, describir(nombre, args)));
      var motivo = motivoRiesgo(nombre, args);
      if (motivo) t.appendChild(el("div", "motivo", motivo));
      if (nombre === "ejecutar_officejs" && args.codigo) { var pre = el("pre"); pre.textContent = String(args.codigo); t.appendChild(pre); }
      if (nombre === "escribir_rango" && Array.isArray(args.valores)) t.appendChild(tablaPrevia(args.valores));
      var acc = el("div", "acciones");
      var reg = { tipo: "confirmar" };
      var hecho = false;
      function fin(v) {
        if (hecho) return;
        hecho = true;
        quitarPendiente(reg);
        t.remove();
        resolve(v);
      }
      reg.cerrar = function () { fin(false); };
      acc.appendChild(boton("Aplicar", "", function () { fin(true); }));
      acc.appendChild(boton("Rechazar", "sec", function () { fin(false); }));
      t.appendChild(acc);
      pendientes.push(reg);
      alFinal();
    });
  }

  function tarjetaPregunta(vista, args) {
    return new Promise(function (resolve) {
      var t = agregar(el("div", "tarjeta"), padreTarjeta(vista));
      t.appendChild(el("strong", null, String(args.pregunta || "¿Cómo sigo?")));
      var acc = el("div", "acciones");
      var otra = el("div", "otra");
      var reg = { tipo: "pregunta" };
      var hecho = false;
      function fin(v) {
        if (hecho) return;
        hecho = true;
        quitarPendiente(reg);
        acc.remove();
        otra.remove();
        t.classList.add("cerrada");
        t.appendChild(el("div", "resultado", v ? "Respondiste: " + v : "Sin respuesta"));
        resolve(v);
      }
      reg.cerrar = function () { fin(""); };
      reg.responder = fin;
      (Array.isArray(args.opciones) ? args.opciones : []).slice(0, 6).forEach(function (o) {
        acc.appendChild(boton(String(o), "sec", function () { fin(String(o)); }));
      });
      var inp = el("input");
      inp.type = "text";
      inp.placeholder = "Otra respuesta…";
      var ok = boton("Responder", "", function () { if (inp.value.trim()) fin(inp.value.trim()); });
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ok.click(); } });
      otra.appendChild(inp);
      otra.appendChild(ok);
      t.appendChild(acc);
      t.appendChild(otra);
      pendientes.push(reg);
      alFinal();
    });
  }

  // ---------- Fin de un pedido ----------
  function pie(vista, uso, t0) {
    if (!uso) return;
    var partes = [uso.llamadas + (uso.llamadas === 1 ? " paso" : " pasos"), segundos(Date.now() - t0)];
    if (uso.entrada || uso.salida) {
      var aprox = uso.reales ? "" : "≈";
      partes.push("tokens: " + aprox + miles(uso.entrada) + " entrada · " + aprox + miles(uso.salida) + " salida");
    }
    agregar(el("div", "pie", partes.join(" · ")), vista.cont);
  }

  function ofrecerContinuar(vista, texto) {
    var t = mensaje("aviso", texto + " ", vista.cont);
    var b = boton("Continuar", "chico", function () { b.disabled = true; enviar("Continúa donde te quedaste."); });
    t.appendChild(b);
  }

  function ayudaPara(msg) {
    if (/servidor local|Failed to fetch|NetworkError|Load failed/i.test(msg)) return "Abre el acceso directo «Excel con Asistente GLM» del escritorio (o ejecuta npm start en la carpeta del complemento) y pulsa Reintentar.";
    if (/\b40[13]\b|api key|unauthori|authenticat/i.test(msg)) return "Revisa LLM_API_KEY en el archivo .env y vuelve a abrir el servidor.";
    if (/\b429\b|rate|quota|insufficient|balance|saldo|cuota/i.test(msg)) return "El proveedor limitó las llamadas o no hay saldo. Espera un momento o revisa tu cuenta.";
    if (/model/i.test(msg) && /not|exist|invalid|no existe/i.test(msg)) return "Revisa LLM_MODEL en .env (por ejemplo glm-5.4 o glm-5.3).";
    return "";
  }

  function mostrarError(vista, e) {
    var msg = String((e && e.message) || e);
    var t = mensaje("error", "", vista.cont);
    t.appendChild(el("strong", null, "No pude terminar. "));
    t.appendChild(document.createTextNode(msg));
    var ayuda = ayudaPara(msg);
    if (ayuda) t.appendChild(el("div", "motivo", ayuda));
    var acc = el("div", "acciones");
    acc.style.marginTop = "6px";
    var b = boton("Reintentar", "chico", function () { b.disabled = true; enviar("Continúa donde te quedaste."); });
    acc.appendChild(b);
    t.appendChild(acc);
  }

  // ---------- Botones ----------
  function actualizarBotones() {
    var n = ejecutor && ejecutor.cambiosDelUltimoTurno ? ejecutor.cambiosDelUltimoTurno() : 0;
    $("deshacer").disabled = ocupado || !n;
    $("deshacer").title = n ? "Revierte " + n + " cambio(s) del último pedido que modificó el libro" : "No hay cambios para deshacer";
    $("enviar").hidden = ocupado;
    $("detener").hidden = !ocupado;
    $("nuevo").disabled = ocupado;
    Array.prototype.forEach.call(document.querySelectorAll(".chip"), function (b) { b.disabled = ocupado; });
  }

  function pedirDeshacer() {
    if (ocupado || !ejecutor) return;
    var n = ejecutor.cambiosDelUltimoTurno();
    if (!n) return;
    quitarBienvenida();
    $("deshacer").disabled = true;
    pegadoAbajo = true;
    var t = agregar(el("div", "tarjeta"));
    t.appendChild(el("strong", null, "¿Deshago el último pedido?"));
    t.appendChild(el("div", "motivo", "Restauro las celdas que cambió (" + n + " cambio" + (n === 1 ? "" : "s") +
      ") y elimino las hojas que creó. El formato no se revierte."));
    var acc = el("div", "acciones");
    acc.appendChild(boton("Deshacer", "", async function () {
      acc.remove();
      try {
        var r = await ejecutor.deshacerUltimoTurno();
        t.appendChild(el("div", "resultado", "↶ Listo: " + r.revertidos + " cambio(s) revertido(s)."));
        notaParaModelo = "NOTA: el usuario deshizo los cambios que hiciste en un pedido anterior. Vuelve a leer el libro antes de suponer cómo está.";
      } catch (e) {
        t.appendChild(el("div", "resultado", "No se pudo deshacer: " + ((e && e.message) || e)));
      }
      t.classList.add("cerrada");
      actualizarBotones();
    }));
    acc.appendChild(boton("Cancelar", "sec", function () { t.remove(); actualizarBotones(); }));
    t.appendChild(acc);
    alFinal();
  }

  function detener() {
    if (controlador) controlador.abort();
    cerrarPendientes();
  }

  // ---------- Enviar un pedido ----------
  function ganchos(vista) {
    return {
      alInicioPaso: function () { nuevoPaso(vista); },
      alEvento: function (e) {
        var p = vista.paso;
        if (!p || p.cerrado) return;
        if (e.tipo === "razonamiento") agregarRazon(p, e.delta);
        else if (e.tipo === "texto") agregarTexto(p, e.delta);
        else if (e.tipo === "herramienta") lineaPreparando(p, e);
      },
      alFinPaso: function (n, msg) { finPaso(vista, msg); },
      alAviso: function (t) { agregar(el("div", "aviso-linea", t), vista.paso ? vista.paso.nodo : vista.cont); },
      alPlan: mostrarPlan,
      alPaso: function (nombre, args) { if (vista.paso) herrEjecutando(vista.paso, nombre, args); },
      alResultado: function (nombre, args, res) { if (vista.paso) herrResultado(vista.paso, nombre, args, res); },
      confirmar: function (nombre, args) { return tarjetaConfirmar(vista, nombre, args); },
      preguntar: function (args) { return tarjetaPregunta(vista, args); },
    };
  }

  async function armarMensaje(texto, vista) {
    var partes = [];
    var primero = !historial.some(function (m) { return m.role === "user" && !m._interno; });
    if (primero) {
      // Primer mensaje: el mapa del libro para que el modelo se oriente sin gastar pasos.
      var l = nuevaLinea(vista.cont, "Mapeando el libro");
      try {
        var j = JSON.stringify(await A.resumenLibro(window.Excel));
        if (j.length > 12000) j = j.slice(0, 12000) + "…(recortado; usa leer_rango para ver más)";
        partes.push("RESUMEN DEL LIBRO:\n" + j);
        marcarLinea(l, "ok", "Libro mapeado");
      } catch (e) {
        marcarLinea(l, "error", "No pude mapear el libro", (e && e.message) || String(e));
      }
    }
    try { partes.push("CONTEXTO ACTUAL: " + JSON.stringify(await A.contextoTurno(window.Excel))); }
    catch (e) { /* sin contexto de selección */ }
    if (notaParaModelo) { partes.push(notaParaModelo); notaParaModelo = ""; }
    partes.push("PEDIDO DEL USUARIO:\n" + texto);
    return partes.join("\n\n");
  }

  async function enviar(textoDado) {
    var desdeCaja = textoDado == null;
    var texto = String(desdeCaja ? $("entrada").value : textoDado).trim();
    if (!texto) return;
    if (ocupado) {
      // Si hay una pregunta abierta, lo que escribas en la caja la responde.
      var preg = pendientes.filter(function (x) { return x.tipo === "pregunta"; })[0];
      if (preg && desdeCaja) { $("entrada").value = ""; ajustarAltura(); preg.responder(texto); }
      return;
    }
    if (desdeCaja) { $("entrada").value = ""; ajustarAltura(); }
    quitarBienvenida();
    pegadoAbajo = true;
    mensaje("usuario", texto);
    ocupado = true;
    controlador = new AbortController();
    actualizarBotones();
    var vista = { cont: agregar(el("div", "turno")), paso: null, ultimoTexto: "" };
    var t0 = Date.now();
    try {
      await recursosListos;
      agregarAlHistorial(await armarMensaje(texto, vista));
      if (controlador.signal.aborted) throw errorAbortado();
      ejecutor.nuevoTurno();
      var r = await A.ejecutarAgente(historial, ejecutor, {
        velocidad: $("velocidad").value,
        confirmacion: $("confirmacion").value,
        signal: controlador.signal,
      }, ganchos(vista));
      cerrarPaso(vista);
      if (r.texto && r.texto !== vista.ultimoTexto) mensaje("bot", "", vista.cont).innerHTML = A.markdownAHtml(r.texto);
      pie(vista, r.uso, t0);
      if (r.limite) ofrecerContinuar(vista, "Me detuve en un punto seguro.");
    } catch (e) {
      cerrarPaso(vista);
      A.repararHistorial(historial);
      if (e && e.name === "AbortError") ofrecerContinuar(vista, "Detenido. Lo que ya hice queda en el libro (puedes usar Deshacer).");
      else mostrarError(vista, e);
    } finally {
      cerrarPendientes();
      ocupado = false;
      controlador = null;
      actualizarBotones();
      try { $("entrada").focus(); } catch (e) { /* sin foco */ }
    }
  }

  // ---------- Inicio ----------
  function iniciar() {
    var prefs = leerPrefs();
    elegirOpcion($("velocidad"), prefs.velocidad);
    elegirOpcion($("confirmacion"), prefs.confirmacion);
    $("velocidad").addEventListener("change", guardarPrefs);
    $("confirmacion").addEventListener("change", guardarPrefs);
    $("form").addEventListener("submit", function (e) { e.preventDefault(); enviar(); });
    $("entrada").addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(); }
    });
    $("entrada").addEventListener("input", ajustarAltura);
    $("detener").addEventListener("click", detener);
    $("deshacer").addEventListener("click", pedirDeshacer);
    $("nuevo").addEventListener("click", function () { if (!ocupado) nuevaConversacion(); });
    $("chat").addEventListener("scroll", function () {
      var c = $("chat");
      pegadoAbajo = c.scrollHeight - c.scrollTop - c.clientHeight < 40;
    });
    nuevaConversacion();
    recursosListos = cargarRecursos();
    verEstado();
  }

  if (window.Office && window.Office.onReady) window.Office.onReady(iniciar);
  else document.addEventListener("DOMContentLoaded", iniciar);
})();

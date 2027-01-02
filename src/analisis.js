/* Análisis estructural para el diseño de contexto del agente.
   En vez de mandarle al modelo miles de celdas, se le da la ESTRUCTURA de la hoja:
   secciones, ejes de tiempo, bloques de constantes, controles y patrones de fórmulas
   agrupados por fila (notación R1C1), más señales de revisión con la celda exacta.
   También lee y resume la hoja «Backlog».
   Funciones puras (sin Office.js) para poder probarlas en Node. */
(function (root) {
  "use strict";

  // ---------- Utilidades ----------
  function colANumero(col) { var n = 0; for (var i = 0; i < col.length; i++) n = n * 26 + (col.charCodeAt(i) - 64); return n; }
  function numeroACol(n) { var s = ""; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function esFormula(f) { return typeof f === "string" && f.charAt(0) === "="; }
  function esTexto(v) { return typeof v === "string" && v.trim() !== ""; }
  function esNumero(v) { return typeof v === "number" && isFinite(v); }
  var RE_ERROR = /^#(REF!|DIV\/0!|NAME\?|VALUE!|N\/A|NUM!|NULL!|SPILL!|CALC!|FIELD!|BLOCKED!|CONNECT!|BUSY!|UNKNOWN!|GETTING_DATA)/;
  function esError(v) { return typeof v === "string" && RE_ERROR.test(v); }
  function corto(t, n) { t = String(t == null ? "" : t).replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; }
  function sinTildes(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); }

  // Inicio (fila y columna, desde 1) de una dirección como "Hoja!B3:K40" o "B3".
  function origen(direccion) {
    var d = String(direccion || "A1"); var i = d.lastIndexOf("!"); if (i >= 0) d = d.slice(i + 1);
    var m = /^\$?([A-Z]+)\$?(\d+)/.exec(d.replace(/'/g, "").toUpperCase());
    return m ? { col: colANumero(m[1]), fila: Number(m[2]) } : { col: 1, fila: 1 };
  }

  // Datos de una hoja: { hoja, direccion, valores, formulas, r1c1? }
  function preparar(d) {
    var o = origen(d.direccion);
    var valores = d.valores || [], formulas = d.formulas || valores;
    return {
      hoja: d.hoja || "", fila0: o.fila, col0: o.col, valores: valores, formulas: formulas, r1c1: d.r1c1 || null,
      filas: valores.length, cols: valores.length ? valores[0].length : 0,
    };
  }
  function celda(d, i, j) { return numeroACol(d.col0 + j) + (d.fila0 + i); }
  function cols(d, j0, j1) { return numeroACol(d.col0 + j0) + ":" + numeroACol(d.col0 + j1); }

  // Columna de etiquetas: entre las 3 primeras, la que tiene más textos.
  function columnaEtiquetas(d) {
    var mejor = 0, max = -1;
    for (var j = 0; j < Math.min(3, d.cols); j++) {
      var n = 0;
      for (var i = 0; i < d.filas; i++) if (esTexto(d.valores[i][j]) && !esFormula(d.formulas[i][j])) n++;
      if (n > max) { max = n; mejor = j; }
    }
    return mejor;
  }
  // Etiqueta de una fila: primer texto de las 3 primeras columnas.
  function etiquetaFila(d, i) {
    for (var j = 0; j < Math.min(3, d.cols); j++) { var v = d.valores[i][j]; if (esTexto(v) && !esError(v)) return corto(v, 60); }
    return "";
  }
  // Texto más cercano a la izquierda de una celda (para describir celdas sueltas).
  function etiquetaCelda(d, i, j) {
    for (var k = j - 1; k >= 0; k--) { var v = d.valores[i][k]; if (esTexto(v) && !esError(v) && !/^(ok|revisar)$/i.test(v.trim())) return corto(v, 60); }
    return etiquetaFila(d, i);
  }

  // ---------- Ejes de tiempo ----------
  function serialAFecha(s) { var f = new Date(Date.UTC(1899, 11, 30) + Math.round(s) * 86400000); return f.toISOString().slice(0, 7); }
  function pasoDe(a, b) {
    var dif = b - a;
    if (Number.isInteger(a) && a >= 1990 && a <= 2100 && dif === 1) return "anual";
    if (a >= 32874 && a <= 73051) {
      if (dif >= 28 && dif <= 31) return "mensual";
      if (dif >= 89 && dif <= 92) return "trimestral";
      if (dif >= 365 && dif <= 366) return "anual";
    }
    return null;
  }
  function ejesTiempo(d) {
    var cand = [];
    for (var i = 0; i < d.filas; i++) {
      var fila = d.valores[i], j = 0;
      while (j < d.cols - 1) {
        var p = esNumero(fila[j]) && esNumero(fila[j + 1]) ? pasoDe(fila[j], fila[j + 1]) : null;
        if (!p) { j++; continue; }
        var k = j + 1;
        while (k + 1 < d.cols && esNumero(fila[k + 1]) && pasoDe(fila[k], fila[k + 1]) === p) k++;
        var n = k - j + 1;
        if (n >= 4) {
          var fechas = fila[j] > 3000;
          cand.push({ fila: d.fila0 + i, columnas: cols(d, j, k), n: n, paso: p, desde: fechas ? serialAFecha(fila[j]) : fila[j], hasta: fechas ? serialAFecha(fila[k]) : fila[k] });
        }
        j = k + 1;
      }
    }
    // Los más largos primero; uno por rango de columnas.
    cand.sort(function (a, b) { return b.n - a.n || a.fila - b.fila; });
    var vistos = {}, out = [];
    cand.forEach(function (c) { if (!vistos[c.columnas] && out.length < 3) { vistos[c.columnas] = true; out.push(c); } });
    return out;
  }

  // ---------- Secciones y bloques ----------
  var RE_NUMERADA = /^\s*\d+[a-z]?(\.\d+)*[.)\-:]?\s+\S/;     // 1. Clientes · 9b. Estado · 2.1 Supuestos
  var RE_SUBSECCION = /^\s*([A-H]|[IVX]{1,4})[.)]\s+\S/;        // A. Entorno · IV) Valoración
  function filaTieneDatos(d, i) {
    for (var j = 0; j < d.cols; j++) { if (esFormula(d.formulas[i][j]) || esNumero(d.valores[i][j])) return true; }
    return false;
  }
  var RE_ETIQUETA_PERIODO = /^\s*(\d{4}[a-z]?|FY\s?\d{2,4}|A[ñn]o\s?\d+|Q[1-4]\b.*|T[1-4]\b.*|Mes\s?\d+|[A-Za-z]{3}[-\s/]?\d{2,4})\s*$/i;
  // Fila de encabezado de periodos (años o fechas crecientes), aunque sean fórmulas como =J$146.
  function filaEsEncabezado(d, i) {
    var nums = [];
    for (var j = 1; j < d.cols; j++) {
      var v = d.valores[i][j];
      if (v === "" || v == null) continue;
      if (!esNumero(v)) { if (j > 2 && !RE_ETIQUETA_PERIODO.test(String(v))) return false; continue; }
      nums.push(v);
    }
    if (nums.length < 3) return false;
    for (var k = 1; k < nums.length; k++) if (!pasoDe(nums[k - 1], nums[k])) return false;
    return true;
  }
  function secciones(d) {
    var cand = [];
    for (var i = 0; i < d.filas; i++) {
      var t = etiquetaFila(d, i);
      if (!t || t.length > 90) continue;
      if (filaTieneDatos(d, i) && !filaEsEncabezado(d, i)) continue;
      if (/^(concepto|cuenta|partida|rubro|descripci[oó]n|[ií]tem|l[ií]nea|indicador|m[eé]trica)\b/i.test(t) && t.length < 30) continue;
      var siguienteConDatos = false;
      for (var k = i + 1; k <= Math.min(d.filas - 1, i + 3); k++) if (filaTieneDatos(d, k)) { siguienteConDatos = true; break; }
      if (!siguienteConDatos) continue;
      cand.push({ fila: d.fila0 + i, i: i, titulo: corto(t, 60), numerada: RE_NUMERADA.test(t), sub: RE_SUBSECCION.test(t), mayus: t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{4}/.test(t) });
    }
    var numeradas = cand.filter(function (c) { return c.numerada; });
    var lista = cand;
    if (numeradas.length >= 3) {
      var conSub = cand.filter(function (c) { return c.numerada || c.sub; });
      lista = conSub.length <= 45 ? conSub : numeradas;
    }
    if (lista.length > 45) {
      var fuertes = lista.filter(function (c) { return c.numerada || c.mayus; });
      lista = fuertes.length >= 3 ? fuertes : lista;
    }
    return lista.slice(0, 45);
  }
  function conteos(d, i0, i1) {
    var c = { constantes: 0, formulas: 0, errores: 0 };
    for (var i = i0; i <= i1; i++) for (var j = 0; j < d.cols; j++) {
      var f = d.formulas[i][j], v = d.valores[i][j];
      if (esFormula(f)) c.formulas++; else if (esNumero(v)) c.constantes++;
      if (esError(v)) c.errores++;
    }
    return c;
  }
  function bloques(d, secs) {
    if (!secs.length) return [];
    return secs.map(function (s, k) {
      var fin = k + 1 < secs.length ? secs[k + 1].i - 1 : d.filas - 1;
      var c = conteos(d, s.i, fin);
      var b = { filas: (d.fila0 + s.i) + "-" + (d.fila0 + fin), titulo: s.titulo, constantes: c.constantes, formulas: c.formulas };
      if (c.errores) b.errores = c.errores;
      return b;
    });
  }

  // ---------- Controles (OK / REVISAR) ----------
  var CONTROL_TEXTO = /^(ok|revisar|error|no cuadra|cuadra|no ok|ko|falla|alerta|check)$/i;
  var CONTROL_MAL = /^(revisar|error|no cuadra|no ok|ko|falla|alerta)$/i;
  var ETIQUETA_CONTROL = /check|control|cuadr|valid|verific|bandera/i;
  // Referencias A1 de la misma hoja dentro de una fórmula (las de otras hojas se ignoran).
  function refsLocales(formula) {
    var out = [], m, t = String(formula || "").replace(/"[^"]*"/g, " ");
    var re = /(^|[^A-Za-z0-9_.!'$])\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?(?![\w(!])/g;
    while ((m = re.exec(t))) {
      var c0 = colANumero(m[2]), r0 = Number(m[3]), c1 = m[4] ? colANumero(m[4]) : c0, r1 = m[5] ? Number(m[5]) : r0;
      out.push({ f0: Math.min(r0, r1), f1: Math.max(r0, r1), c0: Math.min(c0, c1), c1: Math.max(c0, c1) });
    }
    return out;
  }
  // Controles OK/REVISAR. Cada alerta dice si es la CAUSA (compara datos), si AGREGA otros controles
  // (bandera global) o si es un ENLACE a otra hoja: así el revisor va directo a la causa.
  function controles(d) {
    var todos = [];
    for (var i = 0; i < d.filas; i++) for (var j = 0; j < d.cols; j++) {
      var v = d.valores[i][j], esControl = false, mal = false;
      if (typeof v === "string" && CONTROL_TEXTO.test(v.trim()) && esFormula(d.formulas[i][j])) { esControl = true; mal = CONTROL_MAL.test(v.trim()); }
      else if (typeof v === "boolean" && esFormula(d.formulas[i][j]) && ETIQUETA_CONTROL.test(etiquetaFila(d, i))) { esControl = true; mal = v === false; }
      // Solo filas que piden cuadrar a cero. Una variación comercial puede ser legítima.
      else if (esNumero(v) && esFormula(d.formulas[i][j]) &&
          /(?:\bdebe ser (?:0|cero)\b|\bdescuadre\b|^(?:control|check|cuadre|diferencia)(?:\s+(?:de|del))?\s+(?:balance|apertura|cierre|cuadre|activos? menos pasivos?)\b|^(?:control|check|cuadre)$)/i.test(etiquetaFila(d, i).trim())) {
        esControl = true;
        mal = Math.abs(v) > 0.01 + 1e-12;
      }
      if (esControl) todos.push({ i: i, j: j, fila: d.fila0 + i, col: d.col0 + j, mal: mal, v: v });
    }
    var alertas = [], ok = 0, orden = { causa: 0, agregado: 1, enlace: 2 };
    todos.forEach(function (c) {
      if (!c.mal) { ok++; return; }
      var f = String(d.formulas[c.i][c.j]), refs = refsLocales(f);
      var agrega = refs.some(function (r) {
        return todos.some(function (o) { return o !== c && o.fila >= r.f0 && o.fila <= r.f1 && o.col >= r.c0 && o.col <= r.c1; });
      });
      var rol = agrega ? "agregado" : (!refs.length && /!/.test(f.replace(/"[^"]*"/g, "")) ? "enlace" : "causa");
      alertas.push({ celda: celda(d, c.i, c.j), etiqueta: etiquetaCelda(d, c.i, c.j), valor: String(c.v), rol: rol, formula: corto(f, 100) });
    });
    alertas.sort(function (a, b) { return orden[a.rol] - orden[b.rol]; });
    return { ok: ok, alertas: alertas.slice(0, 25) };
  }

  // ---------- Bloques de constantes ----------
  var RE_TABLA_RESULTADOS = /result|escenari|resumen|corrida|salida|output|kpi|sensib|tabla|comparativ/i;
  function tablasConstantes(d) {
    var tramos = []; // por fila: tramos de >= 3 números escritos a mano
    for (var i = 0; i < d.filas; i++) {
      var j = 0;
      while (j < d.cols) {
        if (!(esNumero(d.valores[i][j]) && !esFormula(d.formulas[i][j]))) { j++; continue; }
        var k = j;
        while (k + 1 < d.cols && esNumero(d.valores[i][k + 1]) && !esFormula(d.formulas[i][k + 1])) k++;
        if (k - j + 1 >= 3) tramos.push({ i: i, j0: j, j1: k });
        j = k + 1;
      }
    }
    var bloquesC = [];
    tramos.forEach(function (t) {
      var b = bloquesC.filter(function (x) { return x.i1 === t.i - 1 && t.j0 <= x.j1 && t.j1 >= x.j0; })[0];
      if (b) { b.i1 = t.i; b.j0 = Math.min(b.j0, t.j0); b.j1 = Math.max(b.j1, t.j1); b.celdas += t.j1 - t.j0 + 1; }
      else bloquesC.push({ i0: t.i, i1: t.i, j0: t.j0, j1: t.j1, celdas: t.j1 - t.j0 + 1 });
    });
    return bloquesC.filter(function (b) { return b.celdas >= 9; }).map(function (b) {
      // Título: etiqueta de la primera fila o de la fila de texto inmediatamente anterior.
      var titulo = "";
      for (var k = b.i0 - 1; k >= Math.max(0, b.i0 - 3) && !titulo; k--) if (!filaTieneDatos(d, k)) titulo = etiquetaFila(d, k);
      var etiqueta = titulo || etiquetaFila(d, b.i0);
      return {
        rango: celda(d, b.i0, b.j0) + ":" + celda(d, b.i1, b.j1), celdas: b.celdas, etiqueta: etiqueta,
        sospechosa: RE_TABLA_RESULTADOS.test(etiqueta + " " + etiquetaFila(d, b.i0)),
      };
    }).sort(function (a, b) { return b.celdas - a.celdas; });
  }

  // ---------- Números fijos dentro de fórmulas ----------
  var NUMEROS_NORMALES = { 0: 1, 0.5: 1, 1: 1, 2: 1, 3: 1, 4: 1, 6: 1, 7: 1, 10: 1, 12: 1, 24: 1, 30: 1, 52: 1, 100: 1, 360: 1, 365: 1, 1000: 1, 1000000: 1 };
  function numerosFijos(formula) {
    if (!esFormula(formula)) return [];
    var t = formula.slice(1)
      .replace(/"[^"]*"/g, " ")                                  // textos
      .replace(/'[^']*'!/g, " ").replace(/[A-Za-z_][\w.]*!/g, " ") // prefijos de hoja
      .replace(/\$?[A-Z]{1,3}\$?\d+(:\$?[A-Z]{1,3}\$?\d+)?/g, " ") // referencias A1
      .replace(/\$?\d+:\$?\d+/g, " ")                            // filas completas 5:5
      .replace(/[A-Za-z_][A-Za-z0-9_.]*/g, " ");                 // funciones y nombres
    var out = [], m, re = /(\d+(\.\d+)?|\.\d+)(E[+-]?\d+)?(%?)/gi;
    while ((m = re.exec(t))) {
      var n = Number(m[1] + (m[3] || "")); if (m[4]) n = n / 100;
      if (!isFinite(n) || NUMEROS_NORMALES[n]) continue;
      if (n > 0 && n <= 0.01 && /^0\.0*1$/.test(String(n))) continue;   // tolerancias de controles: 0.01, 0.001…
      if (/^9{3,}$/.test(m[1])) continue;                                // centinelas: 999 = «no ocurre»
      out.push(m[0]);
    }
    return out;
  }
  // Forma de una fórmula sin referencias (para detectar fórmulas equivalentes escritas a mano).
  function forma(formula) { return String(formula).replace(/\$?[A-Z]{1,3}\$?\d+/g, "#"); }
  function primeraColumnaRef(formula) {
    var m = /(?:^|[^A-Za-z0-9_.!'])\$?([A-Z]{1,3})\$?\d+/.exec(String(formula).replace(/"[^"]*"/g, ""));
    return m ? colANumero(m[1]) : null;
  }
  // ¿Las fórmulas (equivalentes) toman cada una su propio bloque de periodos?
  function porPeriodo(lista) {
    var distintas = {}; lista.forEach(function (f) { distintas[f] = 1; });
    if (Object.keys(distintas).length < lista.length) return false;
    if (lista.every(function (f) { return /\$?[A-Z]{1,3}\$?\d+:\$?[A-Z]{1,3}\$?\d+/.test(f); })) return true;
    var c = lista.map(primeraColumnaRef);
    if (c.some(function (x) { return x == null; })) return false;
    var paso = c[1] - c[0];
    if (paso < 2) return false;
    for (var k = 2; k < c.length; k++) if (c[k] - c[k - 1] !== paso) return false;
    return true;
  }

  // ---------- Patrones de fórmulas por fila (R1C1) ----------
  // Una fila de periodos sana tiene UNA fórmula (en R1C1) copiada a lo largo de las columnas.
  function analizarFila(d, i) {
    var tramos = [], j = 0, r1c1 = d.r1c1 ? d.r1c1[i] : null;
    function clave(jj) {
      var f = d.formulas[i][jj];
      if (esFormula(f)) return "F:" + (r1c1 ? r1c1[jj] : f);
      if (esNumero(d.valores[i][jj])) return "#CONST";
      return null;
    }
    while (j < d.cols) {
      var k0 = clave(j);
      if (k0 === null) { j++; continue; }
      var k = j;
      while (k + 1 < d.cols && clave(k + 1) === k0) k++;
      tramos.push({ clave: k0, j0: j, j1: k, n: k - j + 1 });
      j = k + 1;
    }
    var alertas = [];
    for (var t = 1; t < tramos.length - 1; t++) {
      var a = tramos[t - 1], b = tramos[t], c = tramos[t + 1];
      var contiguos = a.j1 + 1 === b.j0 && b.j1 + 1 === c.j0;
      if (!contiguos || a.clave !== c.clave || a.clave === "#CONST" || b.n > 2 || a.n + c.n < 3 || b.clave === a.clave) continue;
      var celdas = []; for (var x = b.j0; x <= b.j1; x++) celdas.push(celda(d, i, x));
      if (b.clave === "#CONST") alertas.push({ tipo: "constante_entre_formulas", celdas: celdas, detalle: "valor escrito " + d.valores[i][b.j0] + " donde sus vecinas tienen la fórmula " + celda(d, i, a.j0) + ": " + corto(d.formulas[i][a.j0], 90) });
      else alertas.push({ tipo: "rompe_patron", celdas: celdas, detalle: celdas[0] + ": " + corto(d.formulas[i][b.j0], 90) + " · patrón de la fila " + celda(d, i, a.j0) + ": " + corto(d.formulas[i][a.j0], 90) });
    }
    // Valor escrito al final de una fila de fórmulas (p. ej. el último periodo a mano).
    var ult = tramos[tramos.length - 1], pen = tramos[tramos.length - 2];
    if (ult && pen && ult.clave === "#CONST" && pen.clave !== "#CONST" && pen.n >= 4 && ult.n <= 2 && pen.j1 + 1 === ult.j0) {
      alertas.push({ tipo: "constante_entre_formulas", celdas: [celda(d, i, ult.j0)], detalle: "valor escrito al final de una fila de fórmulas (" + celda(d, i, pen.j0) + ": " + corto(d.formulas[i][pen.j0], 90) + ")" });
    }
    // Fórmulas equivalentes escritas a mano: misma forma, cada una con su propio rango (p. ej. SUM(J:U), SUM(V:AG)…).
    var corrida = [];
    function cerrarCorrida() {
      if (corrida.length >= 4 && porPeriodo(corrida.map(function (jj) { return d.formulas[i][jj]; }))) {
        var f0 = d.formulas[i][corrida[0]];
        alertas.push({ tipo: "rangos_fijos", _j0: corrida[0], _j1: corrida[corrida.length - 1], celdas: [celda(d, i, corrida[0]) + ":" + celda(d, i, corrida[corrida.length - 1])], detalle: "cada celda tiene su propia fórmula con rangos fijos (" + corto(f0, 60) + ", " + corto(d.formulas[i][corrida[1]], 60) + "…): no se puede copiar ni cambiar el horizonte" });
      }
      corrida = [];
    }
    tramos.forEach(function (tr) {
      if (tr.clave === "#CONST" || tr.n !== 1) { cerrarCorrida(); return; }
      var fActual = d.formulas[i][tr.j0];
      if (corrida.length && (forma(d.formulas[i][corrida[corrida.length - 1]]) !== forma(fActual) || corrida[corrida.length - 1] + 1 !== tr.j0)) cerrarCorrida();
      corrida.push(tr.j0);
    });
    cerrarCorrida();
    return { tramos: tramos, alertas: alertas };
  }

  function patronesFormulas(d, opciones) {
    opciones = opciones || {};
    var max = opciones.maxFilas || 80, filas = [], conAlertas = 0;
    for (var i = 0; i < d.filas; i++) {
      var a = analizarFila(d, i);
      var tramosF = a.tramos.filter(function (t) { return t.clave !== "#CONST"; });
      if (!tramosF.length) continue;
      if (a.alertas.length) conAlertas++;
      if (opciones.soloAlertas && !a.alertas.length) continue;
      if (filas.length >= max) continue;
      var o = { fila: d.fila0 + i, etiqueta: etiquetaFila(d, i) };
      // Las columnas con rangos fijos por periodo (D:H = SUM(J:U), SUM(V:AG)…) se muestran como un solo tramo.
      var spans = a.alertas.filter(function (x) { return x.tipo === "rangos_fijos"; });
      var vis = [];
      tramosF.forEach(function (t) {
        var sp = spans.filter(function (x) { return t.j0 >= x._j0 && t.j1 <= x._j1; })[0];
        if (!sp) { vis.push({ columnas: cols(d, t.j0, t.j1), n: t.n, formula: celda(d, i, t.j0) + ": " + corto(d.formulas[i][t.j0], 120) }); return; }
        if (t.j0 === sp._j0) vis.push({ columnas: cols(d, sp._j0, sp._j1), n: sp._j1 - sp._j0 + 1, rangos_fijos: true,
          formula: celda(d, i, sp._j0) + ": " + corto(d.formulas[i][sp._j0], 60) + " … " + celda(d, i, sp._j1) + ": " + corto(d.formulas[i][sp._j1], 60) });
      });
      o.tramos = vis.slice(0, 6);
      if (vis.length > 6) o.tramos_extra = vis.length - 6;
      var otras = a.alertas.filter(function (x) { return x.tipo !== "rangos_fijos"; });
      if (otras.length) o.alertas = otras.map(function (x) { return x.tipo + " · " + x.detalle; });
      filas.push(o);
    }
    var r = { filas: filas, filas_con_alertas: conAlertas };
    if (filas.length >= max) r.nota = "Se muestran " + max + " filas; pide un rango más chico o usa solo_alertas=true.";
    return r;
  }

  // ---------- Mapa de una hoja ----------
  function mapaHoja(d) {
    var secs = secciones(d);
    var ctl = controles(d);
    var mapa = {
      columna_etiquetas: numeroACol(d.col0 + columnaEtiquetas(d)),
      ejes_tiempo: ejesTiempo(d),
      secciones: secs.map(function (s) { return { fila: s.fila, titulo: s.titulo }; }),
      bloques: bloques(d, secs),
      controles: { ok: ctl.ok, revisar: ctl.alertas.map(function (a) {
        return a.celda + " «" + a.etiqueta + "» = " + a.valor + (a.rol === "causa" ? " (causa: " + a.formula + ")" : a.rol === "agregado" ? " (resume otros controles)" : " (enlace a otra hoja)");
      }) },
      bloques_de_constantes: tablasConstantes(d).slice(0, 8),
    };
    var c = conteos(d, 0, d.filas - 1);
    mapa.totales = { formulas: c.formulas, constantes: c.constantes, errores: c.errores };
    if (!secs.length) delete mapa.bloques;
    return mapa;
  }

  // ---------- Criterio: controles que no controlan, unidades y supuestos sin uso ----------
  // Fallas típicas de un modelo hecho por IA que luego se «valida» solo con sus propios controles.

  function formulaEn(d, dir) {
    var p = /^([A-Z]+)(\d+)$/.exec(String(dir).replace(/\$/g, "").toUpperCase()); if (!p) return null;
    var i = Number(p[2]) - d.fila0, j = colANumero(p[1]) - d.col0;
    if (i < 0 || j < 0 || i >= d.filas || j >= d.cols) return null;
    return d.formulas[i][j];
  }
  // Quita espacios, $ y paréntesis externos que envuelven toda la expresión.
  function limpiarExpr(e) {
    e = String(e || "").replace(/\s+/g, "").replace(/\$/g, "").toUpperCase();
    for (;;) {
      if (e.charAt(0) !== "(" || e.charAt(e.length - 1) !== ")") return e;
      var nivel = 0, envuelve = true;
      for (var k = 0; k < e.length; k++) {
        if (e[k] === "(") nivel++; else if (e[k] === ")") nivel--;
        if (nivel === 0 && k < e.length - 1) { envuelve = false; break; }
      }
      if (!envuelve) return e;
      e = e.slice(1, -1);
    }
  }
  // Parte una expresión en el primer operador de nivel superior de la lista (fuera de paréntesis y comillas).
  function partirNivel(e, ops) {
    var nivel = 0, comillas = false;
    for (var k = 1; k < e.length; k++) {
      var ch = e[k];
      if (ch === '"') comillas = !comillas;
      if (comillas) continue;
      if (ch === "(") nivel++; else if (ch === ")") nivel--;
      else if (nivel === 0) {
        for (var o = 0; o < ops.length; o++) {
          var op = ops[o];
          if (e.substr(k, op.length) === op && !/[*\/^+\-=<>,(]/.test(e[k - 1])) {
            if (op === "=" && (e[k - 1] === "<" || e[k - 1] === ">")) continue;
            if ((op === "<" || op === ">") && (e[k + 1] === "=" || e[k + 1] === ">")) continue;
            return [e.slice(0, k), e.slice(k + op.length)];
          }
        }
      }
    }
    return null;
  }
  // Una celda suelta se reemplaza por su fórmula (hasta 4 niveles): B148 → B136 → B71+B78+…
  function expandir(d, e) {
    e = limpiarExpr(e);
    for (var n = 0; n < 4 && /^[A-Z]{1,3}\d+$/.test(e); n++) {
      var f = formulaEn(d, e);
      if (!esFormula(f) || /!/.test(f)) break;
      e = limpiarExpr(f.slice(1));
    }
    // Suma de términos: el orden no importa (B1+B2 = B2+B1).
    if (/^[A-Z0-9:+]+$/.test(e) && e.indexOf("+") > 0) e = e.split("+").sort().join("+");
    return e;
  }
  // Los dos lados que compara un control: ABS(x-y)<tol, IF(x=y,…), ROUND(x-y,…)=0, o x-y en una fila de control.
  function ladosControl(formula, esFilaControl) {
    var t = String(formula).slice(1), m;
    var re = /(ABS|ROUND)\(/gi;
    while ((m = re.exec(t))) {
      var ini = m.index + m[0].length, nivel = 1, k = ini;
      for (; k < t.length && nivel; k++) { if (t[k] === "(") nivel++; else if (t[k] === ")") nivel--; }
      var dentro = t.slice(ini, k - 1), coma = partirNivel(dentro, [","]);
      if (coma) dentro = coma[0];
      var p = partirNivel(limpiarExpr(dentro), ["-"]);
      if (p) return p;
    }
    var si = /^IF\((.*)\)$/i.exec(limpiarExpr(t));
    if (si) {
      var cond = partirNivel(si[1], [","]);
      var c = cond ? partirNivel(limpiarExpr(cond[0]), ["<>", "=", "<", ">"]) : null;
      if (c && !/^-?[\d.]+$/.test(c[1]) && !/^-?[\d.]+$/.test(c[0])) return c;
      if (c) { var resta = partirNivel(limpiarExpr(/^-?[\d.]+$/.test(c[1]) ? c[0] : c[1]), ["-"]); if (resta) return resta; }
    }
    if (esFilaControl) return partirNivel(limpiarExpr(t), ["-"]);
    return null;
  }
  function controlesTautologicos(d) {
    var out = [], vistos = {};
    for (var i = 0; i < d.filas; i++) {
      var filaControl = ETIQUETA_CONTROL.test(etiquetaFila(d, i));
      for (var j = 0; j < d.cols; j++) {
        var f = d.formulas[i][j], v = d.valores[i][j];
        if (!esFormula(f)) continue;
        var esControl = (typeof v === "string" && CONTROL_TEXTO.test(v.trim())) || typeof v === "boolean" || (filaControl && esNumero(v));
        if (!esControl) continue;
        var clave = d.r1c1 ? d.r1c1[i][j] : formulaAR1C1(f, d.fila0 + i, d.col0 + j);
        if (vistos[clave]) continue;
        var lados = ladosControl(f, filaControl);
        if (!lados) continue;
        var a = expandir(d, lados[0]), b = expandir(d, lados[1]);
        if (!a || !b || /^-?[\d.]+$/.test(a)) continue;
        if (a === b) {
          vistos[clave] = true;
          out.push({ tipo: "control_tautologico", hoja: d.hoja, celda: celda(d, i, j), etiqueta: etiquetaCelda(d, i, j), formula: corto(f, 120),
            detalle: "compara " + limpiarExpr(lados[0]) + " con " + limpiarExpr(lados[1]) + ", que se calculan igual (" + corto(a, 60) + "): el control nunca puede fallar. Un control debe comparar dos caminos de cálculo independientes." });
        }
      }
    }
    return out.slice(0, 10);
  }

  // Unidades: moneda, conteo, tiempo, porcentaje o adimensional, según la etiqueta o el encabezado de la columna.
  var UNIDADES = [
    ["adimensional", /\b(factor|conversion|escala|multiplicador|indice)\b/],
    ["porcentaje", /(%|\bporcentaje\b|\btasa\b|\bmargen\b|\bratio\b|\bcoeficiente\b)/],
    ["moneda", /(s\/|\bsoles\b|us\$|\busd\b|\bpen\b|\$|\bcosto|\bcoste|\bprecio|\bmonto|\bimporte|\bsueldo|\bsalario|\bremuneraci|\btarifa|\bingreso|\bgasto|\bpago\b|\bcaja\b|\bdinero\b)/],
    ["conteo", /(\bn[°º.]|\bnro\b|\bnumero de\b|\bcantidad\b|\bpersonas\b|\btrabajadores\b|\bempleados\b|\bheadcount\b|\bunidades\b|\bcajas\b|\bbotellas\b|\bvehiculos\b|\bcamiones\b|\bclientes\b)/],
    ["tiempo", /\b(horas?|dias|meses|anos|semanas|h\/persona|jornada)\b/],
  ];
  function claseUnidad(texto) {
    var t = sinTildes(texto);
    if (!t) return null;
    var par = /\(([^)]*)\)\s*$/.exec(t); // la unidad entre paréntesis al final manda: «Costo hora hombre (S/)»
    if (par) for (var k = 0; k < UNIDADES.length; k++) if (UNIDADES[k][1].test(par[1])) return UNIDADES[k][0];
    for (var q = 0; q < UNIDADES.length; q++) if (UNIDADES[q][1].test(t)) return UNIDADES[q][0];
    return null;
  }
  // Encabezado de columna: texto inmediatamente encima, dentro del mismo bloque (sin filas vacías de por medio).
  function encabezadoColumna(d, i, j) {
    for (var k = i - 1; k >= 0 && i - k <= 60; k--) {
      var v = d.valores[k][j], f = d.formulas[k][j];
      if (v === "" || v == null) return null;
      if (esTexto(v) && !esFormula(f)) return v;
    }
    return null;
  }
  function unidadCelda(d, i, j) {
    var etiq = etiquetaFila(d, i);
    if (/\b(factor|conversi)/.test(sinTildes(etiq))) return "adimensional";
    var porEtiqueta = /\([^)]*\)\s*$/.test(etiq) ? claseUnidad(etiq) : null;
    if (porEtiqueta) return porEtiqueta;
    var enc = encabezadoColumna(d, i, j), porEnc = enc ? claseUnidad(enc) : null;
    if (porEnc && !/^(valor|monto|total)$/i.test(String(enc).trim())) return porEnc;
    return claseUnidad(etiq);
  }
  function unidadesSospechosas(d) {
    var out = [], vistos = {};
    for (var i = 0; i < d.filas; i++) for (var j = 0; j < d.cols; j++) {
      var f = d.formulas[i][j];
      if (!esFormula(f) || /!/.test(f) || j === columnaEtiquetas(d)) continue;
      var clave = d.r1c1 ? d.r1c1[i][j] : formulaAR1C1(f, d.fila0 + i, d.col0 + j);
      if (vistos[clave]) continue; vistos[clave] = true;
      if (unidadCelda(d, i, j) !== "moneda") continue;
      var refs = refsLocales(f);
      if (!refs.length) continue;
      var clases = [], desconocida = false, detalle = [];
      refs.forEach(function (r) {
        var ii = r.f0 - d.fila0, jj = r.c0 - d.col0;
        if (ii < 0 || jj < 0 || ii >= d.filas || jj >= d.cols) { desconocida = true; return; }
        var c = unidadCelda(d, ii, jj);
        if (!c) { desconocida = true; return; }
        clases.push(c); detalle.push(numeroACol(r.c0) + r.f0 + " (" + c + ")");
      });
      if (desconocida || !clases.length || clases.indexOf("moneda") >= 0) continue;
      // Un monto que sale solo de conteos, tiempos, porcentajes o factores: falta el precio, la tarifa o el costo.
      out.push({ tipo: "unidades_sospechosas", hoja: d.hoja, celda: celda(d, i, j), etiqueta: etiquetaFila(d, i), formula: corto(f, 120),
        detalle: "el resultado es un monto pero ninguna referencia está en moneda: " + detalle.join(", ") + ". ¿Debería usar un costo, precio o tarifa?" });
      if (out.length >= 10) break;
    }
    return out;
  }

  // Supuestos sin uso: constantes de hojas de supuestos que ninguna fórmula del libro referencia.
  var HOJA_SUPUESTOS = /supuest|input|entrada|parametr|premisa|assumption|driver/i;
  function refsLibro(formula, hojaPropia) {
    var out = [], m, t = String(formula || "").replace(/"(?:[^"]|"")*"/g, " ");
    var re = /(?:(?:'((?:[^']|'')+)'|([A-Za-z0-9_.ÁÉÍÓÚÑáéíóúñ]+))!)?\$?([A-Z]{1,3})?\$?(\d+)?(?::\$?([A-Z]{1,3})?\$?(\d+)?)?/g;
    while ((m = re.exec(t))) {
      if (!m[0]) { re.lastIndex++; continue; }
      var hoja = m[1] ? m[1].replace(/''/g, "'") : (m[2] || hojaPropia);
      if (!m[3] && !m[5]) continue;
      var antes = t[m.index - 1];
      if (!m[1] && !m[2] && antes && /[A-Za-z0-9_.]/.test(antes)) continue;
      if (!m[4] && !m[5] && !m[6]) continue; // texto suelto («SUM», nombres)
      var c0 = m[3] ? colANumero(m[3]) : 1, r0 = m[4] ? Number(m[4]) : 1;
      var c1 = m[5] ? colANumero(m[5]) : (m[6] || m[0].indexOf(":") < 0 ? c0 : 16384), r1 = m[6] ? Number(m[6]) : (m[0].indexOf(":") >= 0 ? (m[4] ? r0 : 1048576) : r0);
      if (m[0].indexOf(":") >= 0 && !m[4] && !m[6]) { r0 = 1; r1 = 1048576; } // A:A
      out.push({ hoja: hoja.toLowerCase(), f0: Math.min(r0, r1), f1: Math.max(r0, r1), c0: Math.min(c0, c1), c1: Math.max(c0, c1) });
    }
    return out;
  }
  function supuestosSinUso(hojas, nombres) {
    var usos = [];
    hojas.forEach(function (d) {
      for (var i = 0; i < d.filas; i++) for (var j = 0; j < d.cols; j++) {
        var f = d.formulas[i][j];
        if (esFormula(f)) usos = usos.concat(refsLibro(f.slice(1), d.hoja));
      }
    });
    // Un nombre definido cuenta como uso solo si alguna fórmula lo menciona.
    var textoFormulas = hojas.map(function (d) { return d.formulas.map(function (f) { return f.filter(esFormula).join(" "); }).join(" "); }).join(" ").toUpperCase();
    (nombres || []).forEach(function (n) {
      if (n && n.name && new RegExp("(^|[^A-Z0-9_.])" + String(n.name).toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^A-Z0-9_.(])").test(textoFormulas)) {
        usos = usos.concat(refsLibro(String(n.formula || "").replace(/^=/, ""), ""));
      }
    });
    var out = [];
    hojas.filter(function (d) { return HOJA_SUPUESTOS.test(d.hoja); }).forEach(function (d) {
      var hoja = d.hoja.toLowerCase();
      for (var i = 0; i < d.filas; i++) for (var j = 0; j < d.cols; j++) {
        if (!esNumero(d.valores[i][j]) || esFormula(d.formulas[i][j]) || !etiquetaFila(d, i)) continue;
        var fila = d.fila0 + i, col = d.col0 + j;
        var usado = usos.some(function (u) { return u.hoja === hoja && fila >= u.f0 && fila <= u.f1 && col >= u.c0 && col <= u.c1; });
        if (!usado) out.push({ tipo: "supuesto_sin_uso", hoja: d.hoja, celda: celda(d, i, j), etiqueta: etiquetaFila(d, i), valor: d.valores[i][j],
          detalle: "ninguna fórmula del libro usa este supuesto: o el modelo calcula ese concepto por otro camino (y el supuesto engaña al lector) o falta conectarlo" });
      }
    });
    return out.slice(0, 15);
  }

  // ---------- Señales de revisión (diagnóstico) ----------
  function senales(d) {
    var out = [];
    // Errores de Excel
    var errores = [];
    for (var i = 0; i < d.filas; i++) for (var j = 0; j < d.cols; j++) if (esError(d.valores[i][j])) errores.push(celda(d, i, j) + " " + d.valores[i][j]);
    if (errores.length) out.push({ tipo: "errores_excel", hoja: d.hoja, n: errores.length, celdas: errores.slice(0, 10) });
    // Controles en REVISAR
    controles(d).alertas.forEach(function (a) {
      var x = { tipo: "control_revisar", hoja: d.hoja, celda: a.celda, etiqueta: a.etiqueta, valor: a.valor, rol: a.rol };
      if (a.rol === "causa") x.formula = a.formula;
      out.push(x);
    });
    out = out.concat(controlesTautologicos(d), unidadesSospechosas(d));
    // Patrones por fila
    var porTipo = { constante_entre_formulas: [], rompe_patron: [], rangos_fijos: [] };
    for (var f = 0; f < d.filas; f++) {
      analizarFila(d, f).alertas.forEach(function (a) { porTipo[a.tipo].push({ tipo: a.tipo, hoja: d.hoja, fila: d.fila0 + f, etiqueta: etiquetaFila(d, f), celdas: a.celdas, detalle: a.detalle }); });
    }
    out = out.concat(porTipo.constante_entre_formulas.slice(0, 12), porTipo.rompe_patron.slice(0, 12), agruparRangosFijos(porTipo.rangos_fijos).slice(0, 8));
    // Números fijos dentro de fórmulas (una vez por patrón R1C1), repartidos en toda la hoja
    var vistos = {}, fijos = [];
    for (var r = 0; r < d.filas; r++) for (var c = 0; c < d.cols; c++) {
      var fo = d.formulas[r][c]; if (!esFormula(fo)) continue;
      var k = d.r1c1 ? d.r1c1[r][c] : forma(fo);
      if (vistos[k]) continue; vistos[k] = true;
      var nums = numerosFijos(fo);
      if (nums.length) fijos.push({ tipo: "numero_fijo", hoja: d.hoja, celda: celda(d, r, c), etiqueta: etiquetaFila(d, r), formula: corto(fo, 120), numeros: nums.slice(0, 4) });
    }
    out = out.concat(repartir(fijos, 15));
    // Tablas de valores fijos que parecen resultados copiados
    tablasConstantes(d).filter(function (t) { return t.sospechosa; }).slice(0, 4).forEach(function (t) {
      out.push({ tipo: "tabla_valores_fijos", hoja: d.hoja, rango: t.rango, celdas: t.celdas, etiqueta: t.etiqueta, detalle: "bloque de valores escritos a mano con nombre de resultados: compara contra el modelo vivo" });
    });
    return out;
  }

  // Filas consecutivas con rangos fijos en las mismas columnas → un solo bloque (D152:H175).
  function agruparRangosFijos(lista) {
    var grupos = [];
    lista.forEach(function (x) {
      var cs = String(x.celdas[0]).split(":"), c0 = cs[0].replace(/\d+/g, ""), c1 = (cs[1] || cs[0]).replace(/\d+/g, "");
      var g = grupos[grupos.length - 1];
      if (g && g.c0 === c0 && g.c1 === c1 && x.fila - g.hasta <= 3) { g.hasta = x.fila; g.n++; return; }
      grupos.push({ c0: c0, c1: c1, desde: x.fila, hasta: x.fila, n: 1, x: x });
    });
    var porCols = {};
    grupos.forEach(function (g) { var k = g.c0 + ":" + g.c1; porCols[k] = (porCols[k] || 0) + 1; });
    var res = [];
    Object.keys(porCols).forEach(function (k) {
      if (porCols[k] < 4) return;
      var gs = grupos.filter(function (g) { return g.c0 + ":" + g.c1 === k; });
      var filas = gs.reduce(function (t, g) { return t + g.n; }, 0), g0 = gs[0], gN = gs[gs.length - 1];
      res.push({ tipo: "rangos_fijos", hoja: g0.x.hoja, celdas: [g0.c0 + g0.desde + ":" + gN.c1 + gN.hasta], filas_afectadas: filas, patron_en_toda_la_hoja: true,
        bloques: gs.map(function (g) { return g.c0 + g.desde + ":" + g.c1 + g.hasta; }).slice(0, 12), etiqueta: g0.x.etiqueta,
        detalle: "en " + gs.length + " bloques (" + filas + " filas) cada columna tiene su propia fórmula con rangos fijos (ej. fila " + g0.desde + ": " + g0.x.detalle.replace(/^cada celda tiene su propia fórmula con rangos fijos \(/, "").replace(/\): no se puede.*$/, "") + "): si cambia el horizonte o el mes de arranque, los totales se rompen" });
    });
    grupos = grupos.filter(function (g) { return porCols[g.c0 + ":" + g.c1] < 4; });
    return res.concat(grupos.map(function (g) {
      return { tipo: "rangos_fijos", hoja: g.x.hoja, celdas: [g.c0 + g.desde + ":" + g.c1 + g.hasta], filas_afectadas: g.n, etiqueta: g.x.etiqueta,
        detalle: (g.n > 1 ? g.n + " filas: " : "") + "cada columna tiene su propia fórmula con rangos fijos (ej. fila " + g.desde + ": " + g.x.detalle.replace(/^cada celda tiene su propia fórmula con rangos fijos \(/, "").replace(/\): no se puede.*$/, "") + "): no se puede copiar ni cambiar el horizonte" };
    }));
  }
  // Toma hasta 'max' elementos repartidos a lo largo de la lista (para cubrir toda la hoja).
  function repartir(lista, max) {
    if (lista.length <= max) return lista;
    var out = [];
    for (var k = 0; k < max; k++) out.push(lista[Math.floor(k * lista.length / max)]);
    return out;
  }

  // Nombres definidos rotos (#REF!, #NAME?, restos _xlfn. de conversiones).
  function nombresRotos(nombres) {
    return (nombres || []).filter(function (n) {
      var f = String(n.formula || ""), v = n.value;
      return n.type === "Error" || /#REF!|#NAME\?/.test(f) || esError(v) || /^_xlfn\./i.test(String(n.name || ""));
    }).map(function (n) { return { tipo: "nombre_roto", nombre: n.name, formula: corto(n.formula, 80), valor: n.value != null ? corto(n.value, 30) : undefined }; });
  }

  // Paneles inmovilizados que tapan media pantalla.
  function panelesExcesivos(hoja, direccion) {
    if (!direccion) return null;
    var p = String(direccion).replace(/^.*!/, "").replace(/\$/g, "").split(":");
    var a = /^([A-Z]+)?(\d+)?$/.exec(p[0]), b = /^([A-Z]+)?(\d+)?$/.exec(p[1] || p[0]);
    if (!a || !b) return null;
    var filas = a[2] && b[2] ? Number(b[2]) - Number(a[2]) + 1 : 0;
    var columnas = a[1] && b[1] ? colANumero(b[1]) - colANumero(a[1]) + 1 : 0;
    if (filas > 4 || columnas > 3) return { tipo: "paneles_inmovilizados", hoja: hoja, rango: p.join(":"), detalle: filas + " filas y " + columnas + " columnas inmovilizadas: tapan la pantalla al desplazarse" };
    return null;
  }

  // ---------- A1 → R1C1 (para el simulador de pruebas y el análisis fuera de Excel) ----------
  // En Excel se usa range.formulasR1C1; esto reproduce la notación relativa a la celda (fila, col), desde 1.
  var RE_REF = /(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![\w(!])|(\$?)([A-Z]{1,3}):(\$?)([A-Z]{1,3})(?![\w(!])|(\$?)(\d{1,7}):(\$?)(\d{1,7})(?![\w(!])/g;
  function parteR1C1(letra, abs, n, base) { return letra + (abs ? n : n === base ? "" : "[" + (n - base) + "]"); }
  function formulaAR1C1(formula, fila, col) {
    if (!esFormula(formula)) return formula;
    return formula.split('"').map(function (trozo, k) {
      if (k % 2 === 1) return trozo; // dentro de un texto
      return trozo.replace(RE_REF, function (m) {
        var a = arguments, off = a[a.length - 2], str = a[a.length - 1];
        if (off > 0 && /[A-Za-z0-9_.]/.test(str.charAt(off - 1))) return m;
        if (a[2]) {
          var c = colANumero(a[2]), r = Number(a[4]);
          if (c > 16384 || r < 1 || r > 1048576) return m;
          return parteR1C1("R", a[3], r, fila) + parteR1C1("C", a[1], c, col);
        }
        if (a[6]) return parteR1C1("C", a[5], colANumero(a[6]), col) + ":" + parteR1C1("C", a[7], colANumero(a[8]), col);
        return parteR1C1("R", a[9], Number(a[10]), fila) + ":" + parteR1C1("R", a[11], Number(a[12]), fila);
      });
    }).join('"');
  }
  function matrizR1C1(formulas, fila0, col0) {
    return (formulas || []).map(function (f, i) { return f.map(function (x, j) { return formulaAR1C1(x, fila0 + i, col0 + j); }); });
  }

  // ---------- Backlog ----------
  var COLUMNAS_BACKLOG = ["ID", "Tipo", "Categoría", "Hallazgo", "Acción", "Ubicación", "Severidad", "Impacto", "Esfuerzo", "Prioridad", "Criterio de aceptación", "Estado", "Evidencia", "Actualizado"];
  var CAMPOS = ["id", "tipo", "categoria", "hallazgo", "accion", "ubicacion", "severidad", "impacto", "esfuerzo", "prioridad", "criterio", "estado", "evidencia", "actualizado"];
  var ALIAS = { "id": "id", "tipo": "tipo", "categoria": "categoria", "hallazgo": "hallazgo", "accion": "accion", "ubicacion": "ubicacion", "severidad": "severidad", "impacto": "impacto", "esfuerzo": "esfuerzo", "prioridad": "prioridad", "criterio de aceptacion": "criterio", "criterio": "criterio", "estado": "estado", "evidencia": "evidencia", "actualizado": "actualizado" };
  var TIPOS = { corregir: "Corregir", mejorar: "Mejorar", rescatar: "Rescatar" };
  var PREFIJO = { Corregir: "C", Mejorar: "M", Rescatar: "R" };
  var ESTADOS = ["Pendiente", "En curso", "Hecho", "Revisar", "Descartado", "Vigente"];
  var SEVERIDADES = { alta: "Alta", media: "Media", baja: "Baja", mantener: "Mantener" };

  function normalizarEstado(e) {
    var t = sinTildes(e);
    if (/^(hecho|listo|completad|terminad|resuelt|ok)/.test(t)) return "Hecho";
    if (/^(en curso|en progreso|trabajando|en proceso)/.test(t)) return "En curso";
    if (/^(revisar|bloquead|fall|no cumple)/.test(t)) return "Revisar";
    if (/^(descartad|cancelad|no aplica)/.test(t)) return "Descartado";
    if (/^(vigente|mantener)/.test(t)) return "Vigente";
    if (/^pendiente/.test(t)) return "Pendiente";
    return null;
  }
  function entero13(v) { var n = Math.round(Number(v)); return n >= 1 && n <= 3 ? n : null; }

  // Matriz de la hoja Backlog → ítems. Busca la fila de encabezados en las 5 primeras filas.
  function leerBacklog(valores) {
    valores = valores || [];
    var fEnc = -1, mapa = {};
    for (var i = 0; i < Math.min(5, valores.length) && fEnc < 0; i++) {
      var m = {};
      valores[i].forEach(function (v, j) { var c = ALIAS[sinTildes(v)]; if (c && m[c] == null) m[c] = j; });
      if (m.id != null && m.estado != null) { fEnc = i; mapa = m; }
    }
    if (fEnc < 0) return { fila_encabezados: 0, columnas: {}, items: [] };
    var items = [];
    for (var r = fEnc + 1; r < valores.length; r++) {
      var id = String(valores[r][mapa.id] == null ? "" : valores[r][mapa.id]).trim();
      if (!/^[A-Z]{1,3}-\d+$/i.test(id)) continue;
      var it = { id: id.toUpperCase(), fila: r + 1 };
      CAMPOS.forEach(function (c) { if (c !== "id" && mapa[c] != null) it[c] = valores[r][mapa[c]]; });
      ["impacto", "esfuerzo", "prioridad"].forEach(function (c) { if (it[c] === "" || it[c] == null) delete it[c]; else if (!isNaN(Number(it[c]))) it[c] = Number(it[c]); });
      // Prioridad = impacto × (4 − esfuerzo); se recalcula si la celda está vacía o sin calcular (0).
      if (!it.prioridad && entero13(it.impacto) && entero13(it.esfuerzo)) it.prioridad = it.impacto * (4 - it.esfuerzo);
      items.push(it);
    }
    return { fila_encabezados: fEnc + 1, columnas: mapa, items: items };
  }

  function ordenarBacklog(items) {
    var ordenTipo = { Corregir: 0, Mejorar: 1, Rescatar: 2 };
    var ordenEstado = { "En curso": 0, Pendiente: 1, Revisar: 2, Hecho: 3, Descartado: 4, Vigente: 5 };
    function o(mapa, k) { return mapa[k] == null ? 3 : mapa[k]; }
    return items.slice().sort(function (a, b) {
      return o(ordenEstado, a.estado) - o(ordenEstado, b.estado) ||
        o(ordenTipo, a.tipo) - o(ordenTipo, b.tipo) ||
        (Number(b.prioridad) || 0) - (Number(a.prioridad) || 0) || String(a.id).localeCompare(String(b.id));
    });
  }

  // Resumen corto para el contexto de cada turno.
  function resumenBacklog(items) {
    if (!items || !items.length) return "";
    var porEstado = {};
    items.forEach(function (x) { var e = x.estado || "Pendiente"; porEstado[e] = (porEstado[e] || 0) + 1; });
    var partes = [items.length + " ítems"].concat(ESTADOS.filter(function (e) { return porEstado[e]; }).map(function (e) { return e + " " + porEstado[e]; }));
    var abiertos = ordenarBacklog(items.filter(function (x) { return x.tipo !== "Rescatar" && (x.estado === "Pendiente" || x.estado === "Revisar" || x.estado === "En curso" || !x.estado); }));
    var s = partes.join(" · ");
    if (abiertos.length) s += " · siguientes: " + abiertos.slice(0, 5).map(function (x) { return x.id + " [" + (x.estado || "Pendiente") + (x.prioridad != null ? ", P" + x.prioridad : "") + "] " + corto(x.hallazgo, 70); }).join("; ");
    return s;
  }

  // Valida y completa los ítems que propone el modelo.
  function normalizarItems(lista) {
    var errores = [], items = [];
    (Array.isArray(lista) ? lista : []).forEach(function (x, k) {
      x = x || {};
      var tipo = TIPOS[sinTildes(x.tipo)];
      if (!tipo) { errores.push("ítem " + (k + 1) + ": tipo debe ser Corregir, Mejorar o Rescatar"); return; }
      if (!String(x.hallazgo || "").trim()) { errores.push("ítem " + (k + 1) + ": falta hallazgo"); return; }
      var it = {
        tipo: tipo, categoria: corto(x.categoria || "", 40), hallazgo: String(x.hallazgo).trim(), accion: String(x.accion || "").trim(),
        ubicacion: String(x.ubicacion || "").trim(), severidad: SEVERIDADES[sinTildes(x.severidad)] || (tipo === "Rescatar" ? "Mantener" : "Media"),
        impacto: tipo === "Rescatar" ? null : entero13(x.impacto), esfuerzo: tipo === "Rescatar" ? null : entero13(x.esfuerzo),
        criterio: String(x.criterio || x.criterio_aceptacion || "").trim(), estado: tipo === "Rescatar" ? "Vigente" : "Pendiente",
      };
      if (tipo !== "Rescatar") {
        if (!it.accion) { errores.push("ítem " + (k + 1) + ": falta accion"); return; }
        if (!it.criterio) { errores.push("ítem " + (k + 1) + ": falta criterio (condición verificable leyendo celdas)"); return; }
        if (it.impacto == null) it.impacto = 2;
        if (it.esfuerzo == null) it.esfuerzo = 2;
      }
      items.push(it);
    });
    return { items: items, errores: errores };
  }

  function siguienteNumero(existentes, tipo) {
    var pre = PREFIJO[tipo] + "-", max = 0;
    (existentes || []).forEach(function (x) { if (String(x.id).indexOf(pre) === 0) max = Math.max(max, Number(String(x.id).slice(pre.length)) || 0); });
    return max + 1;
  }
  function idDe(tipo, n) { return PREFIJO[tipo] + "-" + (n < 10 ? "0" + n : String(n)); }

  function mapaPorDefecto() { var m = {}; CAMPOS.forEach(function (c, k) { m[c] = k; }); return m; }
  // Texto que Excel podría leer como fórmula o fecha («=SUM…», «-0.2…», «2026-12-04») se guarda como texto.
  function comoTexto(v) {
    var t = v == null ? "" : String(v);
    return /^[=+\-@]/.test(t) || /^\d{4}-\d{2}-\d{2}/.test(t) ? "'" + t : t;
  }
  // Fila lista para escribir en la hoja Backlog. 'mapa' (opcional) indica en qué columna
  // (índice desde 0) está cada campo cuando el usuario reordenó la hoja.
  function filaBacklog(it, filaExcel, ahora, mapa) {
    var m = mapa || {};
    if (!mapa) CAMPOS.forEach(function (c, k) { m[c] = k; });
    var ancho = 0; Object.keys(m).forEach(function (c) { ancho = Math.max(ancho, m[c] + 1); });
    var fila = []; for (var k = 0; k < ancho; k++) fila.push("");
    var ci = m.impacto != null ? numeroACol(m.impacto + 1) + filaExcel : null, ce = m.esfuerzo != null ? numeroACol(m.esfuerzo + 1) + filaExcel : null;
    var valores = {
      id: it.id, tipo: it.tipo, categoria: comoTexto(it.categoria), hallazgo: comoTexto(it.hallazgo), accion: comoTexto(it.accion), ubicacion: comoTexto(it.ubicacion), severidad: it.severidad || "",
      impacto: it.impacto == null ? "" : it.impacto, esfuerzo: it.esfuerzo == null ? "" : it.esfuerzo,
      prioridad: it.tipo === "Rescatar" || !ci || !ce ? "" : "=IF(AND(ISNUMBER(" + ci + "),ISNUMBER(" + ce + "))," + ci + "*(4-" + ce + "),\"\")",
      criterio: comoTexto(it.criterio), estado: it.estado, evidencia: "", actualizado: ahora ? "'" + ahora : "",
    };
    Object.keys(valores).forEach(function (c) { if (m[c] != null) fila[m[c]] = valores[c]; });
    return fila;
  }

  // Ítems del backlog que menciona un pedido como «implementa C-01 y C-03».
  function idsPedidos(texto) {
    var t = String(texto || "");
    // El atajo inicia escrituras. Las preguntas y pedidos mixtos pasan al chat con su contexto.
    if (!/^(?:por favor[, ]+)?(?:implementa|aplica|avanza|corrige|hazlo|resuelve|ejecuta|arregla)\b/i.test(t.trim()) ||
        /[?¿]|\b(?:sin|no|antes|excepto|salvo)\b/i.test(t)) return null;
    var ids = (t.toUpperCase().match(/\b[CMR]-\d{1,3}\b/g) || []).map(function (x) { var p = x.split("-"); return p[0] + "-" + (p[1].length < 2 ? "0" + p[1] : p[1]); });
    var unicos = ids.filter(function (x, i) { return ids.indexOf(x) === i; });
    return unicos.length ? unicos : null;
  }

  // ¿El pedido es revisar el modelo y armar el backlog? (se atiende con el rol revisor)
  function pideRevision(texto) {
    var t = sinTildes(texto);
    if (/\b[cmr]-\d/.test(t) || /sin modificar|no (lo )?modifiques|no toques|sin tocar/.test(t)) return false;
    return /\b(revis|audit)\w*\s+((a |de )?(este|el|mi|todo el|tu|nuestro)\s+)?(modelo|libro)\b/.test(t) ||
      /\b(arma|armar|genera|generar|crea|crear|haz|hacer|prepara|preparar|construye|construir|actualiza|actualizar|completa|completar)\b.{0,30}\bbacklog\b/.test(t);
  }

  // Avisos de sentido sobre una fórmula recién escrita. Miran solo números y la forma de la fórmula:
  // una referencia a una celda vacía (suele ser una fila corrida), una tasa escrita como entero dentro de
  // (1+x), una resta donde lo que se resta es más de 100 veces lo que queda y un sumando que pesa el 85 % o más. valorDe("B2") da el valor.
  var RE_REF_SIMPLE = /(^|[^A-Za-z0-9_.!'$:])\$?([A-Z]{1,3})\$?(\d+)(?![\w(!:])/g;
  function refsSimples(formula) {
    var out = [], vistos = {}, m, t = String(formula || "").replace(/"[^"]*"/g, " ");
    RE_REF_SIMPLE.lastIndex = 0;
    while ((m = RE_REF_SIMPLE.exec(t))) { var r = m[2] + m[3]; if (!vistos[r]) { vistos[r] = 1; out.push(r); } }
    return out;
  }
  function cifra(v) { return typeof v === "number" ? String(Math.round(v * 10000) / 10000) : String(v); }
  function avisosFormula(dir, formula, valorDe) {
    var out = [], t = String(formula || "").replace(/"[^"]*"/g, " "), m;
    if (!esFormula(t)) return out;
    var vacias = refsSimples(t).filter(function (r) { var v = valorDe(r); return v === "" || v === null || v === undefined; });
    if (vacias.length) out.push(dir + ": la fórmula usa " + vacias.slice(0, 4).join(", ") + (vacias.length > 1 ? ", que están vacías" : ", que está vacía") + ". Comprueba que cada referencia apunte al dato que quieres (o llénala si viene después).");
    var reTasa = /\(\s*1\s*([+-])\s*\$?([A-Z]{1,3})\$?(\d+)\s*\)/g;
    while ((m = reTasa.exec(t))) {
      var ref = m[2] + m[3], v = valorDe(ref);
      if (esNumero(v) && Math.abs(v) >= 1) out.push(dir + ": usas " + ref + " (= " + cifra(v) + ") como tasa dentro de (1" + m[1] + ref + "), un factor de " + cifra(m[1] === "+" ? 1 + v : 1 - v) + ". Si es un porcentaje, el dato debería valer " + cifra(v / 100) + " o la fórmula dividirlo entre 100.");
    }
    var reResta = /(^|[^A-Za-z0-9_.!'$:])\$?([A-Z]{1,3})\$?(\d+)\s*-\s*\$?([A-Z]{1,3})\$?(\d+)(?![\w(!:])/g;
    while ((m = reResta.exec(t))) {
      var a = m[2] + m[3], b = m[4] + m[5], va = valorDe(a), vb = valorDe(b);
      if (esNumero(va) && esNumero(vb) && va > 0 && vb > 100 * va) out.push(dir + ": a " + a + " (" + cifra(va) + ") le restas " + b + " (" + cifra(vb) + "), más de 100 veces mayor. Revisa si las dos cifras están en la misma escala.");
      reResta.lastIndex = m.index + m[1].length + m[2].length + m[3].length;
    }
    var peso = pesoDominante(t, valorDe);
    if (peso) out.push(dir + ": de lo que se suma, " + peso.ref + " (" + cifra(peso.valor) + ") aporta el " + peso.pct + " % (" + cifra(peso.total) + "). El resultado hereda casi toda la incertidumbre de ese dato: si es una estimación, dilo en la respuesta.");
    return out;
  }
  // Una suma y resta de referencias simples (=B1+B2-B3, =(B1+B2)-B3) donde un solo sumando positivo es el 85 %
  // o más de lo que se suma. Se descarta todo lo demás: funciones, constantes y paréntesis precedidos de un menos.
  function pesoDominante(t, valorDe) {
    var cuerpo = String(t).replace(/^\s*=/, "").replace(/\$/g, "").replace(/\s+/g, "");
    if (/-\(/.test(cuerpo)) return null;
    cuerpo = cuerpo.replace(/[()]/g, "");
    if (!/^[+-]?[A-Z]{1,3}\d+([+-][A-Z]{1,3}\d+)+$/.test(cuerpo)) return null;
    var terminos = cuerpo.match(/[+-]?[A-Z]{1,3}\d+/g), suma = [], total = 0;
    for (var i = 0; i < terminos.length; i++) {
      if (terminos[i].charAt(0) === "-") continue;
      var ref = terminos[i].replace(/^\+/, ""), v = valorDe(ref);
      if (!esNumero(v) || v <= 0) return null;
      suma.push({ ref: ref, valor: v }); total += v;
    }
    if (suma.length < 2 || !(total > 0)) return null;
    suma.sort(function (x, y) { return y.valor - x.valor; });
    var pct = suma[0].valor / total;
    if (pct < 0.85) return null;
    return { ref: suma[0].ref, valor: suma[0].valor, total: total, pct: Math.round(pct * 100) };
  }

  var api = {
    preparar: preparar, mapaHoja: mapaHoja, patronesFormulas: patronesFormulas, senales: senales, analizarFila: analizarFila,
    ejesTiempo: ejesTiempo, secciones: secciones, controles: controles, tablasConstantes: tablasConstantes, numerosFijos: numerosFijos,
    nombresRotos: nombresRotos, panelesExcesivos: panelesExcesivos,
    controlesTautologicos: controlesTautologicos, unidadesSospechosas: unidadesSospechosas, supuestosSinUso: supuestosSinUso, claseUnidad: claseUnidad, refsLibro: refsLibro,
    COLUMNAS_BACKLOG: COLUMNAS_BACKLOG, ESTADOS: ESTADOS, leerBacklog: leerBacklog, ordenarBacklog: ordenarBacklog, resumenBacklog: resumenBacklog,
    normalizarItems: normalizarItems, normalizarEstado: normalizarEstado, siguienteNumero: siguienteNumero, idDe: idDe, filaBacklog: filaBacklog,
    idsPedidos: idsPedidos, pideRevision: pideRevision, comoTexto: comoTexto, mapaPorDefecto: mapaPorDefecto, colANumero: colANumero, numeroACol: numeroACol, formulaAR1C1: formulaAR1C1, matrizR1C1: matrizR1C1,
    refsSimples: refsSimples, avisosFormula: avisosFormula, pesoDominante: pesoDominante,
  };
  root.GLMAnalisis = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

/* Excel simulado (en memoria) con la parte de la API de Office.js que usa el complemento.
   Sirve para las pruebas en Node y para la prueba completa del panel en un navegador.
   No calcula fórmulas: devuelve 0 como resultado, o un error si la fórmula lo provoca a propósito
   (contiene "#REF!", "/0" o una función inexistente). Sí traslada referencias relativas al copiar. */
(function (root) {
  "use strict";

  var MAX_FILAS = 1048576;
  var PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  function colANum(c) { var n = 0; for (var i = 0; i < c.length; i++) n = n * 26 + (c.charCodeAt(i) - 64); return n; }
  function numACol(n) { var s = ""; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function errorExcel(code, msg) { var e = new Error(msg); e.code = code; return e; }

  // "A1", "A1:C3", "A:N", "2:4" (sin hoja ni $).
  function parsear(dir, maxFila) {
    dir = String(dir).replace(/\$/g, "").toUpperCase();
    var i = dir.lastIndexOf("!"); if (i >= 0) dir = dir.slice(i + 1);
    var p = dir.split(":");
    function una(t, esFin) {
      var m = /^([A-Z]+)?(\d+)?$/.exec(t);
      if (!m || (!m[1] && !m[2])) throw errorExcel("InvalidArgument", "Dirección no válida: " + dir);
      return { c: m[1] ? colANum(m[1]) : (esFin ? 16384 : 1), r: m[2] ? Number(m[2]) : (esFin ? Math.max(maxFila || 1, 1) : 1) };
    }
    var a = una(p[0], false), b = una(p[1] || p[0], !!p[1] || !/\d/.test(p[0]));
    if (!p[1] && /\d/.test(p[0]) && /[A-Z]/.test(p[0])) b = { c: a.c, r: a.r };
    return { c0: Math.min(a.c, b.c), r0: Math.min(a.r, b.r), c1: Math.max(a.c, b.c), r1: Math.max(a.r, b.r) };
  }
  function direccion(c0, r0, c1, r1) {
    var a = numACol(c0) + r0;
    return c0 === c1 && r0 === r1 ? a : a + ":" + numACol(c1) + r1;
  }

  // Traslada referencias relativas como lo hace Excel al copiar una fórmula.
  function trasladar(formula, dc, dr) {
    if (typeof formula !== "string" || formula.charAt(0) !== "=") return formula;
    var partes = formula.split('"');
    for (var k = 0; k < partes.length; k += 2) {
      partes[k] = partes[k].replace(/(^|[^A-Za-z0-9_.$])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\dA-Za-z_(])/g, function (m, pre, d1, col, d2, fila) {
        var c = d1 ? col : numACol(colANum(col) + dc);
        var r = d2 ? fila : String(Number(fila) + dr);
        return pre + d1 + c + d2 + r;
      });
    }
    return partes.join('"');
  }

  // Texto con prefijo ' (o escrito en una celda con formato Texto «@»): se guarda con la marca y se lee sin ella.
  function mostrar(v) { return typeof v === "string" && v.charAt(0) === "'" ? v.slice(1) : v; }
  function analisis() { return root.GLMAnalisis || (typeof require === "function" ? require("../src/analisis.js") : null); }

  function valorDe(contenido) {
    if (typeof contenido !== "string" || contenido.charAt(0) !== "=") return contenido === undefined ? "" : contenido;
    if (/#REF!/.test(contenido)) return "#REF!";
    if (/\/0(?![\d.])/.test(contenido)) return "#DIV/0!";
    if (/NOEXISTE\(/i.test(contenido)) return "#NAME?";
    return 0;
  }

  function crearExcelFalso(inicial) {
    inicial = inicial || {};
    var libro = { hojas: [], activa: null, seleccion: null, nombres: [], tablas: [], escrituras: [], codigo: [], capturas: [] };

    function Hoja(nombre) {
      this.nombre = nombre; this.celdas = {}; this.formatos = {}; this.graficos = []; this.visibility = "Visible"; this.congelado = null;
      this.calc = {}; // resultados fijados para fórmulas del contenido inicial: { f: "=…", v: "REVISAR" }
      this.anchos = {}; this.altos = {}; // en puntos, como Office.js: columna (número) → pt; fila → pt
      this.estilos = {};                 // por celda: { bold, color, size, fill, halign, valign, wrap }
    }
    var ANCHO_ESTANDAR_PT = 48, ALTO_ESTANDAR_PT = 15; // 8.43 caracteres = 64 px = 48 pt (Calibri 11)
    Hoja.prototype.ancho = function (c) { return this.anchos[c] != null ? this.anchos[c] : ANCHO_ESTANDAR_PT; };
    Hoja.prototype.alto = function (r) { return this.altos[r] != null ? this.altos[r] : ALTO_ESTANDAR_PT; };
    Hoja.prototype.usado = function () {
      var c0 = Infinity, r0 = Infinity, c1 = 0, r1 = 0, hay = false;
      for (var k in this.celdas) {
        if (this.celdas[k] === "" || this.celdas[k] == null) continue;
        var p = parsear(k); hay = true;
        c0 = Math.min(c0, p.c0); r0 = Math.min(r0, p.r0); c1 = Math.max(c1, p.c0); r1 = Math.max(r1, p.r0);
      }
      return hay ? { c0: c0, r0: r0, c1: c1, r1: r1 } : null;
    };
    function buscarHoja(nombre) { for (var i = 0; i < libro.hojas.length; i++) if (libro.hojas[i].nombre === nombre) return libro.hojas[i]; return null; }
    function agregarHoja(nombre) {
      if (buscarHoja(nombre)) throw errorExcel("ItemAlreadyExists", "Ya existe una hoja llamada " + nombre);
      var h = new Hoja(nombre); libro.hojas.push(h); return h;
    }

    function matriz(filas, cols, fn) { var m = []; for (var i = 0; i < filas; i++) { var f = []; for (var j = 0; j < cols; j++) f.push(fn(i, j)); m.push(f); } return m; }

    // Formato de un rango: los estilos se guardan por celda y los anchos/altos por columna/fila, en puntos.
    function formatoRango(h, c0, r0, c1, r1) {
      function celdas(fn) { for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) fn(numACol(c) + r); }
      function estilo(k) { return h.estilos[k] || (h.estilos[k] = {}); }
      function prop(obj, nombre, clave) {
        Object.defineProperty(obj, nombre, {
          get: function () { var e = h.estilos[numACol(c0) + r0]; return e ? e[clave] : undefined; },
          set: function (v) { celdas(function (k) { estilo(k)[clave] = v; }); },
          enumerable: true, configurable: true,
        });
      }
      function uniforme(desde, hasta, valor) { var v = valor(desde); for (var x = desde + 1; x <= hasta; x++) if (valor(x) !== v) return null; return v; }
      var font = { set: function (o) { for (var k in o) font[k] = o[k]; } };
      prop(font, "bold", "bold"); prop(font, "italic", "italic"); prop(font, "color", "color"); prop(font, "size", "size"); prop(font, "name", "fuente");
      var fill = { clear: function () { celdas(function (k) { delete estilo(k).fill; }); } };
      prop(fill, "color", "fill");
      fill.load = function () { return fill; };
      var f = {
        font: font, fill: fill, load: function () { return f; },
        set: function (o) { for (var k in o) { if ((k === "font" || k === "fill") && o[k]) { for (var x in o[k]) f[k][x] = o[k][x]; } else f[k] = o[k]; } },
        // Autoajuste aproximado: el texto más largo de cada columna dentro del rango, en caracteres → puntos.
        autofitColumns: function () {
          for (var c = c0; c <= c1; c++) {
            var max = 0;
            for (var r = r0; r <= r1; r++) { var v = h.celdas[numACol(c) + r]; if (v != null && v !== "") max = Math.max(max, String(mostrar(valorDe(v))).length); }
            if (max) h.anchos[c] = Math.round(max * 7 + 5) * 0.75;
          }
        },
        autofitRows: function () {},
        borders: { getItem: function (lado) {
          var b = {};
          ["style", "color"].forEach(function (p) { Object.defineProperty(b, p, { get: function () { var e = h.estilos[numACol(c0) + r0]; return (e && e[lado + "." + p]) || ""; }, set: function (v) { celdas(function (k) { estilo(k)[lado + "." + p] = v; }); } }); });
          return b;
        } },
      };
      prop(f, "horizontalAlignment", "halign"); prop(f, "verticalAlignment", "valign"); prop(f, "wrapText", "wrap"); prop(f, "indentLevel", "sangria");
      Object.defineProperty(f, "columnWidth", {
        get: function () { return uniforme(c0, c1, function (c) { return h.ancho(c); }); },
        set: function (v) { for (var c = c0; c <= c1; c++) h.anchos[c] = Number(v); }, enumerable: true,
      });
      Object.defineProperty(f, "rowHeight", {
        get: function () { return uniforme(r0, r1, function (r) { return h.alto(r); }); },
        set: function (v) { for (var r = r0; r <= r1; r++) h.altos[r] = Number(v); }, enumerable: true,
      });
      return f;
    }

    function rango(h, c0, r0, c1, r1) {
      var filas = r1 - r0 + 1, cols = c1 - c0 + 1;
      function clave(i, j) { return numACol(c0 + j) + (r0 + i); }
      function asignar(m, destino, registrar) {
        if (!Array.isArray(m)) m = matriz(filas, cols, function () { return m; });
        if (m.length !== filas || !Array.isArray(m[0]) || m.some(function (f) { return f.length !== cols; })) {
          throw errorExcel("InvalidArgument", "El tamaño de la matriz no coincide con el rango " + direccion(c0, r0, c1, r1) + " (" + filas + "x" + cols + ")");
        }
        m.forEach(function (f, i) {
          f.forEach(function (v, j) {
            var k = clave(i, j);
            if (destino === h.celdas && typeof v === "string" && h.formatos[k] === "@" && v.charAt(0) !== "'") v = "'" + v;
            if (destino === h.celdas) delete h.calc[k];
            destino[k] = v;
          });
        });
        if (registrar) libro.escrituras.push({ hoja: h.nombre, dir: direccion(c0, r0, c1, r1), valores: m });
      }
      var fuente = {}, relleno = {};
      var r = {
        isNullObject: false, rowCount: filas, columnCount: cols,
        address: (/[^A-Za-z0-9_]/.test(h.nombre) ? "'" + h.nombre + "'" : h.nombre) + "!" + direccion(c0, r0, c1, r1),
        worksheet: { name: h.nombre, load: function () { return this; } },
        load: function () { return r; },
        get values() {
          return matriz(filas, cols, function (i, j) { var k = clave(i, j); return h.calc[k] !== undefined ? h.calc[k] : mostrar(valorDe(h.celdas[k])); });
        },
        set values(m) { asignar(m, h.celdas, true); },
        get formulas() { return matriz(filas, cols, function (i, j) { var v = h.celdas[clave(i, j)]; return v === undefined ? "" : mostrar(v); }); },
        set formulas(m) { asignar(m, h.celdas, true); },
        get formulasR1C1() {
          var AN = analisis();
          return matriz(filas, cols, function (i, j) { var v = h.celdas[clave(i, j)]; v = v === undefined ? "" : mostrar(v); return AN ? AN.formulaAR1C1(v, r0 + i, c0 + j) : v; });
        },
        get text() {
          return matriz(filas, cols, function (i, j) {
            var v = mostrar(valorDe(h.celdas[clave(i, j)])), t = String(v), a = h.anchos[c0 + j];
            return typeof v === "number" && a != null && t.length * 5.25 > a ? "####" : t;
          });
        },
        get numberFormat() { return matriz(filas, cols, function (i, j) { return h.formatos[clave(i, j)] || "General"; }); },
        set numberFormat(m) { asignar(m, h.formatos, false); },
        format: formatoRango(h, c0, r0, c1, r1),
        getColumn: function (j) { return rango(h, c0 + j, r0, c0 + j, r1); },
        getRow: function (i) { return rango(h, c0, r0 + i, c1, r0 + i); },
        columnHidden: false, rowHidden: false,
        get left() { var s = 0; for (var c = 1; c < c0; c++) s += h.ancho(c); return s; },
        get top() { var s = 0; for (var r = 1; r < r0; r++) s += h.alto(r); return s; },
        getMergedAreasOrNullObject: function () { return { isNullObject: true, load: function () { return this; } }; },
        getCell: function (i, j) { return rango(h, c0 + j, r0 + i, c0 + j, r0 + i); },
        getResizedRange: function (df, dc) { return rango(h, c0, r0, c1 + dc, r1 + df); },
        getOffsetRange: function (df, dc) { return rango(h, c0 + dc, r0 + df, c1 + dc, r1 + df); },
        copyFrom: function (src, tipo) {
          var s = src.__interno;
          var hs = s.h, alto = s.r1 - s.r0 + 1, ancho = s.c1 - s.c0 + 1;
          var copia = {};
          for (var i = 0; i < filas; i++) for (var j = 0; j < cols; j++) {
            var si = s.r0 + (i % alto), sj = s.c0 + (j % ancho);
            var k = numACol(sj) + si, destinoK = clave(i, j);
            copia[destinoK] = { v: hs.celdas[k], f: hs.formatos[k], dc: c0 + j - sj, dr: r0 + i - si };
          }
          Object.keys(copia).forEach(function (k) {
            var x = copia[k];
            if (tipo === "Formats") { h.formatos[k] = x.f; return; }
            delete h.calc[k];
            if (tipo === "Values") { h.celdas[k] = valorDe(x.v); return; }
            h.celdas[k] = trasladar(x.v, x.dc, x.dr);
            if (tipo !== "Formulas") h.formatos[k] = x.f;
          });
          libro.escrituras.push({ hoja: h.nombre, dir: direccion(c0, r0, c1, r1), copiaDe: src.address, tipo: tipo });
        },
        // Formato por celda, como Range.getCellProperties / setCellProperties. Sin relleno: color blanco y patrón None.
        getCellProperties: function () {
          return { value: matriz(filas, cols, function (i, j) {
            var e = h.estilos[clave(i, j)] || {};
            return { format: { fill: { color: e.fill || "#FFFFFF", pattern: e.fill ? "Solid" : "None" }, font: { bold: !!e.bold, color: e.color || "#000000", size: e.size || 11 },
              horizontalAlignment: e.halign || "General", wrapText: !!e.wrap } };
          }) };
        },
        setCellProperties: function (m) {
          m.forEach(function (f, i) { f.forEach(function (p, j) {
            var e = h.estilos[clave(i, j)] || (h.estilos[clave(i, j)] = {}), x = p.format || {};
            if (x.fill) e.fill = x.fill.color;
            if (x.font) { if ("bold" in x.font) e.bold = x.font.bold; if ("color" in x.font) e.color = x.font.color; if ("size" in x.font) e.size = x.font.size; }
            if ("horizontalAlignment" in x) e.halign = x.horizontalAlignment;
            if ("wrapText" in x) e.wrap = x.wrapText;
          }); });
        },
        clear: function () { for (var i = 0; i < filas; i++) for (var j = 0; j < cols; j++) delete h.celdas[clave(i, j)]; },
        // Celdas usadas dentro de este rango (como Range.getUsedRangeOrNullObject de Office.js).
        getUsedRangeOrNullObject: function () {
          var a = Infinity, b = Infinity, c = 0, d = 0;
          for (var i = 0; i < filas; i++) for (var j = 0; j < cols; j++) {
            var v = h.celdas[clave(i, j)];
            if (v === "" || v == null) continue;
            a = Math.min(a, c0 + j); b = Math.min(b, r0 + i); c = Math.max(c, c0 + j); d = Math.max(d, r0 + i);
          }
          return c ? rango(h, a, b, c, d) : { isNullObject: true, load: function () { return this; } };
        },
        // Imagen del rango (PNG de 1×1 en el simulador).
        getImage: function () { libro.capturas.push(h.nombre + "!" + direccion(c0, r0, c1, r1)); return { value: PNG_1X1 }; },
        select: function () { libro.seleccion = { h: h, dir: direccion(c0, r0, c1, r1) }; },
        __interno: { h: h, c0: c0, r0: r0, c1: c1, r1: r1 },
      };
      return r;
    }
    function rangoDir(h, dir) { var u = h.usado(); var p = parsear(dir, u ? u.r1 : 1); return rango(h, p.c0, p.r0, p.c1, p.r1); }

    function proxyHoja(h) {
      var px = {
        isNullObject: false, name: h.nombre, visibility: h.visibility,
        standardWidth: 8.43, standardHeight: ALTO_ESTANDAR_PT,
        load: function () { px.name = h.nombre; px.visibility = h.visibility; return px; },
        getRange: function (dir) { return dir ? rangoDir(h, dir) : rangoDir(h, "A1"); },
        // Índices desde 0, como Worksheet.getCell y Worksheet.getRangeByIndexes de Office.js.
        getCell: function (fila, col) { return rango(h, col + 1, fila + 1, col + 1, fila + 1); },
        getRangeByIndexes: function (fila, col, filas, cols) { return rango(h, col + 1, fila + 1, col + cols, fila + filas); },
        getUsedRange: function () { var u = h.usado(); return u ? rango(h, u.c0, u.r0, u.c1, u.r1) : rango(h, 1, 1, 1, 1); },
        getUsedRangeOrNullObject: function () { var u = h.usado(); return u ? rango(h, u.c0, u.r0, u.c1, u.r1) : { isNullObject: true, load: function () { return this; } }; },
        activate: function () { libro.activa = h; },
        delete: function () {
          if (libro.hojas.length === 1) throw errorExcel("InvalidOperation", "No se puede eliminar la única hoja");
          libro.hojas = libro.hojas.filter(function (x) { return x !== h; });
          if (libro.activa === h) libro.activa = libro.hojas[0];
        },
        findAllOrNullObject: function (texto) {
          var t = String(texto).toLowerCase(), dirs = [];
          Object.keys(h.celdas).sort().forEach(function (k) {
            var v = h.celdas[k];
            if (String(valorDe(v)).toLowerCase().indexOf(t) >= 0 || (typeof v === "string" && v.toLowerCase().indexOf(t) >= 0)) dirs.push(h.nombre + "!" + k);
          });
          return dirs.length ? { isNullObject: false, address: dirs.join(","), load: function () { return this; } } : { isNullObject: true, load: function () { return this; } };
        },
        freezePanes: {
          freezeAt: function (dir) { var p = parsear(String(dir.address || dir)); h.congelado = { filas: p.r1, cols: p.c1 }; },
          freezeRows: function (n) { h.congelado = { filas: n == null ? 1 : n, cols: 0 }; },
          freezeColumns: function (n) { h.congelado = { filas: 0, cols: n == null ? 1 : n }; },
          unfreeze: function () { h.congelado = null; },
          getLocationOrNullObject: function () {
            var c = h.congelado;
            if (!c || (!c.filas && !c.cols)) return { isNullObject: true, load: function () { return this; } };
            var dir = c.filas && c.cols ? "A1:" + numACol(c.cols) + c.filas : c.filas ? "1:" + c.filas : "A:" + numACol(c.cols);
            return { isNullObject: false, address: h.nombre + "!" + dir, load: function () { return this; } };
          },
        },
        tables: {
          get items() { return libro.tablas.filter(function (t) { return t.hoja === h; }).map(function (t) { return { name: t.nombre }; }); },
          load: function () { return this; },
          add: function (dir, conEncabezados) {
            var t = { nombre: "Tabla" + (libro.tablas.length + 1), hoja: h, dir: String(dir).replace(/^.*!/, ""), enc: conEncabezados !== false };
            libro.tablas.push(t);
            var o = { load: function () { o.name = t.nombre; return o; } };
            Object.defineProperty(o, "name", { get: function () { return t.nombre; }, set: function (v) { t.nombre = v; }, configurable: true });
            return o;
          },
        },
        charts: {
          get items() { return h.graficos.slice(); },
          load: function () { return this; },
          getItemOrNullObject: function (n) { return h.graficos.filter(function (g) { return g.name === n; })[0] || { isNullObject: true, load: function () { return this; } }; },
          // Como Excel: si los encabezados o las categorías son texto los separa; si son números, los toma como otra serie.
          add: function (tipo, datos, orden) {
            var n = 1; while (h.graficos.some(function (x) { return x.name === "Gráfico " + n; })) n++;
            function serie(nombre) {
              var s = { name: nombre || "", setValues: function (r) { s.valores = r.address; }, setXAxisValues: function (r) { s.categorias = r.address; },
                delete: function () { lista = lista.filter(function (x) { return x !== s; }); } };
              return s;
            }
            var lista = [];
            if (datos && datos.values) {
              var v = datos.values, porFilas = orden === "Rows", total = porFilas ? v.length : v[0].length;
              var cat = porFilas ? v[0] : v.map(function (f) { return f[0]; });
              var conCategorias = total > 1 && cat.slice(1).every(function (x) { return typeof x === "string"; });
              for (var k = conCategorias ? 1 : 0; k < total; k++) lista.push(serie(String(porFilas ? v[k][0] : v[0][k])));
            }
            var g = {
              name: "Gráfico " + n, chartType: tipo, title: {}, legend: {}, dataLabels: {}, axes: { valueAxis: {}, categoryAxis: {} }, load: function () { return g; },
              series: { load: function () { return this; }, get count() { return lista.length; }, get items() { return lista; }, getItemAt: function (k) { return lista[k]; }, add: function (x) { var s = serie(x); lista.push(s); return s; } },
              setPosition: function (a, z) {
                g.zona = [String(a.address || a), String((z && z.address) || z || a)].join(":");
                var p = parsear(g.zona), q = rango(h, p.c0, p.r0, p.c0, p.r0), c, r;
                g.left = q.left; g.top = q.top; g.width = 0; g.height = 0;
                for (c = p.c0; c <= p.c1; c++) g.width += h.ancho(c);
                for (r = p.r0; r <= p.r1; r++) g.height += h.alto(r);
              },
              getImage: function () { libro.capturas.push(h.nombre + "!" + g.name); return { value: PNG_1X1 }; },
              delete: function () { h.graficos = h.graficos.filter(function (x) { return x !== g; }); },
            };
            h.graficos.push(g);
            return g;
          },
        },
      };
      return px;
    }

    var worksheets = {
      get items() { return libro.hojas.map(proxyHoja); },
      load: function () { return this; },
      getItem: function (n) { var h = buscarHoja(n); if (!h) throw errorExcel("ItemNotFound", "No existe la hoja «" + n + "»"); return proxyHoja(h); },
      getItemOrNullObject: function (n) { var h = buscarHoja(n); return h ? proxyHoja(h) : { isNullObject: true, load: function () { return this; } }; },
      add: function (n) { return proxyHoja(agregarHoja(n || ("Hoja" + (libro.hojas.length + 1)))); },
      getActiveWorksheet: function () { return proxyHoja(libro.activa); },
    };

    var ctx = {
      sync: function () { return Promise.resolve(); },
      workbook: {
        worksheets: worksheets,
        get name() { return inicial.nombre || "Libro1.xlsx"; },
        load: function () { return this; },
        getSelectedRange: function () {
          // Con un gráfico seleccionado Excel falla al sincronizar; aquí, al cargar.
          if (libro.graficoSeleccionado) return { load: function () { throw errorExcel("InvalidSelection", "The current selection is invalid for this operation."); } };
          var s = libro.seleccion || { h: libro.activa, dir: "A1" };
          return rangoDir(s.h, s.dir);
        },
        names: {
          get items() { return libro.nombres.map(function (x) { return { name: x.name, formula: x.formula, type: x.type || "Range", value: x.value }; }); },
          load: function () { return this; },
          add: function (n, ref) { libro.nombres.push({ name: n, formula: "=" + String(ref.address || ref).replace(/^=/, ""), type: "Range" }); },
          getItem: function (n) {
            return { delete: function () { libro.nombres = libro.nombres.filter(function (x) { return x.name !== n; }); } };
          },
        },
        tables: {
          getItem: function (n) {
            var t = libro.tablas.filter(function (x) { return x.nombre === n; })[0];
            if (!t) throw errorExcel("ItemNotFound", "No existe la tabla " + n);
            var p = parsear(t.dir);
            return {
              getHeaderRowRange: function () { return rango(t.hoja, p.c0, p.r0, p.c1, p.r0); },
              getDataBodyRange: function () { return rango(t.hoja, p.c0, p.r0 + 1, p.c1, p.r1); },
            };
          },
        },
      },
    };

    // Contenido inicial: { Hoja: { A1: "x", B2: "=A1*2" } }
    var hojasIniciales = inicial.hojas || { Hoja1: {} };
    Object.keys(hojasIniciales).forEach(function (n) {
      var h = agregarHoja(n);
      Object.keys(hojasIniciales[n]).forEach(function (k) {
        var v = hojasIniciales[n][k];
        if (v && typeof v === "object" && "f" in v) { h.celdas[k] = v.f; h.calc[k] = v.v; } else h.celdas[k] = v;
      });
    });
    libro.activa = libro.hojas[0];
    (inicial.tablas || []).forEach(function (t) { libro.tablas.push({ nombre: t.nombre, hoja: buscarHoja(t.hoja), dir: t.dir, enc: true }); });
    (inicial.nombres || []).forEach(function (x) { libro.nombres.push(x); });
    Object.keys(inicial.congelado || {}).forEach(function (n) { var h = buscarHoja(n); if (h) h.congelado = inicial.congelado[n]; });
    if (inicial.seleccion) libro.seleccion = { h: buscarHoja(inicial.seleccion.hoja), dir: inicial.seleccion.dir };

    var Excel = {
      run: function (fn) { try { return Promise.resolve(fn(ctx)); } catch (e) { return Promise.reject(e); } },
      ChartType: { columnClustered: "ColumnClustered", line: "Line", pie: "Pie" },
      ChartSeriesBy: { auto: "Auto", columns: "Columns", rows: "Rows" },
    };
    return {
      Excel: Excel, ctx: ctx, libro: libro,
      celda: function (hoja, k) { var h = buscarHoja(hoja); return h ? h.celdas[k] : undefined; },
      formato: function (hoja, k) { var h = buscarHoja(hoja); return h ? h.formatos[k] : undefined; },
      hojas: function () { return libro.hojas.map(function (h) { return h.nombre; }); },
      congelado: function (hoja) { var h = buscarHoja(hoja); return h ? h.congelado : undefined; },
      // Ancho de una columna en puntos (como Office.js) y estilo de una celda.
      ancho: function (hoja, col) { var h = buscarHoja(hoja); return h ? h.ancho(colANum(col)) : undefined; },
      estilo: function (hoja, k) { var h = buscarHoja(hoja); return h ? (h.estilos[k] || {}) : undefined; },
    };
  }

  var api = { crearExcelFalso: crearExcelFalso, trasladar: trasladar };
  root.ExcelFalso = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

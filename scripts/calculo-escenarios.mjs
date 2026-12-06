// Intérprete acotado para comprobar resultados. Nunca evalúa código del modelo.
// Una función fuera de esta gramática es una limitación explícita, nunca un cero simulado.
export function calcular(x, hoja, celda, cambios = {}, pila = new Set()) {
  const clave = hoja + '!' + celda.replaceAll('$', '').toUpperCase();
  if (Object.hasOwn(cambios, clave)) return cambios[clave];
  if (pila.has(clave)) throw Error('Referencia circular: ' + clave);
  const h = x.libro.hojas.find(h => h.nombre.toUpperCase() === hoja.toUpperCase());
  if (!h) throw Error('#REF! hoja ' + hoja);
  const v = h.celdas[celda.replaceAll('$', '').toUpperCase()] ?? '';
  if (typeof v !== 'string' || !v.startsWith('=')) return typeof v === 'string' ? v.replace(/^'/, '') : v;
  const siguiente = new Set(pila).add(clave);
  return interpretar(v, (a, s = hoja) => calcular(x, s, a, cambios, siguiente));
}

export function interpretar(formula, resolver) {
  const texto = formula.replace(/^=/, '');
  const re = /\s*("(?:[^"]|"")*"|'(?:[^']|'')+'!\$?[A-Z]+\$?\d+|[\p{L}_][\p{L}\d_. ]*!\$?[A-Z]+\$?\d+|\$?[A-Z]+\$?\d+|(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?|[A-Z_][A-Z\d_.]*|<>|<=|>=|[()+*/^%,:<>=&-])/giyu;
  const tokens = []; let fin = 0, m;
  while ((m = re.exec(texto))) { tokens.push(m[1]); fin = re.lastIndex; }
  if (texto.slice(fin).trim()) throw Error('Fórmula no soportada: ' + formula);
  let i = 0;
  const exigir = t => { if (tokens[i++] !== t) throw Error('Sintaxis: ' + formula); };
  const referencia = t => {
    const partes = t.split('!');
    return { a: partes.at(-1).replaceAll('$', ''), s: partes.length > 1 ? partes[0].replace(/^'|'$/g, '').replaceAll("''", "'") : undefined };
  };
  function primario() {
    const t = tokens[i++];
    if (!t) throw Error('Fórmula incompleta');
    if (t === '(') { const n = expresion(); exigir(')'); return n; }
    if (t === '-' || t === '+') { const n = primario(); return () => (t === '-' ? -1 : 1) * n(); }
    if (t.startsWith('"')) return () => t.slice(1, -1).replaceAll('""', '"');
    if (/^\d|^\.\d/.test(t)) return () => Number(t);
    if (tokens[i] === '(') {
      i++; const args = [];
      if (tokens[i] !== ')') { do { args.push(expresion()); } while (tokens[i] === ',' && ++i); }
      exigir(')');
      return () => {
        const nombre = t.toUpperCase();
        if (nombre === 'IF') return args[0]() ? args[1]() : args[2]();
        if (nombre === 'IFERROR') { try { return args[0](); } catch { return args[1](); } }
        if (nombre === 'ISNUMBER') { try { return typeof args[0]() === 'number'; } catch { return false; } }
        const vs = args.flatMap(a => a());
        const ns = vs.filter(v => typeof v === 'number');
        if (nombre === 'SUM') return ns.reduce((a, b) => a + b, 0);
        if (nombre === 'ABS') return Math.abs(vs[0]);
        if (nombre === 'MAX') return Math.max(...ns);
        if (nombre === 'MIN') return Math.min(...ns);
        if (nombre === 'AVERAGE') return ns.reduce((a, b) => a + b, 0) / ns.length;
        if (nombre === 'ROUND') return Math.round(vs[0] * 10 ** vs[1]) / 10 ** vs[1];
        if (nombre === 'AND') return vs.every(Boolean);
        if (nombre === 'OR') return vs.some(Boolean);
        if (nombre === 'DATE') return (Date.UTC(vs[0], vs[1] - 1, vs[2]) - Date.UTC(1899, 11, 30)) / 86400000;
        throw Error('Función no soportada: ' + t);
      };
    }
    if (/^(TRUE|FALSE)$/i.test(t)) return () => /^TRUE$/i.test(t);
    if (/\d$/.test(t)) {
      const a = referencia(t);
      if (tokens[i] === ':') {
        i++; const b = referencia(tokens[i++]);
        const numeroCol = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
        const col = n => { let s = ''; while (n) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
        const [, c1, r1] = /^([A-Z]+)(\d+)$/i.exec(a.a);
        const [, c2, r2] = /^([A-Z]+)(\d+)$/i.exec(b.a);
        if ((r2 - r1 + 1) * (numeroCol(c2) - numeroCol(c1) + 1) > 10000) throw Error('Rango demasiado grande');
        return () => { const vs = []; for (let r = +r1; r <= +r2; r++) for (let c = numeroCol(c1); c <= numeroCol(c2); c++) vs.push(resolver(col(c) + r, a.s)); return vs; };
      }
      return () => resolver(a.a, a.s);
    }
    throw Error('Nombre no soportado: ' + t);
  }
  const prioridad = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
  function expresion(minimo = 0) {
    let izq = primario();
    while (tokens[i] === '%') { i++; const anterior = izq; izq = () => anterior() / 100; }
    while (prioridad[tokens[i]] >= minimo) {
      const op = tokens[i++], anterior = izq, der = expresion(prioridad[op] + 1);
      izq = () => {
        const a = anterior(), b = der();
        if (op === '+') return Number(a) + Number(b);
        if (op === '-') return a - b;
        if (op === '*') return a * b;
        if (op === '/') { if (Number(b) === 0) throw Error('#DIV/0!'); return a / b; }
        if (op === '^') return a ** b;
        if (op === '&') return String(a) + b;
        if (op === '=') return a === b;
        if (op === '<>') return a !== b;
        if (op === '<') return a < b;
        if (op === '>') return a > b;
        if (op === '<=') return a <= b;
        return a >= b;
      };
    }
    return izq;
  }
  const resultado = expresion();
  if (i !== tokens.length) throw Error('Sintaxis no soportada: ' + formula);
  const valor = resultado();
  if (typeof valor === 'number' && !Number.isFinite(valor)) throw Error('#NUM!');
  return valor;
}

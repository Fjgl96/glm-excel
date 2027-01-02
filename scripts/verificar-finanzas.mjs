// Cálculos independientes para contrastar resultados del banco. No abre Excel ni usa la red.
// node scripts/verificar-finanzas.mjs [resultados.json]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const ejemplo = {
  ventas: 1000, crecimiento: 0.08, margen: 0.20, depreciacion: 0.04, capex: 0.05,
  capitalTrabajo: 0.10, impuesto: 0.295, wacc: 0.11, g: 0.03, deuda: 300, acciones: 100,
};

function dcf(datos, { normalizar = false, medio = false } = {}) {
  const { crecimiento, margen, depreciacion, capex, capitalTrabajo, impuesto, wacc, g, deuda, acciones } = datos;
  let { ventas } = datos;
  if (wacc <= g || acciones <= 0) throw Error('Revisar WACC, crecimiento y acciones');
  const ajuste = medio ? 0.5 : 0;
  let vp = 0, primero, ultimo, operativo;
  for (let t = 1; t <= 5; t++) {
    const anterior = ventas;
    ventas *= 1 + crecimiento;
    const ebit = ventas * (margen - depreciacion);
    operativo = ebit - Math.max(0, ebit) * impuesto + ventas * (depreciacion - capex);
    ultimo = operativo - (ventas - anterior) * capitalTrabajo;
    if (t === 1) primero = ultimo;
    vp += ultimo / (1 + wacc) ** (t - ajuste);
  }
  // X-02 sustituye el crecimiento explícito por g en la inversión de capital de trabajo.
  const fcff = normalizar ? operativo - ventas * g * capitalTrabajo : ultimo;
  const terminal = fcff * (1 + g) / (wacc - g) / (1 + wacc) ** (5 - ajuste);
  const ev = vp + terminal;
  return { C25: primero, B33: ev, B36: (ev - deuda) / acciones, B37: terminal / ev };
}

function prestamo() {
  const tem = 1.12 ** (1 / 12) - 1;
  const cuota = 500000 * tem / (1 - (1 + tem) ** -36);
  let saldo = 500000, intereses = 0;
  for (let i = 0; i < 12; i++) {
    intereses += saldo * tem;
    saldo = saldo * (1 + tem) - cuota;
  }
  return { tem, cuota, intereses, saldo };
}

function sensibilidad(wacc, g, paso) {
  let invalidas = 0;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      if (wacc + i * paso <= g + j * paso + 1e-12) invalidas++;
    }
  }
  return { invalidas };
}

const beta = 0.8 * (1 + (1 - 0.295) * 0.5);
const ke = 0.045 + beta * 0.055 + 0.016;
const kd = 0.08 * (1 - 0.295);
const normal = dcf(ejemplo, { normalizar: true });
const medio = dcf(ejemplo, { medio: true });

export const referencias = {
  'X-01': dcf({ ...ejemplo, ventas: 2400, crecimiento: 0.06, margen: 0.18, depreciacion: 0.03,
    capex: 0.04, capitalTrabajo: 0.12, wacc: 0.12, deuda: 500, acciones: 50 }),
  'X-02': { B36: normal.B36, D44: normal.B36 },
  'X-03': { descuadre: 100 + 120 + 100 + 600 - 70 - 400 - 440, patrimonio: 440 },
  'X-05': prestamo(),
  'X-06': { beta, ke, kd, wacc: (ke + 0.5 * kd) / 1.5 },
  'X-07': { unidades: 180000 / (45 - 27), ventas: 45 * 180000 / (45 - 27), unidadesConPrecio50: 180000 / (50 - 27) },
  'X-08': { impactoVentas: 950 - 1000, impactoCostos: 600 - 620 },
  'X-13': { movimientos: 3, suma: 1250 - 380.5 + 12400 },
  'X-15': { B36: medio.B36, D44: medio.B36 },
  'X-18': sensibilidad(0.06, 0.05, 0.005),
};

function tolerancia(campo) {
  if (['tem', 'B37', 'ke', 'kd', 'wacc'].includes(campo)) return 0.00005;
  if (['movimientos', 'invalidas'].includes(campo)) return 0;
  return campo === 'beta' ? 0.0005 : 0.005001;
}

export function evaluar(datos) {
  return Object.entries(referencias).map(([id, valores]) => {
    if (!datos || !Object.hasOwn(datos, id)) return { id, estado: 'pendiente' };
    const fallas = Object.keys(valores).filter(campo => {
      const medido = datos[id]?.[campo];
      return !Number.isFinite(medido) || Math.abs(medido - valores[campo]) > tolerancia(campo);
    });
    return { id, estado: fallas.length ? 'revisar' : 'correcto', fallas };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.equal(dcf(ejemplo).B36.toFixed(2), '12.11');
  if (!process.argv[2]) console.log(JSON.stringify(referencias, null, 2));
  else {
    const datos = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''));
    for (const { id, estado, fallas } of evaluar(datos)) {
      console.log(id, estado, (fallas || []).join(', '));
      if (estado !== 'correcto') process.exitCode = 1;
    }
  }
}

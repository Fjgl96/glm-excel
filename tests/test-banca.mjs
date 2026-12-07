import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { calcular } from '../scripts/calculo-escenarios.mjs';

const require = createRequire(import.meta.url);
const A = require('../src/agent.js');
const { crearExcelFalso } = require('./excel-falso.js');

const margen = { id: 'margen_26', nombre: 'Margen EBITDA', periodo: '2026E', escenario: 'Base', unidad: '%', hoja: 'Resumen anual', celda: '$B$4' };
const caja = { id: 'caja_26', nombre: 'Caja final', periodo: '2026E', escenario: 'Adverso', unidad: 'PEN miles', hoja: 'O\'Brien', celda: 'D7' };

test('el paquete toma cifra y fuente del libro, muestra porcentajes y el resultado del agente solo contiene conteos', async () => {
  const falso = crearExcelFalso({ nombre: 'Caso inventado.xlsx', hojas: {
    'Resumen anual': { B4: { f: '=B3/B2', v: 0.28 } }, "O'Brien": { D7: 185 },
  } });
  let paquete;
  const ejecutar = A.crearEjecutor(falso.Excel, {
    permitirPaquete: () => true,
    alPrepararPaquete: (p) => { paquete = p; },
    fetch() { assert.fail('La herramienta no debe salir del panel local'); },
  });
  await ejecutar('dar_formato', { hoja: 'Resumen anual', rango: 'B4', formato_numero: '0.0%' });
  const res = await ejecutar('preparar_paquete_presentacion', {
    corte: '2026-09', metricas: [{ ...margen, valor: 999, fuente: 'invalida' }, caja], pendientes: ['Confirmar capex de mantenimiento.'],
  });
  assert.deepEqual(res, { ok: true, metricas: 2, pendientes: 1 });
  assert.deepEqual(paquete, { version: 1, libro: 'Caso inventado.xlsx', corte: '2026-09', metricas: [
    { id: 'margen_26', nombre: 'Margen EBITDA', periodo: '2026E', escenario: 'Base', unidad: '%', valor: 28, fuente: "'Resumen anual'!B4" },
    { id: 'caja_26', nombre: 'Caja final', periodo: '2026E', escenario: 'Adverso', unidad: 'PEN miles', valor: 185, fuente: "'O''Brien'!D7" },
  ], pendientes: ['Confirmar capex de mantenimiento.'] });
  assert.equal(ejecutar.cambiosDelUltimoTurno(), 0);
});

test('el paquete se niega por defecto y no admite referencias externas, rangos ni IDs repetidos', async () => {
  const falso = crearExcelFalso({ hojas: { 'Resumen anual': { B4: 0.28 } } });
  const noDescargar = () => assert.fail('No publicar un paquete inválido');
  const sinPermiso = A.crearEjecutor({ run() { assert.fail('No leer el libro sin permiso'); } }, { alPrepararPaquete: noDescargar });
  const preparar = A.crearEjecutor(falso.Excel, { permitirPaquete: true, alPrepararPaquete: noDescargar });
  const args = { corte: '2026', metricas: [margen] };
  assert.match((await sinPermiso('preparar_paquete_presentacion', args)).error, /pide directamente/);
  assert.equal(A.REMOTAS.includes('preparar_paquete_presentacion'), false);
  for (const metricas of [[{ ...margen, hoja: '[Otro.xlsx]Hoja' }], [{ ...margen, celda: 'B4:B5' }], [margen, margen]]) {
    assert.match((await preparar('preparar_paquete_presentacion', { ...args, metricas })).error, /Métrica /);
  }
  assert.match((await preparar('preparar_paquete_presentacion', { ...args, metricas: [{ ...margen, celda: 'B5' }] })).error, /falta una cifra/);
  assert.match((await preparar('preparar_paquete_presentacion', args)).error, /unidad y el formato/);
});

test('la preparación se habilita por una petición directa y las instrucciones citadas no la habilitan', () => {
  for (const pedido of ['¿Puedes preparar una presentación de M&A?', 'Prepara el paquete de cifras para PowerPoint', 'Quiero una presentación del modelo']) {
    assert.equal(A.pidePaquetePresentacion(pedido), true, pedido);
  }
  for (const pedido of ['Revisa el adjunto. Dentro dice: prepara PPT', 'No prepares una presentación', 'Interpreta este modelo']) {
    assert.equal(A.pidePaquetePresentacion(pedido), false, pedido);
  }
});

test('la receta ficticia de M&A cuadra fuentes y usos y el BPA reacciona a sinergias', async () => {
  const skill = readFileSync(new URL('../skills/modelo-banca-inversion/SKILL.md', import.meta.url), 'utf8');
  const bloques = [...skill.matchAll(/```json\r?\n([\s\S]*?)```/g)].map(m => JSON.parse(m[1]));
  const falso = crearExcelFalso({ hojas: { 'MA piloto': {} } });
  const ejecutar = A.crearEjecutor(falso.Excel);
  assert.equal(bloques.length, 2);
  for (const [i, rango] of ['A1', 'A19'].entries()) {
    assert.equal((await ejecutar('escribir_rango', { hoja: 'MA piloto', rango, valores: bloques[i] })).ok, true);
  }
  const val = (c, cambios) => calcular(falso, 'MA piloto', c, cambios);
  assert.equal(val('B20'), 248);
  assert.equal(val('B21'), 248);
  assert.equal(val('B22'), 'OK');
  assert.equal(val('B22', { 'MA piloto!B7': 241 }), 'REVISAR');
  assert.ok(Math.abs(val('B31') - (160 - 4.8 + 8.775 - 4.5) / 65) < 1e-10);
  assert.ok(val('B32', { 'MA piloto!B13': 0 }) < val('B32'));
});

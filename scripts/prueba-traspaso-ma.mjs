// Verifica el flujo de Excel a PowerPoint con libros sintéticos y los dos complementos reales.
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import A from '../src/agent.js';
import falso from '../tests/excel-falso.js';
import { loadEnv } from '../server.mjs';

const { values } = parseArgs({
  options: { ppt: { type: 'string' }, real: { type: 'boolean' }, env: { type: 'string' }, objetivo: { type: 'string' } },
});
const origenPpt = values.ppt ? pathToFileURL(resolve(values.ppt) + '/') : new URL('../../glm-ppt/', import.meta.url);
const { createHandler, getConfig, ORIGEN } = await import(new URL('server.mjs', origenPpt));
const { PERFILES } = await import(new URL('presentacion.mjs', origenPpt));
const { panelSimulado } = await import(new URL('tests/panel-falso.mjs', origenPpt));

const x = falso.crearExcelFalso({ nombre: 'Modelo sintético.xlsx', hojas: {
  'Caso base': { B4: { f: '=B3/B2', v: 0.24 }, C4: { f: '=C3/C2', v: 0.28 }, C7: 92 },
} });
let paquete;
const ejecutar = A.crearEjecutor(x.Excel, { permitirPaquete: true, alPrepararPaquete: p => { paquete = p; } });
await ejecutar('dar_formato', { hoja: 'Caso base', rango: 'B4:C4', formato_numero: '0.0%' });
const margen = { nombre: 'Margen operativo', escenario: 'Base', unidad: '%', hoja: 'Caso base' };
const res = await ejecutar('preparar_paquete_presentacion', { corte: '2026-11-30', metricas: [
  { ...margen, id: 'anterior', periodo: '2025 real', celda: 'B4' },
  { ...margen, id: 'actual', periodo: '2026 proyección', celda: 'C4' },
  { id: 'caja', nombre: 'Flujo de caja libre', periodo: '2026 proyección', escenario: 'Base', unidad: 'PEN millones', hoja: 'Caso base', celda: 'C7' },
], pendientes: ['Confirmar la base de capital de trabajo en el escenario adverso.'] });
assert.equal(res.ok, true, res.error);
assert.deepEqual(paquete.metricas.map(m => [m.valor, m.fuente]), [[24, "'Caso base'!B4"], [28, "'Caso base'!C4"], [92, "'Caso base'!C7"]]);

const simulada = { LLM_BASE_URL: 'https://proveedor.invalid/v1', LLM_MODEL: 'modelo-guion', LLM_API_KEY: 'clave-sintetica' };
if (values.real && !values.env) throw Error('Para GLM real indica el archivo de configuración con --env. La prueba solo usa datos sintéticos.');
const cfg = { ...getConfig(values.real ? loadEnv(values.env) : simulada), logsDir: '', logNivel: 'info' };
assert.ok(cfg.apiKey && cfg.baseUrl && cfg.model, 'El proveedor requiere URL, modelo y clave.');

const objetivos = values.objetivo ? [values.objetivo] : ['ma', 'estados'];
if (objetivos.some(id => !Object.hasOwn(PERFILES, id))) throw Error('Indica --objetivo ma o --objetivo estados.');
for (const objetivo of objetivos) {
  const guion = { diapositivas: Object.keys(PERFILES[objetivo].secciones).map((seccion, i) => ({
    seccion, titulo: 'El margen sostiene una revisión del escenario', lectura: 'La mejora requiere validación frente a caja.',
    riesgo: 'La conversión futura depende del capital de trabajo.', paso: 'Conciliar los impulsores con los estados.',
    evidencia: i === 0 ? ['anterior', 'actual'] : i === 1 ? ['caja'] : [],
  })) };
  const handler = createHandler(cfg, values.real ? fetch : async () => Response.json({ choices: [{ message: { content: JSON.stringify(guion) } }] }));
  const panel = panelSimulado({ presentacion: async body => {
    const req = Object.assign(Readable.from([body]), { method: 'POST', url: '/presentacion', headers: { host: new URL(ORIGEN).host, origin: ORIGEN } });
    let status, contenido;
    await handler(req, { writeHead(codigo) { status = codigo; }, end(texto) { contenido = texto; } });
    return new Response(contenido, { status });
  } });
  panel.el('modo').value = objetivo;
  panel.el('modo').onchange();
  panel.el('prompt').value = 'Prepara una discusión de comité sobre si avanzar. Usa el margen operativo y la caja del paquete. Explica un riesgo, un pendiente y la siguiente decisión.';
  panel.el('paquete').files = [new Blob([JSON.stringify(paquete)])];
  await panel.el('generate').onclick();
  assert.equal(panel.el('preview-deck').hidden, false, panel.el('status').textContent);
  assert.equal(panel.diapositivas.length, 0, 'El borrador espera la confirmación de inserción.');
  await panel.el('insert-deck').onclick();
  const texto = panel.diapositivas.flat().join('\n');
  assert.ok(panel.diapositivas.length >= 7, 'Cinco páginas narrativas, fuentes y pendientes.');
  assert.match(texto, /'Caso base'![BC][47]/, 'La cifra debe llegar con la fuente del libro.');
  assert.match(texto, /(?:24 %|28 %|92 PEN millones)/);
  assert.match(texto, /Confirmar la base de capital de trabajo/);
  console.log(`${objetivo}: ${panel.diapositivas.length} diapositivas editables, fuentes y revisión verificadas (${cfg.model}).`);
}

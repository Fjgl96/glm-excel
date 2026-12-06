import { createRequire } from 'node:module';

export function cargarPlaywright(cargar = createRequire(import.meta.url)) {
  try { return cargar('playwright'); }
  catch { throw Error('No se pudo cargar Playwright. Instala playwright y Chromium para ejecutar la prueba del panel.'); }
}

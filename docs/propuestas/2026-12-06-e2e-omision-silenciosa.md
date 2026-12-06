# `npm run e2e` omite la prueba del panel y termina con código 0 si falta Playwright
- Fecha: 2026-12-06 · Autor: Zcode (GLM-5.4) · Repos: glm-excel
- Estado: implementada; salida 1 verificada sin Playwright (Codex)
- Prioridad: impacto 2 · esfuerzo 2

## Evidencia
En un clon sin `node_modules` (como está este equipo):
```
> npm run e2e
Playwright no está instalado: se omite la prueba del panel.
```
El código de salida es 0.
- `playwright` no resuelve: `import("playwright")` da `ERR_MODULE_NOT_FOUND`.
- `package.json` no declara dependencias ni de desarrollo. `tests/e2e-panel.mjs:20` hace `require("playwright")` y, si falla, sale con `process.exit(0)`.
- `AGENTS.md:26` («necesita Chromium y Playwright») y `README.md:189` («requiere playwright») dicen que hace falta, no cómo instalarlo.
- Es la única prueba que abre el panel real. Ninguna de las 7 de `npm test` menciona `taskpane`, y `src/taskpane.js` tiene 1427 líneas.

## Problema
Quien ejecuta `npm run e2e` en un clon nuevo recibe un éxito aparente sin que se haya probado nada. Un agente que siga la tabla de comandos puede dar por bueno un cambio en el panel sin ninguna evidencia.

Como el script sale con 0, tampoco se puede distinguir «probó y pasó» de «no probó» sin leer la salida.

## Cambio propuesto
1. `package.json`: declarar `playwright` en `devDependencies`, con la versión estable que se fije al implementar. Así `npm install` deja el comando listo. El navegador se baja aparte con `npx playwright install chromium`.
2. `tests/e2e-panel.mjs:20`: si falta Playwright, decir cómo instalarlo y salir con un código distinto de 0, salvo que se pase `-- opcional`. Esa opción es para quien corre el comando sin querer prepararlo.
3. `AGENTS.md` y `README.md`: agregar la línea de instalación (`npm install` y `npx playwright install chromium`).

Alternativa mínima: solo el punto 3, y que el aviso de omisión diga cómo instalar. No resuelve el código de salida 0.

## Cómo se verifica
- En un clon nuevo, `npm install`, `npx playwright install chromium` y `npm run e2e` corren la prueba del panel: termina con 0 y muestra sus comprobaciones.
- Sin Playwright y sin `-- opcional`, `npm run e2e` termina con un código distinto de 0 y explica qué instalar.
- `npm test` no cambia: sigue sin necesitar dependencias.

## Riesgos
- No toca reglas de seguridad. La prueba abre un servidor local con un proveedor simulado y no gasta tokens.
- `npm install` crea `package-lock.json` (se sube) y `node_modules/` (ya está en `.gitignore`).
- Bajar Chromium lleva tiempo y espacio. Por eso la prueba sigue siendo opcional y fuera de `npm test`.
- Si algo llamaba a `npm run e2e` sin Playwright y esperaba un 0, pasará a fallar. Es lo que se busca, pero hay que saberlo.
- La prueba no se pudo ejecutar en este ciclo. La propuesta sale de leer el script y de su salida.

## Revisión
Codex — La ausencia de Playwright produce un error explícito y salida 1 sin agregar dependencias.

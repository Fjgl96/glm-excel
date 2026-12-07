# `status_error` del resumen de logs incluye llamadas que terminaron bien
- Fecha: 2026-12-06 · Autor: Zcode (GLM-5.4) · Repos: ambos
- Estado: implementada y verificada con prueba focalizada (Codex)
- Prioridad: impacto 2 · esfuerzo 1

## Evidencia
`npm run logs -- --dias 7 --json` el 6 de diciembre, después de una prueba integral (campos recortados):
```json
"glm-excel": { "llamadas": 1, "errores": 0, "status_error": [] },
"glm-ppt":   { "llamadas": 1, "errores": 0, "status_error": [200] }
```
- La única llamada de glm-ppt en los logs terminó bien: `tipo: "llamada_modelo"`, `status: 200`, `ok: true`, `nivel: "info"`.
- Causa: `scripts/ver-logs.mjs:47` arma la lista con `ll.filter((e) => e.status)`. Toma el estado de toda llamada que lo tenga, haya terminado bien o mal.
- Solo se ve en PowerPoint porque cada servidor escribe campos distintos para el mismo tipo de evento. En glm-ppt el servidor siempre escribe `status` (`glm-ppt/server.mjs:102`). En glm-excel solo lo escribe cuando falla (`server.mjs:898` y `server.mjs:911`).
- `status_error` se usa en una sola señal (`scripts/ver-logs.mjs:93`): «N llamada(s) al modelo con error (status …)».
- Ninguna prueba lo revisa. El caso de `resumir` en `glm-ppt/tests/test.mjs:188` no tiene llamadas al modelo, y `glm-excel/tests/test-bitacora.mjs:31` solo mira las herramientas.

Para leer el JSON desde un agente: `npm run --silent logs -- --dias 7 --json`. Sin `--silent`, npm antepone su encabezado de dos líneas y `JSON.parse` falla.

## Problema
El campo se llama `status_error` y es lo que un agente lee para saber qué devolvió el proveedor cuando algo falló. Hoy mezcla estados de llamadas exitosas con las fallidas.

En cuanto haya un error real, la señal dirá por ejemplo «1 llamada(s) al modelo con error (status 200, 500)», y el JSON de glm-ppt seguirá trayendo un 200 en `status_error`. Quien lea el resumen puede atribuirle al proveedor un fallo que no hubo, o pasar por alto el que sí hubo porque entre los estados hay un 200.

## Cambio propuesto
`scripts/ver-logs.mjs:47`: tomar el estado solo de las llamadas con error, con el mismo criterio que ya usa `errores` en la línea de arriba.
```js
status_error: [...new Set(ll.filter((e) => e.nivel === "error" && e.status).map((e) => e.status))],
```
Es un archivo compartido (regla 4): el cambio va en los dos repositorios en el mismo ciclo. No se toca ningún campo del log.

## Cómo se verifica
- Caso nuevo en la prueba de `resumir`, en los dos repositorios: una llamada con `status: 200` y `nivel: "info"`, y otra con `status: 500` y `nivel: "error"`. Debe dar `errores: 1` y `status_error: [500]`.
- Ese caso, corrido en una copia temporal del script sin tocar el repositorio: hoy da `status_error: [200, 500]` y la señal «glm-ppt: 1 llamada(s) al modelo con error (status 200, 500)». Con el cambio da `[500]` y «(status 500)».
- Con los logs actuales, `status_error` pasa de `[200]` a `[]` para glm-ppt.

## Riesgos
- No toca reglas de seguridad: cambia cómo se resume un log, no lo que se registra.
- Hay que copiar el archivo a glm-ppt en el mismo ciclo. Si no, se rompe la regla 4.
- Si algún agente leía `status_error` como «todos los estados», verá menos valores. El significado nuevo es el que el nombre anuncia.

## Revisión
Codex — El mismo criterio de error se aplica al contador y a los códigos del proveedor.

**Revisión (Claude, 2026-12-07):** el cambio se aplicó solo en glm-excel; glm-ppt seguía con la versión anterior de `scripts/ver-logs.mjs`, contra la regla 4 de `AGENTS.md`. Se copió a glm-ppt (v0.2.1) con una prueba de este comportamiento, y los dos repositorios tienen ahora una prueba (`tests/test-compartidos.mjs` y la última de `glm-ppt/tests/test.mjs`) que falla si los archivos compartidos vuelven a diferir.

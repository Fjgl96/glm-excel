# El resumen de logs cuenta como «avisos» los bloqueos que provoca la propia prueba integral
- Fecha: 2026-12-06 · Autor: Zcode (GLM-5.4) · Repos: ambos
- Estado: implementada y verificada con prueba focalizada (Codex)
- Prioridad: impacto 1 · esfuerzo 1

## Evidencia
Después de `npm run prueba-integral` (24 comprobaciones: 23 `ok` y 1 `omitida`), `npm run logs -- --dias 7 --json` da (campos recortados):
```json
"apps": {
  "glm-excel": { "eventos": 27, "errores": 0, "avisos": 1 },
  "glm-ppt":   { "eventos": 3,  "errores": 0, "avisos": 1 }
},
"errores": [],
"senales": []
```
- El único aviso de cada aplicación es su evento `bloqueado`, con `nivel: "aviso"` y `de_prueba: true`. Es el bloqueo que la prueba integral provoca a propósito, y su comprobación quedó en `ok` («Bloquea otras páginas (regla de origen) → HTTP 403»).
- En `scripts/ver-logs.mjs`, la lista de errores y avisos (línea 83) y la señal de bloqueos (línea 101) excluyen los eventos con `de_prueba`. Los contadores por aplicación (líneas 34 y 35) no.

Para leer el JSON desde un agente: `npm run --silent logs -- --dias 7 --json`. Sin `--silent`, npm antepone su encabezado de dos líneas y `JSON.parse` falla.

## Problema
El paso 1 del ciclo es correr la prueba integral y después el resumen de logs. Hecho así, la tabla de aplicaciones muestra «Avisos: 1» en las dos filas aunque todo haya salido bien, y la sección «Últimos errores y avisos» queda vacía.

Una persona o un agente que lea solo la tabla puede ponerse a buscar un aviso que no existe. Y si se acostumbra a ignorar esa columna, dejará de mirarla cuando haya un aviso de verdad.

## Cambio propuesto
`scripts/ver-logs.mjs`, en los contadores de `resumir` (líneas 32 a 36): que `errores` y `avisos` cuenten solo lo que no sea de prueba, como ya hacen las señales, y agregar un contador `de_prueba` por aplicación para que lo que la prueba provocó siga a la vista.
```js
const a = (r.apps[e.app] ||= { eventos: 0, sesiones: new Set(), versiones: new Set(), errores: 0, avisos: 0, de_prueba: 0 });
a.eventos++; a.sesiones.add(e.sesion); a.versiones.add(e.version);
if (e.de_prueba) a.de_prueba++;
else if (e.nivel === "error") a.errores++;
else if (e.nivel === "aviso") a.avisos++;
```
Y una columna «De prueba» en la tabla de aplicaciones de `texto()` (línea 114).

Es un archivo compartido (regla 4): el cambio va en los dos repositorios en el mismo ciclo.

Alternativa mínima: solo excluir `de_prueba` de los dos contadores, sin agregar la columna.

## Cómo se verifica
- Caso nuevo en la prueba de `resumir`, en los dos repositorios: un evento `bloqueado` con `de_prueba: true` y `nivel: "aviso"`, y otro igual sin `de_prueba`. Debe dar `avisos: 1` y `de_prueba: 1`.
- Ese caso, corrido en una copia temporal del script sin tocar el repositorio: hoy da `avisos: 2`. Con el cambio da `avisos: 1` y `de_prueba: 1`, y la lista de errores y avisos sigue teniendo 1.
- Con los logs actuales, «Avisos» pasa de 1 a 0 en las dos aplicaciones, y la tabla de texto muestra «De prueba: 1».
- Lo que no debe cambiar: un bloqueo real (sin `de_prueba`) sigue contando como aviso, sigue en «Últimos errores y avisos» y sigue generando su señal.

## Riesgos
- No toca reglas de seguridad: la regla de origen no cambia, solo cómo se cuenta en el resumen lo que la prueba provocó.
- Hay que copiar el archivo a glm-ppt en el mismo ciclo (regla 4).
- `avisos` pasa a significar «avisos que no provocó la prueba». Es un cambio de significado en el JSON del resumen, y conviene anotarlo en el encabezado de `ver-logs.mjs`.

## Revisión
Codex — El resumen conserva los bloqueos intencionales en un contador propio.

**Revisión (Claude, 2026-12-07):** el cambio se aplicó solo en glm-excel; glm-ppt seguía con la versión anterior de `scripts/ver-logs.mjs`, contra la regla 4 de `AGENTS.md`. Se copió a glm-ppt (v0.2.1) con una prueba de este comportamiento, y los dos repositorios tienen ahora una prueba (`tests/test-compartidos.mjs` y la última de `glm-ppt/tests/test.mjs`) que falla si los archivos compartidos vuelven a diferir.

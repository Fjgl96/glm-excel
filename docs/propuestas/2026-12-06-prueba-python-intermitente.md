# La prueba de Python compite contra el arranque del intérprete con un límite de 2 segundos
- Fecha: 2026-12-06 · Autor: Zcode (GLM-5.4) · Repos: glm-excel
- Estado: implementada y verificada: npm test 106/106 (Codex)
- Prioridad: impacto 2 · esfuerzo 1

## Evidencia
- 8 corridas completas de `npm test` en este equipo. La prueba «Python: error con la línea que falló, límite de tiempo, ocupado y sin la key» (`tests/test-v06.mjs:185`) falló en 1, en la aserción de la línea 198, con el error textual del servidor: `Se cortó a los 2 s (límite de tiempo). Divide el trabajo o usa menos datos.`
- El script que se cortó es trivial: `import os` y un `print` de tres valores. La prueba levanta ese servidor con `pythonTimeout: 2` (línea 186).
- El servidor imprime el tiempo de cada ejecución («Python NNNN · X s»). Para los dos scripts triviales de esa prueba, en las 8 corridas: 16 ejecuciones; 15 terminaron a tiempo, entre 0.8 y 1.9 s (mediana 1.3 s), y 1 se cortó a los 3.7 s.
- La primera ejecución de Python tardó 10.6 s en la primera corrida (en frío). En las otras 7, entre 1.3 y 2.0 s.
- `node --test` corre los 7 archivos de prueba en paralelo, así que esas ejecuciones compiten por el procesador con el resto de la suite.

## Problema
La prueba usa un solo servidor con 2 segundos de límite para cuatro comprobaciones distintas, y dos no tienen nada que ver con el límite: que el error cite la línea que falló y que la key no llegue a Python. Esas dos solo pasan si el intérprete arranca y termina en menos de 2 segundos, y en este equipo el arranque típico ya se lleva 1.3.

El resultado es una suite que falla de vez en cuando sin que nadie haya cambiado nada. Va contra la regla 1 («deben pasar siempre») y invita a repetir la corrida cuando sale roja, que es justo cuando no hay que hacerlo. Todo esto se midió en Windows; en otros sistemas no lo medí.

## Cambio propuesto
Solo `tests/test-v06.mjs`, dentro de la misma prueba y sin quitar aserciones:
1. Un servidor con el tiempo límite normal para las dos comprobaciones que no dependen del límite (líneas 192 a 200): el error con la línea que falló, y la key y el directorio de trabajo.
2. Otro servidor con `pythonTimeout: 2` para las que sí (líneas 202 a 208): «una ejecución a la vez» y el corte por tiempo. Estas no dependen de la velocidad de arranque. La marca de ocupado se pone al recibir el pedido (`server.mjs:701` y `server.mjs:702`), y `time.sleep(4)` se corta a los 2 s con el arranque rápido o lento.

Alternativa mínima: subir `pythonTimeout` a 8 y cambiar `time.sleep(4)` por `time.sleep(20)`. La prueba tarda unos 6 segundos más.

## Cómo se verifica
- La prueba sigue con sus 12 aserciones: 4 del error, 3 de la key y el directorio de trabajo, 1 del 409, 2 del corte por tiempo y 2 de los rechazos de entrada.
- La suite completa, 10 corridas seguidas en este equipo: 0 fallas de esta prueba. Hoy falla en 1 de 8.
- En la salida, la única ejecución de esa prueba que termina con «Se cortó» es la de `time.sleep(4)`.

## Riesgos
- Toca una prueba que cubre una regla de seguridad (la key no llega a Python). El cambio no modifica esa regla ni sus aserciones, solo qué servidor atiende cada pedido. Por eso queda en «propuesta» y no se implementó sin revisión humana.
- Levantar un segundo servidor en la prueba agrega milisegundos.
- No cambia `server.mjs` ni `python/runner.py`.
- El arranque lento de Python (10.6 s en frío) es otro tema. El límite por defecto es de 60 s (`PYTHON_TIMEOUT`), así que no corta trabajo real.

## Revisión
Codex — Se conservan las aserciones sobre secretos, directorio, concurrencia y límite. El servidor de tiempo corto atiende únicamente las comprobaciones temporales.

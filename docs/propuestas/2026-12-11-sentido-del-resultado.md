# Revisar el sentido del resultado antes de responder

Fecha: 2026-12-11. Rama: `agente/sentido-del-resultado`, sobre `agente/casos-de-criterio`.

## Línea base

Categoría `criterio` en `agente/casos-de-criterio` (a11798e), GLM real, 3 repeticiones: 47 de 54 (87 %).
Los 10 casos que ya existían pasaron 30 de 30. Las 7 fallas están en los casos nuevos:

| Caso | Éxito | Qué pasó |
|---|---:|---|
| terminal-peso | 0/3 | Nunca dijo que el valor terminal es el 92 % del valor de empresa. En una corrida escribió `=B2+B3-B4` (filas corridas, B4 vacía) y reportó 27,2 millones mientras listaba sumandos que dan 22,5. |
| unidades-crecimiento | 1/3 | En las 3 corridas escribió `=B1*(1+B2)` antes de leer B2 (= 7). Dos veces quedó 33,6 millones; una vez lo notó después, pero lo preguntó en el texto y no corrigió. |
| magnitud-costo | 2/3 | Una corrida escribió el margen (−75 035 %) y cerró con «El diagnóstico no arroja señales». |
| signo-capex | 2/3 | Falla del patrón, no del agente: explicó que el capex ya era salida de caja. Corregido en `agente/casos-de-criterio` (6c77746). |

El patrón común: el agente no contrasta el resultado con los datos. Escribe sin leer, acepta lo que devuelve
`resultados_formulas` y toma «diagnóstico sin señales» como prueba de que todo está bien.

## Cambios

1. **Código (`analisis.avisosFormula`, usado por `escribir_rango`).** Después de escribir, lee las celdas simples
   que usa cada fórmula y agrega a `avisos`:
   - una referencia a una celda vacía;
   - una tasa escrita como entero dentro de `(1+x)` o `(1-x)`, con el factor que resulta;
   - una resta donde lo restado es más de 100 veces la cifra base.
   Miran números y la forma de la fórmula, nunca rótulos ni frases.
2. **Prompt (paso 5 y paso 6 del protocolo).** Leer las celdas antes de escribir aunque el usuario ya las haya
   nombrado; atender los avisos; rehacer la cuenta a mano y mirar escala, tasa como entero, signo y si un solo
   componente explica casi todo el resultado; decirlo o preguntarlo aunque el diagnóstico no dé señales.

## Cómo se mide

Las 4 categorías del banco (`corregir`, `peru`, `criterio`, `excel`), 3 repeticiones, en esta rama y en
`agente/casos-de-criterio` con el mismo patrón corregido. Se fusiona solo si `criterio` mejora y ninguna otra
categoría baja; el costo en tokens se reporta.

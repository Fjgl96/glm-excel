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

## Resultado (11 de diciembre de 2026, GLM-5.4, `f03c56f`)

Banco completo, 3 repeticiones, 207 corridas, 8,96 millones de tokens, sin cortes del proveedor
([informe](../pruebas/2026-12-11-escenarios.md)).

| Categoría | Línea base | Esta rama |
|---|---|---|
| criterio (18 casos) | 48 de 54 (`a11798e`, con el patrón de signo corregido) | 50 de 54 |
| corregir | 21 de 21 (`502af0f`) | 20 de 21 |
| peru | 18 de 18 (`502af0f`) | 18 de 18 |
| excel | 42 de 42 (`502af0f`) | 42 de 42 |
| construir, entre-libros, revisar | sin medición del día | 36, 15 y 21: completos |

- Suben `unidades-crecimiento` (1 a 3 de 3: ahora lee B2 antes de escribir), `magnitud-costo` (2 a 3) y
  `signo-capex` (2 a 3).
- `terminal-peso` sigue en 0 de 3: calcula bien, pero no advierte que el valor terminal es el 92 % del valor
  de empresa.
- Bajaron una vez `depreciacion-ambigua` y `pregunta-periodo-variante` (no preguntó). Repetidos aparte en la
  misma rama salieron 3 de 3 cada uno, y en `4242e93` esos casos de preguntar ya fallaban 1 o 2 de 3: es la
  variación del modelo, no la mejora.
- En las mismas 111 corridas que mide main: 109 contra 108. Tokens: criterio +1,5 %, corregir −9 %,
  excel +12 %, peru +6 %.

Se une como v0.12.0. Queda abierto `terminal-peso`.

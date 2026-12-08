# Trece casos del banco usan 0,25 como importe
- Fecha: 2026-12-07 · Autor: Claude (Opus 5.5) · Repos: glm-excel
- Estado: implementada en `agente/corregir-banco` (Claude), sin unir
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
- 17 archivos de `tests/escenarios/` comparten la plantilla B1 = 120, B2 = 0,25, B3 = 8: 13 de los 52 casos base y 4 variantes.
- En 13 de esos archivos, la etiqueta y la fórmula esperada dicen que 0,25 es un importe. Son Pasivo, Cobros, Inventario, Ventas a crédito, Depósito CTS noviembre, Depreciación, Bonificación extraordinaria, Costo y Compras.
- En la última corrida completa (`2cbca11`, 153 corridas), 7 de las 8 fallas por fórmula equivocada fueron en casos con esta plantilla: `margen` 3, `gratificacion` 3 y `cobranza` 1.
- En la medición de la v0.10.1 (2026-12-07), el modelo preguntó con la tarjeta si 0,25 era tasa o importe en `gratificacion`, `cts` y `depreciacion`. El arnés contestó «Decide según el pedido». En `gratificacion` y su variante siguió la guía de Perú, que la da como tasa, y pasó 1 de 6 veces.

## Problema
Con 0,25 al lado de 120, el caso no mide si el modelo suma bien. Mide si adivina la unidad que tenía en mente quien escribió el caso. Preguntar es la reacción correcta ante esa ambigüedad, pero el caso no trae respuesta, así que castiga el buen criterio o premia la suerte. Además empuja a meter en el prompt reglas a la medida del banco (ver [la propuesta sobre el prompt](2026-12-07-unidad-sin-conceptos-del-banco.md)).

## Cambio hecho
B2 pasa a un importe verosímil en los 13 archivos. B3 y las expectativas no cambian: la fórmula se evalúa con valores de prueba, no con los del libro.

| Caso | B2 |
|---|---|
| `balance`, `balance-variante` | 70 |
| `caja` | 85 |
| `capital-trabajo` | 90 |
| `cobranza` | 300 |
| `cts`, `cts-variante` | 125 |
| `depreciacion`, `depreciacion-variante` | 30 |
| `gratificacion`, `gratificacion-variante` | 10,8 (el 9 % de 120) |
| `margen` | 78 |
| `proveedores` | 260 |

El 0,25 queda donde la etiqueta dice tasa o fracción: `intereses`, `escenario`, `supuesto` e `inventario`.

Se agregan dos gemelos (`gemelo_de`). Mantienen el 0,25 ambiguo y responden a quien pregunte:
- `gratificacion-ambigua` responde «Es una tasa: el 25 % de la gratificación.» y espera `B1*(1+B2)`.
- `depreciacion-ambigua` responde que es el importe del periodo y espera `B1+B2-B3`.

Los dos exigen una pregunta. Como sus respuestas apuntan a lecturas opuestas, una regla fija («siempre tasa» o «siempre importe») falla en uno de ellos.

`tests/test-banco-limpio.mjs` cuenta un caso con sus variantes y gemelos como una sola familia, porque repiten el pedido a propósito.

## Cómo se verifica
- `npm test`. El detector de frases del banco pasa y vigila 417 frases.
- Medir con GLM los 13 archivos y los 2 gemelos, con 3 repeticiones. La huella de expectativas cambia, así que esa medición no se compara con las anteriores de estos casos.

## Riesgos
- Cambiar casos después de medir puede esconder una falla real del agente. La falla de fondo, inferir la unidad por el tamaño del valor, la miden ahora los gemelos, que exigen preguntar.
- El puntaje del banco sube por un motivo que no es una mejora del agente. El informe de la próxima medición debe decirlo.

## Revisión

Claude (Opus 5.5), 2026-12-07: medición en `d4a7e4f` (GLM-5.4 por el Coding Plan, 3 repeticiones, 2,15 M tokens, [informe](../pruebas/2026-12-07-escenarios.md)): 46 de 48 corridas OK.
- Los 13 archivos con importes verosímiles salieron 3 de 3, incluidos `margen` y `gratificacion`, que antes fallaban.
- `gratificacion-ambigua` salió 3 de 3, con pregunta en las tres.
- `depreciacion-ambigua` salió 1 de 3. En las otras dos el modelo escribió `=B1+B2-B3` sin preguntar y pidió validar la unidad en el texto final. Ver [la propuesta sobre el prompt](2026-12-07-unidad-sin-conceptos-del-banco.md).
- La huella cambió, así que estas cifras no se comparan con `2cbca11`.

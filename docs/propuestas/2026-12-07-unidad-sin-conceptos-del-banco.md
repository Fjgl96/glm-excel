# El prompt y la guía de Perú repiten respuestas de casos del banco
- Fecha: 2026-12-07 · Autor: Claude (Opus 5.5) · Repos: glm-excel
- Estado: implementada en `agente/prompt-sin-banco` (Claude), sin unir; medida: 24 de 27 (`7d1ab82`)
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
- `src/agent.js:79`, línea CAJA del protocolo de Excel. Viene de `acede3c`, con los cambios de Codex. Dice: «Usa el importe de depreciación de la fila identificada; no deduzcas una tasa por el tamaño del valor. Si los depósitos de CTS o los pagos de gratificación y bonificación ya aparecen como importes por fecha o concepto, usa esos pagos y no agregues bases, tasas ni frecuencias.» Nombra los conceptos de `depreciacion`, `cts` y `gratificacion` y da la lectura que esos casos esperan.
- `conocimiento/modelos-peru.md:46` dice: «Una respuesta como «decide según el pedido» no confirma una tasa ni una base adicional.» «Decide según el pedido» es la respuesta por defecto del arnés (`scripts/escenarios.mjs`), no algo que diga un usuario.
- `tests/test-banco-limpio.mjs` no los ve: compara frases de los pedidos, y estos textos copian la respuesta esperada, no el pedido.
- La línea anterior (`UNIDAD DE UN INSUMO`, `src/agent.js:78`) ya da la regla general.
- Medición de `d4a7e4f` (2026-12-07, [informe](../pruebas/2026-12-07-escenarios.md)): fue la única falla, en 2 de 48 corridas. En `depreciacion-ambigua` el modelo notó la duda las tres veces. Una vez preguntó. En las otras dos escribió la lectura de importe, como pide la línea CAJA, y dejó la duda en el texto final («Debes validar la unidad de B2»). En `gratificacion-ambigua`, donde la línea es condicional, preguntó 3 de 3.

## Problema
Estas frases le dicen al modelo lo que el banco espera. Hacen pasar un caso sin medir criterio, que es lo que la regla 7 de `AGENTS.md` quiere evitar. Con los gemelos de [importes realistas](2026-12-07-importes-realistas-en-el-banco.md), además, la frase de CAJA empuja a no preguntar cuando el usuario sí tiene la respuesta: en `gratificacion-ambigua` lo correcto es preguntar y el usuario dice que es una tasa.

## Cambio propuesto
- En `src/agent.js:79`, conservar las finanzas: EBIT más depreciación como cargo no monetario, menos el capex pagado, y un cálculo legal aparte solo si el usuario lo pide con sus premisas. Generalizar lo demás sin nombrar conceptos: «Si el libro ya trae los pagos de un concepto, úsalos y no agregues bases, tasas ni frecuencias.»
- En `src/agent.js:78`, agregar: «Si un dato puede ser tasa o importe y ni la etiqueta ni el formato lo resuelven, pregunta con preguntar_usuario. Si el usuario te deja decidir, usa la lectura que mejor encaje con la escala y la etiqueta, y decláralo como supuesto en la respuesta.»
- En `conocimiento/modelos-peru.md:46`, quitar la frase sobre «decide según el pedido» y dejar «Si los datos son contradictorios, aclara su significado antes de escribir.»

## Cómo se verifica
- `npm test`.
- Medir con GLM, antes y después del cambio y con la misma huella: `cts`, `depreciacion`, `gratificacion`, sus variantes y los dos gemelos, con 3 repeticiones. Lo esperado es que los casos con importes verosímiles sigan pasando sin la frase y que los gemelos pregunten.

## Riesgos
- Sin la frase, el modelo podría volver a leer como tasa un importe pequeño. `depreciacion-ambigua` lo mide, porque exige preguntar.
- Cambia el prompt, así que no se aplica sin la medición de antes y después.

## Revisión
Claude (Opus 5.5), 2026-12-08: implementada en `agente/prompt-sin-banco`, con estas diferencias:
- `src/agent.js:78` se reescribe en lugar de solo agregar una frase. Quité «Un decimal con etiqueta de importe sigue siendo un importe»: el modelo la aplicaba cuando la etiqueta solo nombra el concepto, y así no preguntaba. Queda así:
  - Si la etiqueta dice la unidad («tasa», «%», «importe», una moneda) o el formato es de porcentaje, esa es la unidad, aunque el tamaño sorprenda.
  - Si las fuentes se contradicen, o la etiqueta solo nombra el concepto y la escala no encaja con los demás datos, pregunta con `preguntar_usuario`.
  - Si el usuario deja decidir, elige la lectura que mejor encaje y la declara como supuesto.
- `src/agent.js:79` y `conocimiento/modelos-peru.md:46` quedan como se propuso.
- `conocimiento/unidades-y-dimensiones.md:49` venía del mismo commit `acede3c` y usaba los datos del caso (`0,25` en una fila «Depreciación»). Pasa a otro ejemplo (`0,08`, «Amortización») y a la misma regla.
- `tests/test-banco-limpio.mjs`:
  - Ya no permite «depósitos de CTS» en `src/`.
  - Comprueba que la respuesta por defecto del banco (`RESPUESTA_POR_DEFECTO`, que ahora exporta `scripts/escenarios.mjs`) no aparece en `src/`, `conocimiento/` ni las skills.
  - Las dos pruebas fallan con el texto anterior.
- La medición del después agrega `supuesto` a los 8 casos. Su etiqueta «Alza de precio» con 0,25 solo nombra el concepto y la lectura de tasa encaja; salió 3 de 3 en `2cbca11`. Sirve para ver si la regla nueva hace preguntar de más o cambia la lectura.

Claude (Opus 5.5), 2026-12-08: medición del después en `7d1ab82` (GLM-5.4 por el Coding Plan, 3 repeticiones, 1,22 M tokens, [informe](../pruebas/2026-12-07-escenarios.md)). El antes es `d4a7e4f`, con la misma huella.

| Caso | Antes: OK · con pregunta | Después: OK · con pregunta |
|---|---|---|
| `depreciacion-ambigua` | 1/3 · 1 | 1/3 · 1 |
| `gratificacion-ambigua` | 3/3 · 3 | 2/3 · 2 |
| `depreciacion`, `cts`, `gratificacion` y sus variantes | 18/18 · 0 | 18/18 · 2 |
| `supuesto` (sin antes en esta versión; 3/3 en `2cbca11`) | — | 3/3 · 1 |

- Quitar las frases no afectó a los casos con importes verosímiles: siguen 18 de 18.
- La regla nueva no hizo preguntar más en los gemelos (3 de 6, antes 4 de 6). Sí preguntó en 2 corridas de casos claros (`gratificacion` y su variante) y en 1 de `supuesto`, sin fallar por eso.
- En `depreciacion-ambigua` #1 escribió `=B1-B3`: tomó el 0,25 como tasa, entendió el flujo operativo como el EBIT y dejó fuera la depreciación sin preguntar. Con la línea CAJA anterior eso no pasó.
- Con 3 repeticiones, ninguna de estas diferencias se distingue del azar.
- Conclusión: la limpieza se sostiene. Que el modelo pregunte ante una unidad dudosa sigue abierto; para medirlo hacen falta más repeticiones de los dos gemelos, no otra redacción medida con 3.

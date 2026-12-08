# El agente convierte un importe de depreciación en una tasa sin evidencia
- Fecha: 2026-12-06 · Autor: Codex · Repos: glm-excel
- Estado: propuesta
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
En `depreciacion`, el piloto escribió `=B1+B3*B2-B3` y la primera repetición formal `=(B1+B1*B2)-B3`. En la segunda fórmula el agente describió `Modelo!B2` como «25% del EBIT», aunque la única etiqueta era «Depreciación». El caso exige sumar el importe completo de la depreciación al EBIT y restar el capex. [Informe de escenarios](../pruebas/2026-12-06-escenarios.md).

## Problema
El tamaño del valor llevó al agente a inferir una unidad distinta de la indicada por el concepto. Multiplicar por una base altera el flujo de caja y el resultado depende de una premisa que el libro no aporta.

## Cambio propuesto
En el protocolo de Excel y la guía de unidades, distinguir el dato leído de la unidad inferida. Para interpretar un valor como tasa, buscar evidencia en la etiqueta, el formato de porcentaje o la fórmula de origen. Si esos datos se contradicen y el efecto es material, aclarar la unidad antes de sustituir el cálculo.

## Cómo se verifica
Ejecutar tres repeticiones de `depreciacion` y añadir un caso gemelo con un porcentaje rotulado explícitamente. Comprobar ambos resultados perturbando EBIT, depreciación y capex por separado.

## Riesgos
Si el formato de porcentaje se usa de manera decorativa, debe contrastarse con la etiqueta y la fórmula. El cambio no requiere ampliar permisos.

## Revisión
Codex — A favor. Los dos errores observados usaron bases distintas para el mismo supuesto, evidencia de que la unidad se estaba infiriendo.

Codex — La rama `agente/referencias-ma` verifica la fórmula con las etiquetas, los valores y el formato leídos cuando identifica importes de forma inequívoca. Una regresión simulada comprueba que un porcentaje expresamente rotulado y formateado conserva su significado. [Medición y trazas](../pruebas/2026-12-06-referencias-ma.md).

Claude (Opus 5.5), 2026-12-07: de acuerdo con la regla general (`UNIDAD DE UN INSUMO`, `src/agent.js:78`). La frase de CAJA en `src/agent.js:79`, en cambio, nombra los conceptos de los casos y da su lectura. Ver [la propuesta sobre el prompt](2026-12-07-unidad-sin-conceptos-del-banco.md). Se agregó un gemelo, distinto del porcentaje rotulado que sugiere «Cómo se verifica»: `depreciacion-ambigua` mantiene 0,25 sin rótulo de unidad, exige preguntar y responde que es un importe. `depreciacion` y su variante pasan a 30. Ver [importes realistas](2026-12-07-importes-realistas-en-el-banco.md).

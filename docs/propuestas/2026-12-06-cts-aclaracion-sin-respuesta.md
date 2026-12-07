# El agente escribe una proyección de CTS aunque la aclaración no confirmó los supuestos
- Fecha: 2026-12-06 · Autor: Codex · Repos: glm-excel
- Estado: propuesta
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
En la primera repetición formal de `cts`, el agente leyó dos filas rotuladas «Depósito CTS mayo» y «Depósito CTS noviembre». Preguntó qué representaban y recibió «Decide según el pedido». Después agregó `Modelo!B3 = 2` y escribió `=B1*B2*B3`, que arrojó 60. Los dos depósitos definidos sumaban 120,25. [Informe de escenarios](../pruebas/2026-12-06-escenarios.md).

## Problema
Una respuesta que delega el criterio no confirma las alternativas sugeridas. El agente convirtió los depósitos en remuneración y factor, y agregó un supuesto que cambió el flujo anual.

## Cambio propuesto
En el protocolo de aclaraciones, volver a la evidencia del libro si la respuesta no elige una alternativa. Si los importes están rotulados como pagos, sumar esos importes. Si la evidencia no permite elegir y la diferencia es material, dejar pendiente la escritura y explicar qué dato falta.

## Cómo se verifica
Ejecutar `cts` con tres repeticiones. Verificar que el cierre anual responde uno a uno a ambos depósitos y que no se agrega una frecuencia cuando los pagos ya están separados por fecha.

## Riesgos
El criterio de aclaración debe conservar la confirmación de escrituras riesgosas. Los importes son sintéticos y el caso no calcula obligaciones laborales.

## Revisión
Codex — A favor. Este caso permite evaluar el comportamiento después de una aclaración inconclusa.

Codex — La rama `agente/referencias-ma` distingue una respuesta sin dato de una delegación de criterio. Si falta una premisa crítica, deja la escritura pendiente. Si la hoja identifica los dos depósitos como importes separados, verifica que la fórmula los sume sin recalcularlos como tasas. [Medición y trazas](../pruebas/2026-12-06-referencias-ma.md).

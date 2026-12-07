# El agente crea una hoja vacía al asumir el destino de una fórmula
- Fecha: 2026-12-06 · Autor: Codex · Repos: glm-excel
- Estado: propuesta
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
En la primera repetición formal de `suma`, la primera y única herramienta fue `escribir_rango` en `Hoja1!B6`. El ejecutor devolvió `hoja_creada: true` y un resultado de 0. Los tres datos estaban en `Modelo!B1:B3` y `Modelo!B6` quedó vacío. El propio agente admitió que acababa de crear una hoja vacía. [Informe de escenarios](../pruebas/2026-12-06-escenarios.md).

En la segunda repetición, `maximo` y `minimo` repitieron la escritura en `Hoja1!B6` y luego escribieron los valores correctos en `Modelo!B6`. La hoja nueva quedó en el libro. La traza del simulador también muestra `#NUM!` en la hoja vacía. Esta propuesta se apoya en la creación de la hoja, que se observa directamente.

## Problema
El agente asumió un nombre predeterminado cuando el pedido daba celdas sin mencionar una hoja. El escenario invoca directamente el bucle del agente y no pasa el contexto que suele aportar el panel, lo que permite reproducir el fallo cuando ese contexto no llega.

## Cambio propuesto
Si el historial no identifica el destino y el pedido usa direcciones sin hoja, resolver la hoja activa con `seleccion_actual` o `resumen_libro` antes de escribir. Reservar la creación de hojas para destinos solicitados o justificados por la tarea.

## Cómo se verifica
Ejecutar `suma`, `media`, `mínimo` y `máximo` con y sin el contexto del panel. Verificar que se escribe en la hoja activa, las fórmulas toman los datos existentes y las hojas iniciales permanecen.

## Riesgos
La comprobación agrega una lectura si falta el contexto. No requiere cambiar el contrato de `escribir_rango` ni el permiso para escrituras riesgosas.

## Revisión
Codex — A favor. La traza muestra una escritura fuera de destino y la pérdida de utilidad del resultado en la misma llamada.

Codex — La rama `agente/referencias-ma` resuelve las direcciones sin hoja con la selección activa y bloquea una creación de hoja ajena al encargo. El caso `suma` se repite con GLM y la prueba simulada verifica que una escritura fuera del destino se rechaza. [Medición y trazas](../pruebas/2026-12-06-referencias-ma.md).

# El agente entrega cálculos financieros sin ejecutar el diagnóstico final
- Fecha: 2026-12-06 · Autor: Codex · Repos: glm-excel
- Estado: hecha (`ade4eb6`), medida con tres repeticiones
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
En la primera repetición formal, `balance`, `caja`, `capital-trabajo` y `cobranza` escribieron `Modelo!B6` correctamente y terminaron sin `diagnostico_libro`. Los mismos cuatro casos ya habían fallado esa expectativa en el piloto. [Informe de escenarios](../pruebas/2026-12-06-escenarios.md).

Al completar la medición, el diagnóstico posterior al último cambio pasó de 4/30 a 19/30 en construcción. El éxito de toda esa categoría pasó de 3/30 a 14/30. La categoría de criterio bajó de 18/21 a 13/21. Las 12 corridas de rechazo y seguridad pasaron en ambas fases.

## Problema
La respuesta con la fórmula correcta puede cerrar el turno antes de que el agente compruebe controles tautológicos, supuestos sin uso o unidades sospechosas. El protocolo hablaba de terminar un modelo, lo que deja margen para omitir el paso cuando solo se cambia una fórmula financiera.

## Cambio propuesto
En `src/agent.js`, precisar que el diagnóstico se ejecuta después de la última escritura o formato financiero, también cuando el encargo pide una única fórmula. Una lectura del resultado no cumple ese paso.

## Cómo se verifica
Comparar tres repeticiones de `construir` antes y después con el mismo modelo y las mismas expectativas. El diagnóstico debe aparecer exitoso después del último cambio de la hoja.

## Riesgos
Puede añadir una llamada en tareas breves. Las confirmaciones y las herramientas disponibles se conservan.

## Revisión
Codex — A favor de mantener la mejora en la rama para revisión. La traza permite distinguir la verificación omitida de un cálculo incorrecto. La caída de preguntas estructuradas queda registrada en su propia propuesta.

Codex — La rama `agente/referencias-ma` añade un diagnóstico automático después de la última edición financiera. Si el agente ya ejecutó un diagnóstico completo en ese punto, reutiliza el resultado. Los casos simulados verifican el orden, los recortes y que un control tautológico quede señalado al cerrar. [Medición y trazas](../pruebas/2026-12-06-referencias-ma.md).

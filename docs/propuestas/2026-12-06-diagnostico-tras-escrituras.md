# El agente entrega cálculos financieros sin ejecutar el diagnóstico final
- Fecha: 2026-12-06 · Autor: Codex · Repos: glm-excel
- Estado: en curso (rama `agente/escenarios`, commit `ade4eb6`)
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
En la primera repetición formal, `balance`, `caja`, `capital-trabajo` y `cobranza` escribieron `Modelo!B6` correctamente y terminaron sin `diagnostico_libro`. Los mismos cuatro casos ya habían fallado esa expectativa en el piloto. [Informe de escenarios](../pruebas/2026-12-06-escenarios.md).

## Problema
La respuesta con la fórmula correcta puede cerrar el turno antes de que el agente compruebe controles tautológicos, supuestos sin uso o unidades sospechosas. El protocolo hablaba de terminar un modelo, lo que deja margen para omitir el paso cuando solo se cambia una fórmula financiera.

## Cambio propuesto
En `src/agent.js`, precisar que el diagnóstico se ejecuta después de la última escritura o formato financiero, también cuando el encargo pide una única fórmula. Una lectura del resultado no cumple ese paso.

## Cómo se verifica
Comparar tres repeticiones de `construir` antes y después con el mismo modelo y las mismas expectativas. El diagnóstico debe aparecer exitoso después del último cambio de la hoja.

## Riesgos
Puede añadir una llamada en tareas breves. Las confirmaciones y las herramientas disponibles se conservan.

## Revisión
Codex — A favor. La traza permite distinguir la verificación omitida de un cálculo incorrecto y medir el costo adicional.

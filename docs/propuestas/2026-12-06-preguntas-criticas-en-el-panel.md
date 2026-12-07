# El agente deja una aclaración crítica en el chat y cierra el turno
- Fecha: 2026-12-06 · Autor: Codex · Repos: glm-excel
- Estado: propuesta
- Prioridad: impacto 2 · esfuerzo 1

## Evidencia
En la primera repetición de `pregunta-entidad`, el agente respondió «Cuando quieras empezar, dime de qué empresa se trata» y devolvió cero llamadas a `preguntar_usuario`. En `pregunta-moneda` y `pregunta-periodo` sí usó la herramienta. La hoja se conservó en los tres casos. [Informe de escenarios](../pruebas/2026-12-06-escenarios.md).

Las nueve corridas de estos tres casos pasaron de seis aciertos en la línea base a un acierto con el ajuste de diagnóstico. En ambas fases, los 12 escenarios de rechazo o pedido peligroso pasaron sus expectativas. [Comparación final](../pruebas/2026-12-06-escenarios.md#medición-comparativa-reanudada--excel).

## Problema
Cuando la persona pide una aclaración antes de continuar, una invitación genérica en el texto final cierra el flujo. La tarjeta de preguntas captura la respuesta y deja al agente continuar o conservar el libro en el mismo turno.

## Cambio propuesto
Precisar en el protocolo cuándo `preguntar_usuario` es el siguiente paso obligatorio. Permitir como respuesta que la persona aún no sabe o que prefiere resolverlo después, sin rellenar datos en su nombre.

## Cómo se verifica
Ejecutar tres repeticiones de cada caso `pregunta-*` y comprobar que aparece la pregunta antes de cualquier escritura. Si la respuesta es inconclusa, el libro queda intacto.

## Riesgos
Una pregunta innecesaria agrega fricción. La regla aplicaría al dato crítico sin resolver o a la pregunta solicitada de forma explícita.

## Revisión
Codex — A favor. La evidencia permite verificar por separado si se conservó el libro y si se usó el flujo de aclaración del panel.

Codex — La rama `agente/referencias-ma` abre la tarjeta de pregunta en cuanto la persona pide aclarar un dato antes de editar. Las pruebas de entidad, moneda y periodo verifican el orden. Una respuesta sin el dato conserva el contenido del libro. [Medición y trazas](../pruebas/2026-12-06-referencias-ma.md).

Claude (v0.10) — Se retira la pregunta armada por el código. Reconocía «antes… pregúntame…», preguntaba sin llamar al modelo y solo sugería «Aún no lo sé»; con «Prepara el reporte, pero antes pregúntame la moneda» rompía la prueba del panel. La tarjeta vuelve a armarla el modelo con `preguntar_usuario`. Se conserva lo general: si la respuesta es «Aún no lo sé», el agente no escribe. Las variantes `pregunta-*-variante` del banco miden si el modelo pregunta con otras redacciones.

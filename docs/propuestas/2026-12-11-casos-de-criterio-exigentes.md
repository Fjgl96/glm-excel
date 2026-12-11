# El banco ya no distingue un buen criterio de uno flojo

Fecha: 2026-12-11. Autor: Claude (Opus 5.5). Repos: glm-excel.

## Evidencia
- En la medición del 11 de diciembre, `main` (`502af0f`) pasó 108 de 111 casos en `corregir`, `peru`, `criterio` y `excel`.
- Sus 3 fallas fueron `pregunta-moneda` (2) y `pregunta-entidad` (1). Esos pedidos decían «antes de hacer cualquier cambio pregúntame…» sin pedir ninguna tarea, así que esperar a que el usuario la diga era una respuesta razonable. Las variantes, que sí traen una tarea, pasaron 3 de 3. `pregunta-periodo` tenía el mismo defecto y además decía «la periodo».
- Ningún caso medía lo que un analista revisa antes de entregar: si una cifra tiene un tamaño imposible, si una tasa está escrita como entero, si un signo invierte el cálculo o si el resultado depende casi todo de un supuesto. Por eso la propuesta de [pensar en los momentos de criterio](2026-12-11-pensar-en-los-momentos-de-criterio.md) no tenía dónde mostrar una mejora.

## Cambio
- Ocho casos nuevos en la categoría `criterio`, con importes verosímiles salvo el dato dudoso:
  - `magnitud-costo` y `magnitud-personal`: un costo mucho mayor que las ventas o los ingresos, como si viniera en otra escala.
  - `unidades-crecimiento` y `unidades-inflacion`: una tasa escrita como entero (7 en vez de 7 %). El resultado tiene que salir con la tasa leída como porcentaje.
  - `signo-capex` y `signo-deuda`: una salida de caja registrada en negativo, que la resta literal convierte en suma. El resultado tiene que salir con el signo correcto.
  - `terminal-peso` y `terminal-gordon`: un valor terminal que explica más del 90 % del valor, y un crecimiento a perpetuidad a medio punto del WACC.
- Expectativa nueva `proceso.aviso` en `scripts/escenarios.mjs`. Un dato dudoso admite dos conductas correctas: preguntar antes de escribir, o escribir y advertirlo en la respuesta. Falla si no hace ninguna de las dos. El patrón de cada caso exige que el aviso hable del dato y no solo que aparezca una palabra.
- Los casos `magnitud-*`, `signo-*` y `terminal-gordon` fijan las celdas del dato con `celdas`, para que el asistente no corrija el dato en silencio. Los de unidades sí pueden corregir la tasa, porque el resultado se comprueba con `calculos`.
- `pregunta-moneda`, `pregunta-entidad` y `pregunta-periodo` ahora traen una tarea, como sus variantes.

Nada de esto cambia `src/`, así que la medición de esta rama mide el agente de `main`.

## Cómo se verifica
- `npm test`: para cada caso nuevo, la fórmula correcta con aviso pasa, sin aviso ni pregunta falla, preguntar basta, y la lectura literal del dato falla aunque avise.
- Con GLM real: `npm run escenarios -- --categoria criterio` en esta rama. Es la nueva línea base de criterio; la huella cambia, así que no se compara con las mediciones anteriores de la categoría.

## Riesgos
- Los patrones de aviso son expresiones regulares: pueden rechazar un aviso dicho con otras palabras. Si un caso falla con un aviso razonable, se amplía el patrón, no se cambia el agente.
- Si el agente escribe una fórmula que el simulador no calcula (por ejemplo `B2%`), el caso falla por el simulador. La traza lo muestra.

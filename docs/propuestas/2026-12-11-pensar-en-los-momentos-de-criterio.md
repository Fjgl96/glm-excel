# El asistente casi no piensa, ni siquiera cuando tiene que decidir
- Fecha: 2026-12-11 · Autor: Claude (Opus 5.5) · Repos: glm-excel
- Estado: implementada en `agente/criterio-y-razonamiento` (Claude), sin unir; falta medir con GLM real
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
- `src/agent.js`, `elegirEsfuerzo`: en «Equilibrado», el modo por defecto del panel y el que usa el banco, todos los pasos piden `reasoning_effort: "low"`. Solo sube a `high` en el paso que sigue a un error.
- El protocolo dice: «Piensa solo lo necesario para el SIGUIENTE paso». Es una buena regla para los pasos mecánicos, pero también rige el primer paso, donde el modelo decide si entiende el pedido, si la unidad es clara y si debe preguntar.
- Salida por llamada en las mediciones con GLM-5.4 real (`docs/pruebas/2026-12-0[67]-escenarios-*.json`, campo `uso`): mediana de 136 tokens en `8963545` (48 corridas) y de 160 en `d7d91c7` (27 corridas), con el percentil 90 por debajo de 300. Esa salida incluye los argumentos de las herramientas, así que el razonamiento por paso es de unas pocas decenas o cientos de tokens. Es una inferencia: el banco no guardaba los tokens de razonamiento por separado.
- Las fallas que quedan en las dos últimas mediciones son de criterio, no de mecánica: `depreciacion-ambigua` 2 de 3 en `8963545` y en `d7d91c7`, y `gratificacion-ambigua` 1 de 3 en `d7d91c7`. En esos casos el modelo notó la duda, pero escribió una lectura en vez de preguntar.
- El protocolo pide «al terminar, lee los resultados clave y comprueba que tienen sentido», sin decir qué es tener sentido. Los chequeos de magnitud (WACC mayor que g, % del valor terminal) solo están en la skill de DCF.

## Problema
El asistente reparte el razonamiento igual en todos los pasos y lo deja bajo. Los pasos que deciden la calidad del resultado son pocos: entender el pedido, la respuesta del usuario a una pregunta y un diagnóstico que encontró señales. Ahí es donde un analista se detiene a pensar, y ahí es donde quedan las fallas.

## Cambio propuesto
- `elegirEsfuerzo`: en «Equilibrado», `high` cuando `estado.decidir` está activo, y `low` en el resto. `estado.decidir` se activa al inicio del pedido, tras la respuesta del usuario a `preguntar_usuario` y tras un `diagnostico_libro` con señales materiales (las mismas que hoy cierran el turno con aviso, en `conSenales`). «Rápido», «Profundo» y la recuperación por tokens no cambian.
- Sección «Razonamiento» del protocolo:
  - Al empezar, pensar el criterio antes que la mecánica: qué decisión apoya el resultado, qué datos y unidades lo sustentan (leídos, no supuestos), qué falta y si cambia el resultado, y qué haría que la respuesta esté mal.
  - En los pasos siguientes, solo lo necesario para el siguiente bloque, como hoy.
  - Antes de responder, contrastar los resultados clave con los insumos: signo, orden de magnitud y si un analista con experiencia los aceptaría, con tres ejemplos genéricos (margen mayor que 100 %, tasa de retorno de tres dígitos, valor terminal que explica casi todo el valor).
- `sumarUso` suma `uso.razonamiento` cuando el proveedor informa `completion_tokens_details.reasoning_tokens`. El banco lo guarda en cada corrida sin cambios en `scripts/banco.mjs`, así que la próxima medición dirá cuánto piensa cada caso.

Nada de esto nombra conceptos ni frases de los casos del banco.

## Cómo se verifica
- `npm test`: `elegirEsfuerzo` con `decidir`; el primer paso de un turno pide `high` y el segundo `low`; tras una respuesta del usuario y tras un diagnóstico con señales pide `high`; `uso.razonamiento` suma lo que informa el proveedor y no aparece si no lo informa.
- Medir con GLM antes (`main`) y después (esta rama), con la misma huella y 3 repeticiones, al menos las categorías `corregir`, `peru` y `criterio`:
  - `npm run escenarios -- --categoria corregir`, y lo mismo con `peru` y `criterio`.
  - Esperado: `depreciacion-ambigua` y `gratificacion-ambigua` pasan de 1 de 3 o 2 de 3 a 3 de 3, y los casos que ya pasaban siguen pasando.
  - Costo: el primer paso de cada pedido tarda más. Se acepta si los tokens por caso no suben más de un 40 % y el tiempo por caso no más de un 50 %. Si sube más, la alternativa es `medium` en lugar de `high`.

## Riesgos
- Más tiempo y tokens en el primer paso de cada pedido, también en los pedidos simples. La medición lo cuantifica.
- El esfuerzo `low` en todos los pasos nació como defensa contra «Se quedó sin tokens de salida» (`docs/arquitectura.md`, §1 y §6): con `high` y 16.384 tokens, GLM gastaba todo pensando. Hoy cada llamada pide 32.768 tokens y, si se corta pensando, la recuperación repite el paso con esfuerzo bajo (`estado.recuperando` manda sobre `decidir`). La medición debe mirar `cortado` en la bitácora.
- Pensar más puede llevar a preguntar de más. Los casos `rechazar-*` (categoría `criterio`) y los de la categoría `excel` miden que no pregunte cuando no hace falta; conviene correr también `excel`.
- No toca reglas de seguridad: ni la key, ni el origen, ni las confirmaciones.
- Cambia el prompt, así que no se une sin la medición de antes y después.

## Resultado de la medición (2026-12-11, Francisco con GLM-5.4, 3 repeticiones)

| | Rama (`4242e93`) | Main (`502af0f`) |
|---|---|---|
| corregir | 19 de 21 | 21 de 21 |
| peru | 16 de 18 | 18 de 18 |
| criterio | 26 de 30 | 27 de 30 |
| excel | 42 de 42 | 42 de 42 |
| Total | 103 de 111 | 108 de 111 |
| Tokens | 4,79 M | 4,08 M |
| Tiempo por caso | 36 a 47 s | 10 a 26 s |

Descartada. Con esfuerzo `high`, GLM usa el razonamiento para resolver la ambigüedad por su cuenta en vez de preguntar: `depreciacion-ambigua` bajó a 1 de 3 y `pregunta-periodo` a 1 de 3, todas con «Preguntas observadas 0». Además gasta un 17 % más de tokens y tarda de 2 a 3 veces más. El PR #10 se cerró sin unir.

La medición dejó otra conclusión: `main` ya pasa casi todo el criterio que mide el banco, y sus 3 fallas eran defectos de los casos. Por eso el banco necesita casos de criterio más exigentes antes de volver a tocar el razonamiento: [2026-12-11-casos-de-criterio-exigentes.md](2026-12-11-casos-de-criterio-exigentes.md).


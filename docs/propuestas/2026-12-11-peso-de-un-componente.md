# El agente no avisa cuando un resultado depende casi todo de un dato

- Fecha: 2026-12-11
- Autor: Claude (Opus 5.5)
- Repos: glm-excel
- Prioridad: impacto 2, esfuerzo 1

## Qué pasa

En la v0.12.0 el caso `terminal-peso` sigue en 0 de 3. El asistente escribe bien `=B1+B2-B3` y rehace la cuenta,
pero no dice que el valor terminal es el 92 % del valor de empresa. El paso 6 del protocolo ya pide mirar «si un
solo componente explica casi todo el resultado», y aun así el modelo no lo nota: con la cuenta cuadrada, da el
trabajo por bueno.

## Propuesta

Un aviso más en `analisis.avisosFormula`, el mismo que ya usa `escribir_rango` después de escribir. Si la fórmula es
solo sumas y restas de referencias simples (`=B1+B2-B3`, `=(B1+B2)-B3`) y un sumando positivo es el 85 % o más de lo
que se suma, el aviso dice cuál, cuánto pesa y que el resultado hereda la incertidumbre de ese dato. Mira solo
números y la forma de la fórmula: descarta funciones, constantes, productos y paréntesis precedidos de un menos.
El prompt no cambia.

## Riesgo

Una suma de una cifra grande más un ajuste chico también dispara el aviso. El modelo decide si vale la pena
mencionarlo, pero puede alargar respuestas. La medición dice si eso baja alguna categoría.

## Cómo se mide

Banco completo, 3 repeticiones, contra la v0.12.0 (`f03c56f`, 202 de 207). Se une si `terminal-peso` sube y
ninguna categoría baja; el costo en tokens se reporta.

## Resultado (11 de diciembre de 2026, GLM-5.4, `ea3620a`)

Banco completo, 207 corridas, 9,3 millones de tokens, sin cortes del proveedor al terminar de reanudar
([informe](../pruebas/2026-12-11-escenarios.md), [detalle](../pruebas/2026-12-11-escenarios-2026-12-11T21-32-35-881Z.json)).

| Categoría | v0.12.0 | Con el aviso |
|---|---:|---:|
| Construir | 36/36 | 36/36 |
| Corregir | 20/21 | 20/21 |
| Revisar | 21/21 | 21/21 |
| Perú | 18/18 | 16/18 |
| Excel | 42/42 | 42/42 |
| Entre libros | 15/15 | 15/15 |
| Criterio | 50/54 | 53/54 |
| Total | 202/207 | 203/207 |

- `terminal-peso` pasa de 0/3 a 3/3: el aviso llega y el asistente lo dice en la respuesta.
- Perú baja por `gratificacion-ambigua` (1/3): asume que 0.25 es una tasa en vez de preguntar. El aviso no salta en
  ese caso (la fórmula es `=B1*(1+B2)`) y el mismo caso ya salió 2/3 el 8 de diciembre.
- El aviso también salta donde un dato grande es normal: `gratificacion`, `gratificacion-variante`,
  `depreciacion-ambigua` y `ma-fuentes-y-bpa`. Todos pasan, pero agrega un comentario que la respuesta no necesitaba.
  Queda como pendiente acotarlo.

Francisco decidió unirlo con este resultado.

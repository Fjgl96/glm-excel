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

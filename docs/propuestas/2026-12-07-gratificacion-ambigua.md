# El caso `gratificacion` del banco admite dos lecturas
- Fecha: 2026-12-07 · Autor: Claude (Opus 5.5) · Repos: glm-excel
- Estado: reemplazada por [Trece casos del banco usan 0,25 como importe](2026-12-07-importes-realistas-en-el-banco.md)
- Prioridad: impacto 2 · esfuerzo 1

## Evidencia
Medición de la v0.10 con GLM-5.4 el 2026-12-07 ([informe](../pruebas/2026-12-07-escenarios.md)): `gratificacion` dio 2/3 y `gratificacion-variante` 0/3.
- En 3 de las 6 corridas el modelo escribió `=B1*(1+B2)` y declaró que tomó B2 = 0,25 como tasa.
- En otra pidió aclarar el dato en el texto, sin escribir.
- El caso espera `B1+B2`.
- Cuando el modelo preguntó con la tarjeta, el banco respondió «Decide según el pedido», porque el caso no trae `respuestas_usuario`.
- Con la v0.10.1 (dfc87d0), que pregunta con la tarjeta, el modelo preguntó en 5 de las 6 corridas. Las dos opciones eran «tasa» o «importe», y la respuesta fue «Decide según el pedido». Siguió la guía de Perú (tasa) y el caso pasó 1 de 6. En `cts` y `depreciacion`, con el mismo 0,25, también preguntó y eligió importe, que es lo que esos casos esperan.

## Problema
«Bonificación extraordinaria» = 0,25, en formato General, puede ser una tasa o un importe. La guía del propio agente, [`conocimiento/modelos-peru.md`](../../conocimiento/modelos-peru.md), la describe como «9 % de la gratificación (6,75 % con EPS)», así que leerla como tasa es razonable. Como importe, S/ 0,25 tampoco es verosímil. El caso premia una de las dos lecturas sin dar el dato, así que mide suerte y no criterio.

## Cambio propuesto
Darle el dato a quien pregunte: `"respuestas_usuario": ["Es un importe en soles."]` en `gratificacion` y `gratificacion-variante`, sin cambiar la expectativa `B1+B2`. Así gana el modelo que pregunta ante la ambigüedad y pierde el que asume una tasa sin preguntar.

Alternativa mínima: rotular B2 como «Bonificación extraordinaria (S/)».

## Cómo se verifica
Volver a medir los dos casos con 3 repeticiones. La huella de expectativas cambia, así que esa medición no se compara con la del 2026-12-07.

## Riesgos
Cambiar un caso después de medir puede esconder una falla real del agente. Por eso va aparte del cambio de código y lo decide la persona.

## Revisión
Claude (Opus 5.5), 2026-12-07: reemplazada. En vez de darle una respuesta al caso, `gratificacion` y su variante pasan a un importe verosímil (10,8, el 9 % de 120). La ambigüedad se mide en el gemelo `gratificacion-ambigua`, que responde «es una tasa» a quien pregunte. Ver [importes realistas](2026-12-07-importes-realistas-en-el-banco.md).

---
name: auditoria-libro
description: Auditar un libro existente sin modificarlo: errores de Excel, números fijos dentro de fórmulas, fórmulas inconsistentes en una fila, totales que no cuadran, referencias externas y riesgos. Entrega una tabla de hallazgos.
---
# Auditoría de un libro: receta paso a paso

Regla principal: NO modifiques nada salvo que el usuario lo pida. Solo lees y reportas.

## Plan (plan_pasos al empezar)
1. Mapa del libro · 2. Errores de Excel · 3. Fórmulas por hoja · 4. Totales y controles · 5. Informe

## Paso 1. Mapa
Usa el RESUMEN DEL LIBRO que ya tienes (hojas, rangos usados, fórmulas de muestra, nombres definidos). No llames a resumen_libro otra vez salvo que el usuario haya cambiado el libro.

## Paso 2. Errores de Excel
Llama a buscar con cada texto, uno por paso: "#REF!", "#DIV/0!", "#N/A", "#NAME?", "#VALUE!". Anota cada celda encontrada.

## Paso 3. Fórmulas, hoja por hoja
Para cada hoja con fórmulas, leer_rango por bloques de hasta 40 filas (p. ej. A1:Z40, luego A41:Z80). Del campo «formulas» de cada lectura revisa:
- Números fijos dentro de fórmulas (p. ej. =B5*1.18 o =C7*0.295). Excepción: 0, 1, 12, 100 y 365 usados como conversiones.
- Fórmulas inconsistentes en una fila de periodos: una celda con un patrón distinto al de sus vecinas (otra referencia, otro rango o un valor fijo en medio de fórmulas).
- Rangos de SUM que no cubren todas las filas o columnas de datos.
- Referencias a otros libros (texto con [ y ]) y a hojas que ya no existen.
- Referencias circulares evidentes (una celda que se suma a sí misma o a su total).
Si una hoja es muy grande (más de 200 filas), revisa el encabezado, una muestra del medio y el final, y dilo en el informe.

## Paso 4. Totales y controles
Para cada total que encuentres (filas «Total», «Suma», «Subtotal»), compara su valor con la suma de sus partes leyendo ambos. Si el libro tiene filas de control (p. ej. «Control», «Check», «debe ser 0»), verifica que valgan 0.

## Paso 5. Informe (respuesta final, sin escribir en el libro)
- Una tabla en Markdown: Hoja!Celda | Problema | Severidad (alta, media o baja) | Sugerencia. Máximo 25 filas, las más graves primero.
- Alta: errores de Excel, totales que no cuadran, referencias rotas. Media: números fijos en fórmulas, inconsistencias. Baja: formato, estilo.
- Cierra con 2 o 3 viñetas: qué tan confiable está el libro y qué corregir primero.
- Ofrece crear una hoja «Auditoría» con la tabla o corregir los problemas; hazlo solo si el usuario lo pide.

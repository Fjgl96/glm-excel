---
name: unidades-y-dimensiones
description: Ancho de columna (caracteres vs puntos vs píxeles), alto de fila, tamaño de fuente, conversiones, límites y criterio para fijar anchos o autoajustar.
---
# Unidades y dimensiones en Excel

## La trampa principal
Excel usa **tres unidades distintas** para el tamaño de la cuadrícula, y cada superficie usa una diferente:

| Superficie | Ancho de columna | Alto de fila |
|---|---|---|
| Interfaz de Excel (Formato > Ancho de columna) | **caracteres** (p. ej. 8,43) y píxeles en la información emergente | puntos (p. ej. 15) |
| Office.js `range.format.columnWidth` / `rowHeight` | **puntos** | **puntos** |
| Office.js `worksheet.standardWidth` | **caracteres** | (`standardHeight`: puntos) |
| VBA `Range.ColumnWidth` | caracteres | — |
| VBA `Range.Width` / `RowHeight` | puntos | puntos |
| Archivo .xlsx (`<col width>`) | caracteres + relleno (8,43 se guarda como 9,140625) | puntos |

Si escribes `range.format.columnWidth = 15` pensando en "15 caracteres", obtienes una columna de 15 puntos, unos 20 píxeles: casi invisible, y los números se ven como `####`.

## Qué es un "carácter"
Es el ancho del dígito más ancho (normalmente `0`) de la fuente del estilo **Normal** del libro (Maximum Digit Width, MDW), más un relleno de 5 px. Con Calibri 11 a 100 % de zoom y 96 ppp, MDW = 7 px.

## Conversiones (Calibri 11, 96 ppp; ECMA-376, 18.3.1.13)
- píxeles = redondear(caracteres × 7 + 5)  (para anchos menores de 1 carácter: caracteres × 12)
- puntos = píxeles × 0,75  (1 pt = 1/72 de pulgada; a 96 ppp, 1 px = 0,75 pt)
- caracteres = truncar((píxeles − 5) / 7 × 100 + 0,5) / 100
- Ejemplo: 8,43 car. → 64 px → 48 pt. 20 car. → 145 px → 108,75 pt.

Excel redondea el ancho a píxeles enteros, así que al leer de vuelta puede no coincidir al decimal. La herramienta `dar_formato` acepta `ancho_columna` en caracteres y hace esta conversión; en `ejecutar_officejs` la conversión es responsabilidad tuya.

Si el libro usa otra fuente Normal (Arial 10, Aptos Narrow 11, fuentes más grandes), el MDW cambia. En ese caso fija el ancho, léelo de vuelta con `leer_dimensiones` y corrige.

## Tabla rápida (Calibri 11)
| Caracteres | Píxeles | Puntos |
|---|---|---|
| 2 | 19 | 14,25 |
| 8,43 (estándar) | 64 | 48 |
| 10 | 75 | 56,25 |
| 12 | 89 | 66,75 |
| 15 | 110 | 82,5 |
| 20 | 145 | 108,75 |
| 30 | 215 | 161,25 |
| 40 | 285 | 213,75 |
| 50 | 355 | 266,25 |

## Importe, tasa y signo

Contrasta etiqueta, unidad, formato y fórmula de origen. El valor `0,08` puede ser 0,08 millones (80 mil) si la fila dice «Amortización» y la columna está en millones. En cambio, una fila «Tasa de amortización» con formato porcentual representa 8 %. Si la etiqueta o el formato dicen la unidad, esa manda. Si las señales se contradicen, o la etiqueta solo nombra el concepto y la escala no encaja con los demás datos, y cambia el resultado, pregunta por la unidad. Si el usuario te deja decidir, elige la lectura que mejor encaje y declárala como supuesto. Desde EBIT, agrega el importe de depreciación como cargo no monetario y resta capex pagado con la convención de signos del modelo.

## Alto de fila y fuente
- Alto de fila: siempre en puntos. Estándar ≈ 15 pt (20 px) con Calibri 11; depende de la fuente. Máximo 409 pt.
- Tamaño de fuente: puntos. Una fila necesita ≈ 1,3 × tamaño de fuente por línea (fuente 11 → ~15 pt; 2 líneas → ~30 pt).
- Con `wrapText = true`, Excel ajusta el alto automáticamente **solo si** no se fijó un alto manual antes. Si se fijó, usa `autofitRows()`.

## Límites
- Ancho de columna: 0 a 255 caracteres. Ancho 0 = columna oculta (mejor usa `columnHidden = true`).
- Alto de fila: 0 a 409 pt.
- Zoom: 10 % a 400 %. No afecta a las unidades guardadas.

## Criterio para fijar anchos
1. **No toques anchos que el usuario ya ajustó** salvo que lo pida. Léelos primero con `leer_dimensiones`.
2. **Autoajustar sobre el rango de datos, no sobre la columna entera.** Un título largo en la fila 1 hace que `autofitColumns()` sobre la columna produzca una columna de 80 caracteres. Autoajusta desde los encabezados hacia abajo y pon un tope (la herramienta usa 60 caracteres por defecto).
3. Autoajustar no funciona en celdas combinadas y no tiene en cuenta valores que todavía no se han calculado.
4. Anchos orientativos (Calibri 11):
   - Etiquetas o conceptos (columna A de un modelo): 30 a 45.
   - Montos con `#,##0` hasta cientos de millones: 12 a 14. Con decimales o paréntesis de negativos: +2.
   - Porcentajes `0.0%`: 8 a 9.
   - Fechas `yyyy-mm-dd`: 11. `dd/mm/yyyy`: 11. Con hora: 17.
   - Columnas de periodos (años, meses) en un modelo: el mismo ancho para todas (10 a 12), por consistencia visual.
   - Columna separadora o de sangría: 2 a 3.
5. `####` en una celda numérica significa que no cabe: amplía la columna o cambia el formato. Nunca pasa con texto: el texto se desborda a la celda vecina si está vacía, o se corta si no.
6. Para texto largo (notas, descripciones), mejor ancho fijo de 40 a 60 + `wrapText` que una columna de 150.

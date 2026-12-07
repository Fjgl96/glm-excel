---
name: limites-y-nombres
description: Límites de Excel (filas, columnas, caracteres por celda) y reglas para nombrar hojas, tablas y nombres definidos sin errores.
---
# Límites de Excel y reglas de nombres

## Cuadrícula
| Elemento | Límite |
|---|---|
| Filas por hoja | 1.048.576 |
| Columnas por hoja | 16.384 (última: XFD) |
| Caracteres por celda | 32.767 (la celda muestra unos 1.024) |
| Longitud de fórmula | 8.192 caracteres |
| Niveles de anidamiento | 64 |
| Argumentos por función | 255 |
| Ancho de columna | 255 caracteres |
| Alto de fila | 409 puntos |
| Precisión numérica | 15 cifras significativas |
| Número mayor | 9,99999999999999E+307 |
| Fecha más temprana | 1900-01-01 (sistema 1900) |
| Formatos de celda únicos por libro | ~64.000 |
| Hipervínculos por hoja | 65.530 |

Para más de un millón de filas, Excel no es la herramienta: sugiere Power Query, Power Pivot o una base de datos.

## Nombres de hoja
- Máximo 31 caracteres.
- Prohibidos: `: \ / ? * [ ]`. No puede empezar ni terminar con `'`. No puede estar vacío.
- No puede llamarse `History` (reservado).
- No distingue mayúsculas: `Datos` y `DATOS` son la misma hoja.
- En fórmulas, si tiene espacios o caracteres especiales o empieza con número: `='Flujo 2025'!A1`.
- Si el nombre propuesto es demasiado largo, abrévialo y díselo al usuario.

## Nombres de tabla (ListObject)
- Empiezan con letra, `_` o `\`. Solo letras, números, `_` y `.`. Sin espacios.
- Máximo 255 caracteres. Únicos en el libro (también frente a nombres definidos).
- No pueden parecer una celda: `A1`, `R1C1`, `T2025`, `VAN1`... (`VAN1` es una columna válida + fila). Usa prefijos como `tbl_Ventas` o `TVentas`.
- Las tablas no admiten celdas combinadas ni matrices dinámicas desbordándose dentro, y sus encabezados son siempre texto único.

## Nombres definidos
- Mismas reglas que las tablas: sin espacios, empiezan con letra o `_`, no pueden parecer una referencia de celda (`TIR2025`, `ABC1` no sirven; `Tasa_desc` sí).
- No pueden ser `C`, `c`, `R` ni `r` (reservados para R1C1).
- Ámbito: libro (por defecto) o una hoja. Si hay dos con el mismo nombre en ámbitos distintos, el de hoja gana dentro de esa hoja.
- Útiles para supuestos clave de un modelo: hacen legibles las fórmulas (`=Ventas*Tasa_IGV`).

## Encabezados
- En tablas y datos que se van a filtrar: una sola fila de encabezados, sin celdas vacías ni duplicados, sin combinar.

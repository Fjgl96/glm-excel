---
name: tipos-de-datos-y-formatos
description: Fechas como números de serie, texto vs número, ceros a la izquierda, precisión de 15 dígitos, códigos de formato de número (invariantes), colores y estilos.
---
# Tipos de datos y formatos de número

## Excel solo guarda cuatro cosas
Número, texto, booleano y error. Todo lo demás (fechas, horas, porcentajes, monedas) es un **número con un formato**.

## Fechas y horas
- Una fecha es un número de serie: 1 = 1900-01-01, 45658 = 2025-01-01. La hora es la fracción del día (0,5 = 12:00).
- Office.js devuelve en `values` el número de serie, no la fecha. Para ver lo que ve el usuario, lee `text`.
- Para escribir una fecha, usa `=DATE(2025,1,31)` o el número de serie y aplica un formato de fecha. Evita el texto `"05/03/2025"`: Excel lo interpreta según la configuración regional (5 de marzo o 3 de mayo) y a veces lo deja como texto.
- Para convertir una fecha de JavaScript: serie = (ms desde 1970 UTC) / 86.400.000 + 25569.
- Error histórico: Excel considera que 1900 fue bisiesto (existe el 29/02/1900, serie 60). Solo afecta a fechas antes del 1/3/1900.
- Mac antiguo podía usar el sistema 1904. Si las fechas aparecen desplazadas 4 años, ese es el motivo.
- Diferencia en días: resta simple. En meses: `DATEDIF` o `EDATE`/`EOMONTH`. Fin de mes: `EOMONTH(fecha,0)`.

## Texto que parece número
- Excel convierte el texto que parece número al escribirlo: `"00123"` → 123, `"1E5"` → 100000, `"1-2"` → fecha.
- Documentos y códigos (RUC, DNI, códigos postales, cuentas, SKU): formato texto `"@"` **antes** de escribir. `escribir_rango` lo hace solo cuando detecta ceros a la izquierda o más de 15 dígitos.
- Un texto fijo va como texto JSON, no como fórmula `="…"`: la celda guardaría una fórmula y no el dato. Si llega así, `escribir_rango` guarda el texto mismo, con `"@"` cuando Excel lo convertiría (número, fecha, hora, lógico o un inicio con `=`, `+`, `-` o `@`).
- Números guardados como texto (triángulo verde, alineados a la izquierda) no suman en SUM y dan `#VALUE!` en operaciones. Arréglalos con `VALUE()` o reescribiendo el número.
- Al escribir números, envíalos como número JSON (`1234.5`), nunca como texto con separadores (`"1,234.50"` o `"1.234,50"`).

## Precisión
- Excel guarda 15 cifras significativas. `1234567890123456789` se guarda como `1234567890123450000`. Las tarjetas y cuentas largas siempre como texto.
- Coma flotante: `=0.1+0.2=0.3` puede dar FALSE. Compara con `ROUND(x,2)=ROUND(y,2)` o con tolerancia `ABS(x-y)<0.005`. En controles (checks) de modelos, usa tolerancia.
- El formato solo cambia lo que se ve: una celda que muestra `10%` puede valer 0,0999. Si el número mostrado debe ser el número usado, usa ROUND en la fórmula.

## Porcentajes
- 15 % se guarda como 0,15. Si escribes 15 con formato `0%` se verá 1500 %.

## Códigos de formato de número
`range.numberFormat` es **invariante (en-US)** aunque el usuario tenga Excel en español: separador de miles `,` y decimal `.`. `numberFormatLocal` usa la configuración del usuario. Escribe siempre en `numberFormat`.

Estructura: hasta 4 secciones separadas por `;` → positivo; negativo; cero; texto.

| Uso | Código |
|---|---|
| Miles sin decimales | `#,##0` |
| Con 2 decimales | `#,##0.00` |
| Negativos entre paréntesis (finanzas) | `#,##0_);(#,##0);"-"_)` |
| Negativos en rojo | `#,##0;[Red]-#,##0` |
| En miles (k) | `#,##0,"k"` (cada `,` final divide entre 1000) |
| En millones | `#,##0.0,,"M"` |
| Porcentaje | `0.0%` |
| Moneda local (soles) | `"S/" #,##0.00` |
| Dólares | `"US$" #,##0.00` o `$#,##0.00` |
| Fecha ISO | `yyyy-mm-dd` |
| Fecha local | `dd/mm/yyyy` |
| Mes y año | `mmm-yy` |
| Hora | `hh:mm` |
| Duración mayor de 24 h | `[h]:mm` |
| Múltiplos | `0.0"x"` |
| Texto | `@` |
| Ocultar ceros | `#,##0;-#,##0;;@` |

`_)` deja un espacio del ancho de `)` para que positivos y negativos queden alineados.

## Colores
- Office.js usa `#RRGGBB` (`"#FFF2CC"`) o nombres en inglés (`"Red"`). Al leer devuelve `#RRGGBB` en mayúsculas.
- Sin relleno: `range.format.fill.clear()`, no `color = "white"` (el blanco tapa las líneas de la cuadrícula).
- Convenciones de modelos financieros: entradas en azul `#0000FF`, fórmulas en negro, vínculos a otras hojas en verde `#008000`, fondo de entradas `#FFF2CC`. **Si el libro ya usa otra convención, síguela.**

---
name: formulas-y-configuracion-regional
description: Fórmulas en inglés vs idioma local (formulas vs formulasLocal), separadores, tabla de funciones español-inglés, matrices dinámicas, #SPILL!, @, funciones volátiles, referencias y errores.
---
# Fórmulas y configuración regional

## Dos idiomas de fórmula
| Propiedad Office.js | Idioma de funciones | Separador de argumentos | Decimal |
|---|---|---|---|
| `range.formulas` | inglés | coma `,` | punto `.` |
| `range.formulasLocal` | el del usuario (ES: `SUMA`, `SI`) | el del usuario (ES: `;`) | el del usuario |
| `range.formulasR1C1` | inglés, referencias R1C1 | coma | punto |

Este complemento escribe con `range.formulas`. Por lo tanto: **siempre inglés y coma**, aunque el usuario vea su Excel en español. Al explicarle al usuario, puedes darle el equivalente en español (`=SUMA(B2:B10)` con `;`).

Errores típicos:
- `=SUMA(B2:B10)` escrito con `formulas` → `#NAME?`.
- `=IF(A1>0;1;0)` con `formulas` → error de fórmula (el `;` no es separador en inglés).
- Las constantes matriciales usan `{1,2;3,4}` en inglés: coma entre columnas y `;` entre filas. Ese `;` sí es válido.

## Tabla de equivalencias (español → inglés)
| Español | Inglés | Español | Inglés |
|---|---|---|---|
| SUMA | SUM | SUMAR.SI / SUMAR.SI.CONJUNTO | SUMIF / SUMIFS |
| SI | IF | SI.ERROR | IFERROR |
| SI.CONJUNTO | IFS | CAMBIAR | SWITCH |
| Y / O / NO | AND / OR / NOT | ELEGIR | CHOOSE |
| BUSCARV / BUSCARH | VLOOKUP / HLOOKUP | BUSCARX | XLOOKUP |
| INDICE | INDEX | COINCIDIR / COINCIDIRX | MATCH / XMATCH |
| CONTAR / CONTARA | COUNT / COUNTA | CONTAR.SI / CONTAR.SI.CONJUNTO | COUNTIF / COUNTIFS |
| PROMEDIO | AVERAGE | PROMEDIO.SI.CONJUNTO | AVERAGEIFS |
| MAX.SI.CONJUNTO | MAXIFS | MIN.SI.CONJUNTO | MINIFS |
| REDONDEAR | ROUND | REDONDEAR.MAS / .MENOS | ROUNDUP / ROUNDDOWN |
| ENTERO | INT | RESIDUO | MOD |
| SUMAPRODUCTO | SUMPRODUCT | SUBTOTALES | SUBTOTAL |
| FECHA | DATE | HOY / AHORA | TODAY / NOW |
| AÑO / MES / DIA | YEAR / MONTH / DAY | FIN.MES / FECHA.MES | EOMONTH / EDATE |
| DIAS.LAB | NETWORKDAYS | DIASEM | WEEKDAY |
| TEXTO | TEXT | VALOR | VALUE |
| CONCATENAR | CONCATENATE | UNIRCADENAS | TEXTJOIN |
| IZQUIERDA / DERECHA / EXTRAE | LEFT / RIGHT / MID | LARGO | LEN |
| ESPACIOS | TRIM | SUSTITUIR | SUBSTITUTE |
| HALLAR / ENCONTRAR | SEARCH / FIND | MAYUSC / MINUSC | UPPER / LOWER |
| ESBLANCO / ESERROR / ESNUMERO | ISBLANK / ISERROR / ISNUMBER | | |
| VNA / TIR | NPV / IRR | VNA.NO.PER / TIR.NO.PER | XNPV / XIRR |
| PAGO / VA / VF / TASA | PMT / PV / FV / RATE | | |
| FILTRAR / ORDENAR / ORDENARPOR | FILTER / SORT / SORTBY | UNICOS / SECUENCIA | UNIQUE / SEQUENCE |
| DESREF / INDIRECTO | OFFSET / INDIRECT | TRANSPONER | TRANSPOSE |
| FILA / COLUMNA | ROW / COLUMN | AGREGAR | AGGREGATE |

## Matrices dinámicas (Excel 365)
- `FILTER`, `UNIQUE`, `SORT`, `SEQUENCE`, `XLOOKUP` con varios resultados, etc. se escriben en **una sola celda** y el resultado se desborda (spill) hacia abajo y a la derecha.
- Si el área de desborde tiene algo, aparece `#SPILL!`. Comprueba que esté vacía antes.
- Para referirte al resultado completo usa `A2#` (operador de rango desbordado).
- No escribas la misma fórmula en todas las celdas del área de desborde.
- `@` (intersección implícita) aparece cuando un libro antiguo se abre en 365. No lo quites sin entender por qué está.
- En Excel 2019 o anteriores estas funciones no existen (`#NAME?`). Si el libro debe abrirse en versiones viejas, usa INDEX/MATCH y SUMIFS.

## Funciones volátiles
`OFFSET`, `INDIRECT`, `TODAY`, `NOW`, `RAND`, `RANDBETWEEN`, `CELL`, `INFO` se recalculan con cualquier cambio. En modelos grandes vuelven lento el libro y ocultan dependencias (INDIRECT con texto no se actualiza al insertar filas). Prefiere INDEX, XLOOKUP o CHOOSE. Para una fecha fija usa una celda de supuestos, no `TODAY()`.

## Referencias
- Relativas `A1`, absolutas `$A$1`, mixtas `$A1` / `A$1`. Al copiar con `copiar_rango` las relativas se desplazan: ancla con `$` las tasas y supuestos.
- Mejor aún, nombres definidos (`Tasa_desc`) o referencias estructuradas de tabla (`TVentas[Monto]`).
- Referencia a otra hoja con espacios o caracteres especiales: `='Flujo de caja'!B5` (comillas simples).
- Referencias a otros libros (`[Libro.xlsx]Hoja!A1`) son frágiles: evítalas salvo pedido explícito.
- Referencias circulares: Excel las rechaza salvo que esté activado el cálculo iterativo. Evítalas (ver skill tres-estados).

## Errores
| Error | Causa habitual |
|---|---|
| `#NAME?` | función en español, nombre definido inexistente, texto sin comillas, función no disponible en esa versión |
| `#REF!` | referencia a celdas borradas o fuera de la hoja |
| `#VALUE!` | tipo incorrecto (texto donde va número, p. ej. número guardado como texto) |
| `#DIV/0!` | división entre cero o celda vacía |
| `#N/A` | búsqueda sin resultado (puede ser esperado: maneja con IFNA o el 4.º argumento de XLOOKUP) |
| `#NUM!` | número inválido (IRR que no converge, raíz de negativo) |
| `#SPILL!` | área de desborde ocupada |
| `#CALC!` | matriz vacía (FILTER sin resultados: usa su 3.er argumento) |
| `#NULL!` | intersección vacía (espacio en lugar de coma o dos puntos) |

No ocultes errores con IFERROR de forma general: tapa errores reales. Úsalo solo donde el error sea esperado y explica por qué.

## Cálculo
- Si el libro está en cálculo manual (`application.calculationMode`), los valores leídos tras escribir pueden estar desactualizados. Avisa al usuario en vez de cambiar el modo por tu cuenta.
- Límites: fórmula de hasta 8.192 caracteres, 64 niveles de anidamiento, 255 argumentos por función.

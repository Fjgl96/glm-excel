---
name: office-js
description: Cómo escribir Office.js correcto y eficiente para ejecutar_officejs: load/sync, lotes, NullObject, límites de tamaño, cálculo, errores frecuentes, diferencias web/escritorio y deshacer.
---
# Office.js: patrones y trampas

## Modelo de proxy: load y sync
- Los objetos (`range`, `worksheet`) son proxies. Sus propiedades no existen hasta `x.load("prop")` + `await context.sync()`.
- Las escrituras (`range.values = ...`, `format.fill.color = ...`) se encolan y se envían en el siguiente `sync`.
- **Nunca hagas `sync` dentro de un bucle.** Encola todo y haz un solo sync. Con 1.000 celdas, 1.000 syncs tardan minutos; uno tarda menos de un segundo.

```js
// Mal: un sync por fila
for (let i = 0; i < n; i++) { const r = s.getRange("A" + (i + 1)); r.load("values"); await context.sync(); }
// Bien: una lectura del bloque completo
const r = s.getRange("A1:A" + n); r.load("values"); await context.sync();
```

- Escribe matrices 2D con la misma forma que el rango: `getRange("A1:C2").values = [[1,2,3],[4,5,6]]`. Si la forma no coincide, da `InvalidArgument`.
- Un valor para todo el rango: `range.values = [[0]]` no rellena todo el rango; usa la matriz completa o `range.formulas` con la fórmula en la primera celda y `copyFrom` / `autoFill`.

## Objetos que pueden no existir
- `getItem("Hoja")` lanza `ItemNotFound` si no existe. Usa `getItemOrNullObject` y comprueba `isNullObject` después del sync.
- `getUsedRange()` lanza error en hoja vacía; `getUsedRangeOrNullObject(true)` no. El `true` ignora celdas que solo tienen formato.

## Tamaño y rendimiento
- Excel en la web limita cada request y respuesta a unos 5 MB. Lee y escribe por bloques (p. ej. 5.000 a 20.000 celdas).
- Escrituras grandes: `context.application.suspendApiCalculationUntilNextSync()` antes de escribir evita recalcular en cada cambio.
- `range.getSpecialCells(...)`, `findAll` y `getUsedRange(true)` son más baratos que leer toda la hoja.
- `values`, `formulas`, `numberFormat`, `text` y `valueTypes` se pueden cargar juntos en un solo `load`.

## Propiedades y unidades
- `format.columnWidth`, `format.rowHeight`, `font.size`: **puntos**. Ver la guía unidades-y-dimensiones.
- `numberFormat` y `formulas`: invariantes (en-US). `numberFormatLocal` y `formulasLocal`: idioma del usuario.
- `values` de una fecha: número de serie. `text`: lo que se ve.
- `valueTypes`: `Empty`, `String`, `Double`, `Boolean`, `Error`, `Integer`, `Richvalue`. Útil para detectar números guardados como texto.
- Alineación: `horizontalAlignment` = `General | Left | Center | Right | Fill | Justify | CenterAcrossSelection | Distributed`; `verticalAlignment` = `Top | Center | Bottom | Justify | Distributed`.

## Recetas
```js
// Inmovilizar encabezados
s.freezePanes.freezeRows(1);
// Formato condicional numérico (rojo si < 0). El formato cuelga de la propiedad del tipo: cellValue
const cf = r.conditionalFormats.add(Excel.ConditionalFormatType.cellValue);
cf.cellValue.format.font.color = "#C00000";
cf.cellValue.rule = { formula1: "0", operator: "LessThan" };
// Formato condicional de texto (controles OK / REVISAR). Tipo containsText → propiedad textComparison
const ok = r.conditionalFormats.add(Excel.ConditionalFormatType.containsText);
ok.textComparison.format.font.color = "#006100"; ok.textComparison.format.fill.color = "#C6EFCE";
ok.textComparison.rule = { operator: Excel.ConditionalTextOperator.contains, text: "OK" };
const mal = r.conditionalFormats.add(Excel.ConditionalFormatType.containsText);
mal.textComparison.format.font.color = "#9C0006"; mal.textComparison.format.fill.color = "#FFC7CE";
mal.textComparison.rule = { operator: Excel.ConditionalTextOperator.contains, text: "REVISAR" };
// Con fórmula (la más flexible). Tipo custom → propiedad custom; la fórmula es relativa a la primera celda
const cu = r.conditionalFormats.add(Excel.ConditionalFormatType.custom);
cu.custom.rule.formula = '=ABS(C41)>0.005';
cu.custom.format.font.color = "#9C0006";
// Validación de lista
r.dataValidation.rule = { list: { inCellDropDown: true, source: "=Listas!$A$2:$A$10" } };
// Nombre definido
context.workbook.names.add("Tasa_desc", s.getRange("B3"));
// Ordenar
r.sort.apply([{ key: 1, ascending: false }], true /* tiene encabezados */);
// Gráfico
const ch = s.charts.add(Excel.ChartType.columnClustered, s.getRange("A1:B13"), Excel.ChartSeriesBy.columns);
ch.setPosition("D2", "K18"); ch.title.text = "Ventas";
// Bordes
["EdgeTop","EdgeBottom"].forEach(b => { r.format.borders.getItem(b).style = "Continuous"; });
// Centrar sin combinar
r.format.horizontalAlignment = "CenterAcrossSelection";
```

## Errores frecuentes de la API
| Código | Qué suele significar |
|---|---|
| `InvalidArgument` | forma de matriz distinta al rango, dirección inválida, fórmula mal escrita (`;` o nombres en español) |
| `ItemNotFound` | hoja, tabla o nombre que no existe (revisa mayúsculas y espacios) |
| `InvalidOperation` | operación no permitida: escribir dentro de una tabla dinámica, en un área de desborde, sobre celdas combinadas parcialmente |
| `AccessDenied` / `InvalidOperationInCellEditMode` | hoja protegida, o el usuario está editando una celda (pídele que pulse Enter o Esc) |
| `PropertyNotLoaded` | olvidaste `load` + `sync` antes de leer |
| `GeneralException` | a menudo, request demasiado grande: divide en bloques |
| `ApiNotFound` | la versión de Excel no soporta esa API (requirement set) |
| `Cannot read/set properties of undefined` en formato condicional | se usó la propiedad de otro tipo: `cellValue` → `cf.cellValue`, `containsText` → `cf.textComparison`, `custom` → `cf.custom` |

## Requirement sets y versiones
- Excel 365 (web, Windows, Mac) tiene las APIs recientes. Excel 2016/2019 perpetuo solo hasta ExcelApi 1.x antiguo.
- Si una API puede no existir, protégela: `if (Office.context.requirements.isSetSupported("ExcelApi", "1.13")) { ... }`.
- Algunas cosas no existen en la API o son limitadas: macros VBA, tablas de datos de análisis Y si, Solver, Power Query (limitado), algunos tipos de gráficos.

## Deshacer
No supongas que el usuario puede deshacer con Ctrl+Z. Muchas operaciones de Office.js no entran en la pila de deshacer o la vacían. Por eso: confirma antes de cambios grandes, no borres sin pedido, y para cambios masivos ofrece hacer primero una copia de la hoja (`worksheet.copy()`).

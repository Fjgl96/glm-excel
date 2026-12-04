---
name: modelo-dcf
description: Valorizar una empresa por flujo de caja descontado (FCFF, WACC, valor terminal, valor por acción y tabla de sensibilidad WACC vs g). Trae la receta exacta celda por celda en una sola hoja «DCF».
---
# Modelo DCF: receta paso a paso

Sigue esta receta AL PIE DE LA LETRA. Todo va en una hoja «DCF». No la rediseñes en tu razonamiento: copia el bloque del paso que toca, ajusta solo los números de entrada y ejecútalo.

## Antes de empezar
- Sin datos del usuario: NO preguntes; usa los valores por defecto (montos en millones). Con datos: cámbialos SOLO en la columna B, filas 3 a 14.
- Si el usuario tiene datos históricos en el libro, léelos primero y usa el último año como «Ventas del año base».
- Si ya existe una hoja «DCF» con contenido, pregunta con preguntar_usuario: «Reemplazarla», «Crear DCF2», «Cancelar».

## Plan (plan_pasos junto con el paso 1)
1. Supuestos · 2. Proyección (año 1) · 3. Extender a 5 años · 4. Valoración · 5. Sensibilidad · 6. Formato · 7. Verificación

## Paso 1. Supuestos
escribir_rango hoja "DCF", rango "A1" (14 filas x 3 columnas):
```json
[["Valoración por DCF (montos en millones de S/)","",""],
 ["Supuesto","Valor","Nota"],
 ["Ventas del año base",1000,"último año real"],
 ["Crecimiento anual de ventas",0.08,"%"],
 ["Margen EBITDA",0.2,"% de ventas"],
 ["Depreciación y amortización (D&A)",0.04,"% de ventas"],
 ["Capex",0.05,"% de ventas"],
 ["Capital de trabajo",0.1,"% del aumento de ventas"],
 ["Tasa de impuestos",0.295,"%"],
 ["WACC",0.11,"%"],
 ["Crecimiento a perpetuidad (g)",0.03,"%"],
 ["Deuda neta",300,"millones"],
 ["Acciones en circulación",100,"millones"],
 ["Paso de la tabla de sensibilidad",0.005,"%"]]
```

## Paso 2. Proyección: año base (B) y año 1 (C)
escribir_rango hoja "DCF", rango "A15" (13 filas x 3 columnas):
```json
[["Año",0,"=B15+1"],
 ["Ventas","=B3","=B16*(1+$B$4)"],
 ["EBITDA","","=C16*$B$5"],
 ["D&A","","=-C16*$B$6"],
 ["EBIT","","=C17+C18"],
 ["Impuestos sobre EBIT","","=-MAX(0,C19)*$B$9"],
 ["NOPAT","","=C19+C20"],
 ["Más D&A","","=-C18"],
 ["Menos capex","","=-C16*$B$7"],
 ["Menos aumento de capital de trabajo","","=-(C16-B16)*$B$8"],
 ["Flujo de caja libre (FCFF)","","=SUM(C21:C24)"],
 ["Factor de descuento","","=1/(1+$B$10)^C15"],
 ["Valor presente del FCFF","","=C25*C26"]]
```

## Paso 3. Extender a los años 2 a 5
copiar_rango hoja_origen "DCF", origen "C15:C27", destino "D15:G27", tipo "formulas".

## Paso 4. Valoración
escribir_rango hoja "DCF", rango "A29" (10 filas x 2 columnas):
```json
[["Valoración",""],
 ["Suma del VP de los FCFF","=SUM(C27:G27)"],
 ["Valor terminal (Gordon)","=G25*(1+B11)/(B10-B11)"],
 ["VP del valor terminal","=B31*G26"],
 ["Valor de la empresa","=B30+B32"],
 ["Menos deuda neta","=B12"],
 ["Valor del patrimonio","=B33-B34"],
 ["Valor por acción","=B35/B13"],
 ["% del valor que viene del terminal","=B32/B33"],
 ["Control: WACC mayor que g (debe ser TRUE)","=B10>B11"]]
```

## Paso 5. Sensibilidad del valor por acción (filas: WACC, columnas: g)
1. escribir_rango hoja "DCF", rango "A40" (3 filas x 2 columnas):
```json
[["Sensibilidad del valor por acción (filas: WACC, columnas: g)",""],
 ["WACC \\ g","=$B$11+(COLUMN()-COLUMN($D$41))*$B$14"],
 ["=$B$10+(ROW()-ROW($A$44))*$B$14","=(SUMPRODUCT($C$25:$G$25/(1+$A42)^$C$15:$G$15)+$G$25*(1+B$41)/($A42-B$41)/(1+$A42)^$G$15-$B$12)/$B$13"]]
```
2. copiar_rango hoja_origen "DCF", origen "B41:B42", destino "C41:F42", tipo "formulas".
3. copiar_rango hoja_origen "DCF", origen "A42:F42", destino "A43:F46", tipo "formulas".

## Paso 6. Formato (una sola llamada)
ejecutar_officejs con descripcion "Formato del DCF" y exactamente este codigo:
```js
const s = context.workbook.worksheets.getItem("DCF");
const nf = (dir, filas, cols, f) => { s.getRange(dir).numberFormat = Array.from({ length: filas }, () => Array(cols).fill(f)); };
s.getRange("A1").format.font.set({ bold: true, size: 13 });
["A2:C2", "A15:G15", "A29:B29", "A41:F41"].forEach((d) => { const r = s.getRange(d); r.format.font.bold = true; r.format.fill.color = "#D9E1F2"; });
const ent = s.getRange("B3:B14"); ent.format.font.color = "#0000FF"; ent.format.fill.color = "#FFF2CC";
nf("B3", 1, 1, "#,##0"); nf("B4:B11", 8, 1, "0.0%"); nf("B12:B13", 2, 1, "#,##0"); nf("B14", 1, 1, "0.0%");
nf("B16:G25", 10, 6, "#,##0.0;(#,##0.0);-"); nf("C26:G26", 1, 5, "0.000"); nf("C27:G27", 1, 5, "#,##0.0");
nf("B30:B35", 6, 1, "#,##0.0"); nf("B36", 1, 1, "#,##0.00"); nf("B37", 1, 1, "0.0%");
nf("B41:F41", 1, 5, "0.0%"); nf("A42:A46", 5, 1, "0.0%"); nf("B42:F46", 5, 5, "#,##0.00");
["A25:G25", "A33:B33", "A36:B36"].forEach((d) => { s.getRange(d).format.font.bold = true; });
s.getRange("D44").format.fill.color = "#E2EFDA";
s.getRange("A:G").format.autofitColumns();
s.activate();
await context.sync();
return "ok";
```

## Paso 7. Verificación
leer_rango hoja "DCF", rango "A29:F46". Comprueba:
- B38 = TRUE (WACC > g). Si no, avísale al usuario: el valor terminal no tiene sentido.
- El centro de la tabla (D44) es igual al valor por acción (B36).
- Sin errores de Excel. Si % del terminal (B37) > 75%, adviértelo en la respuesta.
- Con los valores por defecto: FCFF año 1 ≈ 103.0 y año 5 ≈ 140.2; suma VP ≈ 439.7; valor terminal ≈ 1,804.6; valor de la empresa ≈ 1,510.6; patrimonio ≈ 1,210.6; valor por acción ≈ 12.11; % terminal ≈ 70.9%.

## Paso 8. Respuesta final
Marca el plan como hecho y responde con 4 a 6 viñetas: valor de la empresa, patrimonio y por acción (con lo que LEÍSTE), % del terminal, rango de la sensibilidad (mínimo y máximo de B42:F46) y los supuestos a validar (crecimiento, margen, WACC, g).

## Variantes
- Más años: copia la columna G a la derecha y cambia G por la nueva última columna en B30 a B32 y en la fórmula de B42 (luego vuelve a copiarla).
- Convención de medio año (si el usuario la pide): en C26 usa `=1/(1+$B$10)^(C15-0.5)` y vuelve a copiar a D26:G26.
- Valor terminal por múltiplo: escribe «Múltiplo EV/EBITDA» en D3 y el valor en E3 (entrada en azul) y usa `=G17*$E$3` en B31.

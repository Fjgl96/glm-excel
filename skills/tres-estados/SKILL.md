---
name: tres-estados
description: Modelo integrado de tres estados financieros (resultados, balance y flujo de efectivo) a 5 años que cuadra, con controles. Trae la receta exacta celda por celda en una sola hoja «3E».
---
# Tres estados integrados: receta paso a paso

Si el usuario trabaja sobre fuentes reales, necesita un modelo por segmentos o pide una evaluación de M&A, consulta además `modelo-banca-inversion`. Sus reglas de fuentes y supuestos prevalecen sobre los valores ilustrativos de esta receta.

Sigue esta receta AL PIE DE LA LETRA. Todo va en una hoja «3E», con años en columnas (B = año 0, C a G = años 1 a 5). No la rediseñes en tu razonamiento: copia el bloque del paso que toca, ajusta solo los números de entrada y ejecútalo.

## Antes de empezar
- Sin datos: NO preguntes; usa los valores por defecto. Con datos del usuario: cámbialos solo en B3:B16 (supuestos) y en el balance inicial B32:B35, B37 y B38. El patrimonio inicial (B39) se calcula para que el balance cuadre.
- Si ya existe una hoja «3E» con contenido, pregunta con preguntar_usuario: «Reemplazarla», «Crear 3E2», «Cancelar».

## Plan (plan_pasos junto con el paso 1)
1. Supuestos · 2. Estado de resultados · 3. Balance · 4. Flujo de efectivo · 5. Extender a 5 años · 6. Formato · 7. Verificación

## Paso 1. Supuestos
escribir_rango hoja "3E", rango "A1" (16 filas x 3 columnas):
```json
[["Modelo de tres estados (montos en miles de S/)","",""],
 ["Supuesto","Valor","Nota"],
 ["Ventas del año base",1000,"año 0"],
 ["Crecimiento de ventas",0.08,"% anual"],
 ["Costo de ventas",0.6,"% de ventas"],
 ["Gastos operativos",0.2,"% de ventas"],
 ["Depreciación",0.1,"% del activo fijo del año anterior"],
 ["Capex",0.06,"% de ventas"],
 ["Días de cobro (DSO)",45,"días"],
 ["Días de inventario (DIO)",60,"días"],
 ["Días de pago (DPO)",40,"días"],
 ["Tasa de interés de la deuda",0.09,"% sobre la deuda inicial del año"],
 ["Amortización de deuda",50,"por año"],
 ["Dividendos",0.3,"% de la utilidad neta"],
 ["Tasa de impuestos",0.295,"%"],
 ["Días del año",365,"días"]]
```

## Paso 2. Estado de resultados (año 0 y año 1)
escribir_rango hoja "3E", rango "A18" (12 filas x 3 columnas):
```json
[["Año",0,"=B18+1"],
 ["Ventas","=B3","=B19*(1+$B$4)"],
 ["Costo de ventas","","=-C19*$B$5"],
 ["Utilidad bruta","","=C19+C20"],
 ["Gastos operativos","","=-C19*$B$6"],
 ["EBITDA","","=C21+C22"],
 ["Depreciación","","=-B35*$B$7"],
 ["EBIT","","=C23+C24"],
 ["Intereses","","=-B38*$B$12"],
 ["Utilidad antes de impuestos","","=C25+C26"],
 ["Impuestos","","=-MAX(0,C27)*$B$15"],
 ["Utilidad neta","","=C27+C28"]]
```

## Paso 3. Balance (año 0 = saldos iniciales, año 1 = fórmulas)
escribir_rango hoja "3E", rango "A31" (11 filas x 3 columnas):
```json
[["Balance general","",""],
 ["Caja",100,"=C55"],
 ["Cuentas por cobrar",120,"=C19*$B$9/$B$16"],
 ["Inventario",100,"=-C20*$B$10/$B$16"],
 ["Activo fijo neto",600,"=B35-C50+C24"],
 ["Total activos","=SUM(B32:B35)","=SUM(C32:C35)"],
 ["Cuentas por pagar",70,"=-C20*$B$11/$B$16"],
 ["Deuda",400,"=MAX(0,B38-$B$13)"],
 ["Patrimonio","=B36-B37-B38","=B39+C29+C52"],
 ["Total pasivo y patrimonio","=SUM(B37:B39)","=SUM(C37:C39)"],
 ["Control: activos - pasivo y patrimonio (debe ser 0)","=ROUND(B36-B40,2)","=ROUND(C36-C40,2)"]]
```

## Paso 4. Flujo de efectivo (año 1)
escribir_rango hoja "3E", rango "A43" (13 filas x 3 columnas):
```json
[["Flujo de efectivo","",""],
 ["Utilidad neta","","=C29"],
 ["Más depreciación","","=-C24"],
 ["Menos aumento de cuentas por cobrar","","=-(C33-B33)"],
 ["Menos aumento de inventario","","=-(C34-B34)"],
 ["Más aumento de cuentas por pagar","","=C37-B37"],
 ["Flujo operativo","","=SUM(C44:C48)"],
 ["Capex","","=-C19*$B$8"],
 ["Amortización de deuda","","=C38-B38"],
 ["Dividendos","","=-MAX(0,C29)*$B$14"],
 ["Flujo neto de caja","","=C49+C50+C51+C52"],
 ["Caja inicial","","=B32"],
 ["Caja final","","=C54+C53"]]
```

## Paso 5. Extender a los años 2 a 5
copiar_rango hoja_origen "3E", origen "C18:C55", destino "D18:G55", tipo "formulas".

## Paso 6. Formato (una sola llamada)
ejecutar_officejs con descripcion "Formato del modelo de tres estados" y exactamente este codigo:
```js
const s = context.workbook.worksheets.getItem("3E");
const nf = (dir, filas, cols, f) => { s.getRange(dir).numberFormat = Array.from({ length: filas }, () => Array(cols).fill(f)); };
s.getRange("A1").format.font.set({ bold: true, size: 13 });
["A2:C2", "A18:G18", "A31:G31", "A43:G43"].forEach((d) => { const r = s.getRange(d); r.format.font.bold = true; r.format.fill.color = "#D9E1F2"; });
const ent = s.getRange("B3:B16"); ent.format.font.color = "#0000FF"; ent.format.fill.color = "#FFF2CC";
const ini = s.getRange("B32:B35"); ini.format.font.color = "#0000FF"; ini.format.fill.color = "#FFF2CC";
const ini2 = s.getRange("B37:B38"); ini2.format.font.color = "#0000FF"; ini2.format.fill.color = "#FFF2CC";
nf("B3", 1, 1, "#,##0"); nf("B4:B8", 5, 1, "0.0%"); nf("B9:B11", 3, 1, "0"); nf("B12", 1, 1, "0.0%");
nf("B13", 1, 1, "#,##0"); nf("B14:B15", 2, 1, "0.0%"); nf("B16", 1, 1, "0");
nf("B19:G29", 11, 6, "#,##0;(#,##0);-"); nf("B32:G41", 10, 6, "#,##0;(#,##0);-"); nf("C44:G55", 12, 5, "#,##0;(#,##0);-");
["A29:G29", "A36:G36", "A40:G40", "A49:G49", "A55:G55"].forEach((d) => { s.getRange(d).format.font.bold = true; });
s.getRange("A41:G41").format.font.color = "#107C41";
s.freezePanes.freezeColumns(1); // solo la columna de etiquetas (cada estado repite su fila de años)
s.getRange("A:G").format.autofitColumns();
s.activate();
await context.sync();
return "ok";
```

## Paso 7. Verificación
leer_rango hoja "3E", rango "A41:G41" y luego "A29:G29" y "A55:G55". Comprueba:
- Todo el control (B41:G41) vale 0. Si algún año no cuadra, revisa en ese año: Caja = caja final del flujo, Patrimonio = anterior + utilidad − dividendos, Activo fijo = anterior + capex − depreciación.
- Sin errores de Excel ni caja final negativa. Si la caja final es negativa, avísale al usuario (necesita financiamiento).
- Con los valores por defecto: utilidad neta año 1 ≈ 84.6 y año 5 ≈ 148.9; caja final año 1 ≈ 85.8 y año 5 ≈ 105.9; total activos año 5 ≈ 1,102.6.

## Paso 8. Respuesta final
Marca el plan como hecho y responde con 4 a 6 viñetas: qué construiste y dónde, utilidad neta y caja final del año 1 y del año 5 (con lo que LEÍSTE), que el balance cuadra en todos los años y los supuestos clave a validar.

## Notas
- Los intereses usan la deuda inicial de cada año para evitar referencias circulares. Si el usuario pide intereses sobre deuda promedio, explícale que crea circularidad y que requiere activar el cálculo iterativo.
- Para más años, copia la columna G a la derecha (origen G18:G55).
- Esta receta es anual y simple: el inventario y las cuentas por pagar salen del costo de ventas porque aquí todo el costo es mercadería. Si el usuario pide un modelo mensual o con detalle de costos (planilla, alquiler, flota), sigue la sección «Partidas que suelen salir mal» de estandares-modelado: inventario y CxP solo sobre la mercadería, depreciación sumada de vuelta en el flujo con su activo fijo, balance de apertura coherente con los días de rotación, caja mínima y fechas reales en los encabezados.
- Antes de la respuesta final, corre diagnostico_libro: si aparece control_tautologico, supuesto_sin_uso o unidades_sospechosas, corrígelo antes de decir que el modelo está listo.

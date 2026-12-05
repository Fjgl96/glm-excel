---
name: proyecto-inmobiliario
description: Modelo de factibilidad de un proyecto inmobiliario (venta de departamentos u oficinas; también renta): supuestos, flujo de caja trimestral, VAN, TIR, margen y exposición de caja. Trae la receta exacta celda por celda.
---
# Proyecto inmobiliario: receta paso a paso

Sigue esta receta AL PIE DE LA LETRA. Ya trae el mapa de celdas, las fórmulas y el orden. No la rediseñes ni la planifiques entera en tu razonamiento: copia el bloque del paso que toca, ajusta solo los números de entrada y ejecútalo.

## Antes de empezar (sin gastar pasos)
- Pedido «pequeño», «rápido», «de ejemplo» o sin datos: NO preguntes nada. Usa los valores por defecto. El usuario los cambia luego en las celdas azules.
- Si el usuario da datos (área, precio, costo por m², plazos, tasa, moneda), cámbialos SOLO en la columna B de Supuestos (filas 3 a 16). Fórmulas y estructura no cambian.
- Moneda por defecto: S/. Si el usuario usa otra (USD, $, €) o la tiene en sus preferencias, reemplaza «S/» en los títulos.
- Mira el RESUMEN DEL LIBRO: si ya existen hojas «Supuestos», «Flujo» o «Resumen» con contenido, usa preguntar_usuario con las opciones «Reemplazarlas», «Crear con otros nombres (Supuestos2, Flujo2, Resumen2)» y «Cancelar». Con otros nombres, cambia también los nombres de hoja dentro de las fórmulas.

## Plan (llama a plan_pasos junto con el paso 1)
1. Supuestos · 2. Flujo (primera columna) · 3. Extender a 12 trimestres · 4. Resumen e indicadores · 5. Formato · 6. Verificación

## Paso 1. Supuestos
escribir_rango con hoja "Supuestos", rango "A1" y estos valores (23 filas x 3 columnas):
```json
[["Supuestos del proyecto (montos en S/)","",""],
 ["Concepto","Valor","Unidad"],
 ["Área del terreno",500,"m²"],
 ["Costo del terreno por m²",1000,"S/ por m²"],
 ["Área construida",1250,"m²"],
 ["Eficiencia (área vendible / construida)",0.8,"%"],
 ["Precio de venta por m² vendible",5100,"S/ por m²"],
 ["Costo de construcción por m² construido",2400,"S/ por m²"],
 ["Costos indirectos (% de la construcción)",0.12,"%"],
 ["Comisiones y marketing (% de las ventas)",0.03,"%"],
 ["Impuesto a la renta",0.295,"%"],
 ["Tasa de descuento anual",0.14,"%"],
 ["Trimestre de inicio de obra",1,"trimestre (0 = hoy)"],
 ["Duración de la obra",6,"trimestres"],
 ["Trimestre de inicio de cobros",2,"trimestre"],
 ["Duración de los cobros",7,"trimestres"],
 ["","",""],
 ["Cálculos (no editar)","",""],
 ["Área vendible","=B5*B6","m²"],
 ["Ventas totales","=B19*B7","S/"],
 ["Costo del terreno","=B3*B4","S/"],
 ["Costo de construcción","=B5*B8","S/"],
 ["Tasa de descuento trimestral","=(1+B12)^(1/4)-1","%"]]
```

## Paso 2. Flujo: títulos, totales y la PRIMERA columna de periodo (C = trimestre 0)
escribir_rango con hoja "Flujo", rango "A1" y estos valores (13 filas x 3 columnas):
```json
[["Flujo de caja del proyecto (trimestral, S/)","",""],
 ["Trimestre","Total","=COLUMN()-COLUMN($C$2)"],
 ["Obra en curso (1 = sí)","","=IF(AND(C$2>=Supuestos!$B$13,C$2<Supuestos!$B$13+Supuestos!$B$14),1,0)"],
 ["Cobro de ventas (1 = sí)","","=IF(AND(C$2>=Supuestos!$B$15,C$2<Supuestos!$B$15+Supuestos!$B$16),1,0)"],
 ["Ingresos por ventas","=SUM(C5:N5)","=Supuestos!$B$20*C4/Supuestos!$B$16"],
 ["Terreno","=SUM(C6:N6)","=IF(C$2=0,-Supuestos!$B$21,0)"],
 ["Construcción","=SUM(C7:N7)","=-Supuestos!$B$22*C3/Supuestos!$B$14"],
 ["Costos indirectos","=SUM(C8:N8)","=C7*Supuestos!$B$9"],
 ["Comisiones y marketing","=SUM(C9:N9)","=-C5*Supuestos!$B$10"],
 ["Flujo antes de impuestos","=SUM(C10:N10)","=SUM(C5:C9)"],
 ["Impuesto a la renta","=SUM(C11:N11)","=IF(C$2=Supuestos!$B$15+Supuestos!$B$16-1,-Supuestos!$B$11*MAX(0,$B$10),0)"],
 ["Flujo neto","=SUM(C12:N12)","=C10+C11"],
 ["Flujo acumulado","","=SUM($C$12:C12)"]]
```

## Paso 3. Extender a los trimestres 1 a 11
copiar_rango con hoja_origen "Flujo", origen "C2:C13", destino "D2:N13", tipo "formulas".

## Paso 4. Resumen
escribir_rango con hoja "Resumen", rango "A1" y estos valores (14 filas x 2 columnas):
```json
[["Resumen del proyecto (S/)",""],
 ["Indicador","Valor"],
 ["Ventas totales","=Flujo!B5"],
 ["Costo total","=-SUM(Flujo!B6:B9)"],
 ["Utilidad antes de impuestos","=Flujo!B10"],
 ["Impuesto a la renta","=-Flujo!B11"],
 ["Utilidad neta","=Flujo!B12"],
 ["Margen neto sobre ventas","=IF(B3=0,0,B7/B3)"],
 ["VAN a la tasa de descuento","=Flujo!C12+NPV(Supuestos!B23,Flujo!D12:N12)"],
 ["TIR trimestral","=IRR(Flujo!C12:N12)"],
 ["TIR anual","=(1+B10)^4-1"],
 ["Exposición máxima de caja","=-MIN(Flujo!C13:N13)"],
 ["Control: ventas cobradas dentro del horizonte (debe ser 0)","=ROUND(Flujo!B5-Supuestos!B20,2)"],
 ["Control: obra pagada dentro del horizonte (debe ser 0)","=ROUND(-Flujo!B7-Supuestos!B22,2)"]]
```

## Paso 5. Formato (una sola llamada)
ejecutar_officejs con descripcion "Formato de las tres hojas" y exactamente este codigo:
```js
const H = (n) => context.workbook.worksheets.getItem(n);
const nf = (h, dir, filas, cols, f) => { H(h).getRange(dir).numberFormat = Array.from({ length: filas }, () => Array(cols).fill(f)); };
const titulo = (h) => { const r = H(h).getRange("A1"); r.format.font.bold = true; r.format.font.size = 13; };
const encabezado = (h, dir) => { const r = H(h).getRange(dir); r.format.font.bold = true; r.format.fill.color = "#D9E1F2"; };
titulo("Supuestos"); encabezado("Supuestos", "A2:C2"); encabezado("Supuestos", "A18:C18");
const ent = H("Supuestos").getRange("B3:B16");
ent.format.font.color = "#0000FF"; ent.format.fill.color = "#FFF2CC";
nf("Supuestos", "B3:B5", 3, 1, "#,##0"); nf("Supuestos", "B6", 1, 1, "0.0%"); nf("Supuestos", "B7:B8", 2, 1, "#,##0");
nf("Supuestos", "B9:B12", 4, 1, "0.0%"); nf("Supuestos", "B13:B16", 4, 1, "0"); nf("Supuestos", "B19:B22", 4, 1, "#,##0");
nf("Supuestos", "B23", 1, 1, "0.00%");
titulo("Flujo"); encabezado("Flujo", "A2:N2");
nf("Flujo", "B5:N13", 9, 13, "#,##0;(#,##0);-");
H("Flujo").getRange("A10:N10").format.font.bold = true;
H("Flujo").getRange("A12:N12").format.font.bold = true;
H("Flujo").freezePanes.freezeAt("A1:B2");
titulo("Resumen"); encabezado("Resumen", "A2:B2");
nf("Resumen", "B3:B7", 5, 1, "#,##0"); nf("Resumen", "B8", 1, 1, "0.0%"); nf("Resumen", "B9", 1, 1, "#,##0");
nf("Resumen", "B10:B11", 2, 1, "0.0%"); nf("Resumen", "B12:B14", 3, 1, "#,##0");
["Supuestos", "Flujo", "Resumen"].forEach((h) => H(h).getRange("A:N").format.autofitColumns());
H("Resumen").activate();
await context.sync();
return "ok";
```
Si usaste otros nombres de hoja, cámbialos también en este código.

## Paso 6. Verificación
leer_rango con hoja "Resumen" y rango "A1:B14". Comprueba:
- Las dos filas de control (B13 y B14) valen 0. Si no, el horizonte no alcanza: avísale al usuario que acorte los plazos (filas 13 a 16 de Supuestos) o que pida más trimestres.
- No hay errores (#REF!, #NAME?, #DIV/0!, #NUM!). Si los hay, corrige la celda que los origina y vuelve a leer.
- Con los valores por defecto deben salir: ventas 5,100,000; costo total 4,013,000; utilidad antes de impuestos 1,087,000; impuesto 320,665; utilidad neta 766,335; margen 15.0%; VAN ≈ 461,175; TIR trimestral ≈ 10.8%; TIR anual ≈ 50.8%; exposición máxima 1,060,000. Si cambiaste datos, solo revisa que tengan sentido.

## Paso 7. Respuesta final (sin más herramientas)
Marca todo el plan como hecho y responde con 4 a 6 viñetas con los valores que LEÍSTE:
- Qué hojas construiste: Supuestos (entradas en azul), Flujo (12 trimestres) y Resumen.
- Ventas, utilidad neta y margen.
- VAN, TIR anual y exposición máxima de caja.
- Supuestos clave que el usuario debe validar: precio por m², costo de construcción, plazos de obra y cobro, tasa de descuento.
- Cómo usarlo: cambiar las celdas azules de Supuestos recalcula todo.

## Variantes (solo si el usuario las pide)
- **Mensual**: B23 = `=(1+B12)^(1/12)-1`, plazos en meses (B13 a B16), TIR anual = `=(1+B10)^12-1`. Para más de 12 periodos, copia C2:C13 a un rango más ancho (p. ej. D2:AL13 para 36 meses) y cambia N por la última columna en las fórmulas de las columnas B de Flujo y en Resumen.
- **Renta**: cambia la fila 7 por «Renta mensual por m²», agrega ocupación y un valor de salida (renta anual neta / tasa de capitalización) en el último periodo. Mantén el mismo orden: supuestos → flujo → resumen → formato → verificación.
- **Financiamiento**: agrégalo DESPUÉS de verificar el modelo base, en filas nuevas debajo del flujo (desembolsos, intereses, amortización y flujo del inversionista), con supuestos nuevos en Supuestos filas 25 en adelante.

---
name: implementar-backlog
description: Implementar ítems de la hoja «Backlog» de uno en uno: leer la ubicación, cambiar lo mínimo, comprobar el criterio de aceptación leyendo celdas y dejar evidencia. Trae recetas para los arreglos más comunes.
---
# Implementar un ítem del backlog

Recibes UN ítem: ID, hallazgo, acción, ubicación y criterio de aceptación. Terminas cuando el criterio se cumple en el libro y lo comprobaste leyendo celdas.

## Pasos (plan_pasos con 3 a 5 pasos)
1. Leer antes de tocar. Lee la Ubicación: leer_rango por bloques de ≤ 40 filas; en filas de periodos, patrones_formulas. Anota los valores actuales de las celdas que menciona el criterio («antes»).
2. Decidir el cambio mínimo que cumple la acción. Si la acción trae una alternativa mínima y la ideal obliga a rediseñar el modelo, usa la mínima y dilo en el informe.
3. Escribir, una acción por respuesta:
   - Para cambiar celdas que ya tienen contenido usa sobrescribir=true (el usuario ya aprobó el ítem).
   - En filas de periodos escribe la PRIMERA celda y extiéndela con copiar_rango (tipo "formulas").
   - Supuestos nuevos: en el bloque de supuestos, fuente azul #0000FF y fondo #FFF2CC, con unidad y fuente o nota al lado. Nunca números fijos dentro de fórmulas.
   - Controles nuevos: =IF(condición,"OK","REVISAR") dentro del bloque de controles; si hay bandera global, verifica que su rango los incluya.
   - No borres filas, columnas ni hojas. No insertes filas (desplaza referencias): usa celdas libres al final del bloque o una hoja nueva.
   - Si cambias el selector de escenario para probar, déjalo como estaba.
4. Comprobar. Relee las celdas del criterio y los controles del modelo. Mira errores_excel en cada respuesta de escritura. Si algo se rompió, corrígelo antes de terminar.
5. Informe final (3 a 5 viñetas): qué cambiaste (Hoja!Rango), antes → después de las celdas del criterio, controles afectados y si quedó algo pendiente para el usuario.

## Recetas frecuentes

### Totales anuales con rangos fijos (=SUM(J20:U20), =SUM(V20:AG20)…) → una fórmula copiable
Con meses en J:BQ, fechas de fin de mes en la fila 8 y el año del encabezado en D$7 (si el año es texto, usa --D$7):
- Flujos (suma del año): `=SUMPRODUCT($J20:$BQ20*(YEAR($J$8:$BQ$8)=--D$7))`
- Saldos (cierre del año): `=INDEX($J20:$BQ20,MATCH(DATE(--D$7,12,31),$J$8:$BQ$8,1))`
- Tasas y drivers (promedio del año): `=SUMPRODUCT($J20:$BQ20*(YEAR($J$8:$BQ$8)=--D$7))/SUMPRODUCT(--(YEAR($J$8:$BQ$8)=--D$7))`
Escribe la fórmula en D, cópiala a E:H con copiar_rango y verifica con leer_rango que los totales no cambiaron (mismo valor que antes).

### Tabla de resultados con valores fijos de una corrida vieja
- Fila del escenario activo: enlázala al modelo vivo (=Modelo!D12…).
- Filas de los otros escenarios: el complemento no puede crear tablas de datos (Análisis de hipótesis). Opción A: cambia el selector a cada escenario, lee los resultados, escríbelos como valores con la fecha de la corrida en el título y restaura el selector. Opción B: deja la grilla lista y pide al usuario Datos → Análisis de hipótesis → Tabla de datos.
- Añade un control: =IF(ABS(fila_guardada_del_escenario_activo − modelo_vivo)<0.5,"OK","REVISAR") para que la tabla no vuelva a quedar desactualizada sin aviso.

### Control en REVISAR por un plug o una calibración
Lee la causa (la celda que compara el control). Opciones: recalibrar el insumo que fuerza el plug hasta que el control quede en OK, o poner piso MAX(0, ·) y ajustar el control para que acepte el caso. Verifica después TODOS los controles y la bandera global.

### Paneles inmovilizados de más
ejecutar_officejs: `const s = context.workbook.worksheets.getItem("Modelo"); s.freezePanes.unfreeze(); s.freezePanes.freezeColumns(2); await context.sync(); return "ok";` (ajusta el número de columnas de etiquetas; filas: freezeRows(1) solo si la fila 1 es el encabezado de periodos).

### Índice navegable en una hoja larga
Usa los títulos de mapa_hoja. En una zona libre al inicio (o en una hoja «Índice»), una fila por sección: `=HYPERLINK("#'Modelo'!B40","3. Ingresos")`. Escríbelo con escribir_rango (máximo 40 filas por llamada).

### Detalle de los controles en el resumen
`=IF(bandera="OK","OK",COUNTIF(rango_controles,"REVISAR")&" de "&ROWS(rango_controles)&" controles en REVISAR: "&INDEX(rango_etiquetas,MATCH("REVISAR",rango_controles,0)))`

### Nombres definidos rotos
ejecutar_officejs que los liste primero (`context.workbook.names.load("items/name,items/type,items/formula")`) y luego elimine solo los rotos (`.delete()`); pedirá confirmación al usuario.

### Control de cambios y versión
Hoja «Cambios» con columnas Fecha | Versión | Autor | Cambio | Ítem del backlog, y una celda «Versión» en el encabezado del modelo enlazada a la última fila.

### Sensibilidad
Prepara la grilla: valores del driver en una columna, en la cabecera una fórmula que apunte al resultado (=Valoración!C12), con título y unidades. Las tablas de datos (TABLE) no se pueden crear desde el complemento: indica en el informe que el usuario debe seleccionar la grilla → Datos → Análisis de hipótesis → Tabla de datos → celda de entrada = el supuesto. El verificador dejará el ítem en «Revisar» hasta que eso exista.

### Supuesto fuera de rango (benchmark)
No cambies el valor del caso Base sin que el usuario lo pida: agrega la referencia (fuente, rango razonable) en la nota del supuesto y, si el ítem lo pide, un escenario o fila de sensibilidad con el valor del benchmark. Informa el impacto en los resultados clave (antes → después).

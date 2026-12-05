---
name: estandares-modelado
description: Estándares para construir o modificar modelos financieros en Excel con calidad de revisión senior: estructura, supuestos con escenarios, motor de periodos copiable, controles OK/REVISAR, colores, unidades y documentación.
---
# Estándares de modelado

Úsalos al construir, modificar o revisar un modelo. Son el criterio con el que se juzga la calidad.

## Estructura
- Orden: Resumen → Supuestos → Motor de periodos → Estados (resultados, balance, flujo) → Valoración → Controles → Notas.
- Hojas largas (más de 150 filas): secciones numeradas («4. Clientes») e índice con hipervínculos al inicio.
- Periodos en columnas y conceptos en filas; la columna de etiquetas siempre a la izquierda con la unidad en el título de la sección («S/ miles»).
- Paneles inmovilizados: solo la fila de encabezados de periodos y la columna de etiquetas.

## Supuestos y escenarios
- Una fila por supuesto: Concepto | Escenario 1 | Escenario 2 | Escenario 3 | En uso | Unidad | Fuente o nota.
- «En uso» = INDEX o CHOOSE con UNA celda selectora (lista desplegable). Todo el modelo lee solo la columna «En uso».
- Los escenarios deben diferir en los drivers que mueven el resultado (adquisición, precio, churn, margen, capital), no solo en el volumen.
- Datos externos con fuente, fecha de consulta y si el dato es publicado o estimado.

## Fórmulas
- Una fórmula por fila, copiada en todas las columnas de periodos (misma fórmula relativa). Nada de valores escritos entre fórmulas.
- Sin números fijos dentro de fórmulas, salvo 0, 1, 12, 100, 365 y tolerancias de controles. Factores de escenario, horizontes y tasas van en celdas de supuestos.
- Totales anuales copiables (SUMPRODUCT o SUMIFS sobre la fila de fechas): flujos = suma, saldos = último periodo, tasas = promedio. Nunca un SUM con un rango distinto escrito a mano en cada columna.
- Rampas: interpolación con la fracción del plazo (inicio + (madurez − inicio) × fracción).
- Sin plugs que fuercen resultados; si una calibración es necesaria, con su control.

## Controles
- Bloque de controles al final: balance cuadra, flujo = variación de caja, saldos que no pueden ser negativos, calibraciones y conciliaciones entre formatos.
- Cada control: =IF(condición,"OK","REVISAR"); una bandera global que los cuenta; el resumen muestra la bandera y el detalle de qué falla.
- Las tablas de resultados guardadas (corridas de escenarios) llevan fecha y un control contra el modelo vivo.

## Formato
- Entradas: fuente azul #0000FF y fondo #FFF2CC. Fórmulas: negro. Enlaces a otras hojas: verde. Resultados clave: negrita (o fondo verde claro).
- Montos #,##0;(#,##0);- · porcentajes 0.0% · múltiplos 0.0x · fechas mmm-yy o yyyy-mm-dd. La unidad declarada debe coincidir con el valor (no «mes» si el valor es una fecha).
- Leyenda de colores al inicio del modelo.

## Gobierno del modelo
- Celda «Versión» y hoja «Cambios» (fecha, versión, autor, cambio, ítem del backlog).
- Notas de simplificaciones al pie, cada una con su efecto estimado o con un ítem del backlog.
- Un backlog vivo (hoja «Backlog») con Corregir, Mejorar y Rescatar.

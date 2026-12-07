---
name: formato-y-presentacion
description: Criterio de diseño de hojas: estructura, alineación, celdas combinadas, encabezados, bordes, inmovilizar paneles, impresión y respeto del estilo existente.
---
# Formato y presentación

## Primero, el estilo que ya existe
Antes de dar formato, lee 2 o 3 bloques formateados del libro (`leer_rango` trae formatos de número; `leer_dimensiones`, anchos). Si el libro ya tiene una convención de colores, fuentes, anchos o formatos de número, **imítala**. Las reglas de abajo son para libros nuevos o sin convención.

## Estructura
- Datos tabulares: empiezan en A1 (o A3 con título), una fila de encabezados, sin filas ni columnas vacías en medio. Así funcionan filtros, tablas dinámicas y `getUsedRange`.
- Modelos: Supuestos → Cálculos → Salidas, de preferencia en hojas distintas; periodos en columnas, conceptos en filas.
- Una fórmula por fila, igual en todas las columnas del horizonte. Las excepciones (primer periodo) se marcan.
- Unidades en el encabezado o en una columna: "Ventas (S/ miles)". No mezcles unidades en una fila.

## Alineación
- Números a la derecha (por defecto); no los centres. Texto a la izquierda. Encabezados de columnas numéricas a la derecha, alineados con sus números.
- Mismo número de decimales en toda una columna.
- Sangría (`format.indentLevel`) para subtotales y jerarquías en lugar de espacios al inicio del texto.

## Celdas combinadas: evítalas
Rompen ordenar, filtrar, copiar, autoajustar, seleccionar columnas y muchas operaciones de Office.js (`InvalidOperation`). Para centrar un título sobre varias columnas usa `horizontalAlignment = "CenterAcrossSelection"`. Combina solo si el usuario lo pide expresamente.

## Encabezados y totales
- Encabezados: negrita, relleno suave (`#DDEBF7` o el del libro), borde inferior. `wrapText` si son largos, en lugar de columnas anchas.
- Totales: negrita y borde superior simple (o doble para el total final). No uses colores fuertes.
- Inmoviliza la fila de encabezados en tablas largas (`freezePanes.freezeRows(1)`) y la columna de conceptos en modelos (`freezeAt`).

## Color y estilo
- Pocos colores, con significado: entradas, fórmulas, controles. Evita rellenos saturados.
- Los controles (checks) se ven: verde si cuadra, rojo si no (formato condicional), y un resumen de controles arriba.
- No quites las líneas de la cuadrícula ni cambies la fuente del libro sin pedido.

## Impresión (si el usuario va a imprimir o exportar a PDF)
- `pageLayout.orientation`, área de impresión, ajustar a 1 página de ancho, repetir filas de título.

## Tablas de Excel (ListObject)
Conviértelo en tabla si son datos tabulares que van a crecer o filtrarse: las fórmulas que usan `TVentas[Monto]` se extienden solas. No conviertas en tabla un modelo financiero con periodos en columnas.

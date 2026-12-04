---
name: proyecto-inmobiliario
description: Construir un modelo de factibilidad de un proyecto inmobiliario (venta o renta): supuestos, cronograma, flujo de caja, VAN, TIR y sensibilidad.
---
# Modelo de proyecto inmobiliario

## Estructura (una hoja por bloque)
1. **Supuestos**: terreno (m², costo/m²), área construida y vendible (eficiencia %), costo de construcción/m², costos blandos (% de construcción: diseño, licencias, supervisión), comisiones de venta %, precio de venta/m² o renta/m²/mes, ocupación %, ritmo de ventas (unidades o % por periodo), plazos (meses de preventa, construcción, entrega), financiamiento (deuda % del costo, tasa, plazo), impuestos, tasa de descuento (anual) y moneda.
2. **Cronograma**: periodos en columnas (meses o trimestres); filas con indicadores 1/0 por fase (preventa, construcción, entrega).
3. **Flujo**: ingresos (ventas o rentas), egresos (terreno al inicio, construcción repartida según curva o lineal en la fase de construcción, costos blandos, comisiones, impuestos), flujo antes y después de financiamiento, flujo acumulado.
4. **Resumen**: VAN (=NPV(tasa_periodo, flujos) + flujo_t0), TIR (=IRR o XIRR anualizada), margen sobre ventas, utilidad total, exposición máxima de caja (=MIN(acumulado)), periodo de recuperación.
5. **Sensibilidad**: tabla precio/m² vs costo/m² sobre VAN o TIR (construirla con fórmulas que referencien supuestos alternativos, o con ejecutar_officejs si se requiere una tabla de datos).

## Reglas
- Convierte tasas anuales a la periodicidad: (1+tasa)^(1/12)-1 para meses.
- Ninguna fórmula lleva números fijos; todo sale de Supuestos (nombres definidos recomendados: Precio_m2, Costo_m2, Tasa_desc).
- Entradas en azul con fondo amarillo claro; montos #,##0; % 0.0%.
- Incluye un check: suma de ingresos del flujo = ventas totales del resumen.
- Al final, resume al usuario VAN, TIR, margen y exposición máxima, y lista los supuestos clave que debería validar.

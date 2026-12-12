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

## Supuestos vivos
- Todo supuesto alimenta al menos una fórmula. Un supuesto que nadie usa engaña: si el modelo calcula ese concepto por otro camino (p. ej. «costo de ventas 75 %» en Supuestos, pero el costo sale del detalle y da 80 %), elimina el supuesto o conéctalo, y muestra el valor resultante como dato calculado, no como entrada. diagnostico_libro lo marca como supuesto_sin_uso.
- Ventas y costos con los mismos drivers: si los costos salen de cajas × costo unitario, las ventas salen de cajas × precio. Así el margen es una palanca que se puede mover, no solo un resultado.
- Supuestos que cambian en el tiempo (días de cobro, precios, inflación) van por periodo o por año, no como un único valor para todo el horizonte.
- Una sola base de tiempo: si los periodos son meses calendario, los días salen de la fecha (DAY(EOMONTH(fecha,0))) y las tasas anuales se convierten con (1+tasa)^(1/12)−1, no con /12 y 30 días a la vez.

## Supuestos y escenarios
- Una fila por supuesto: Concepto | Escenario 1 | Escenario 2 | Escenario 3 | En uso | Unidad | Fuente o nota.
- «En uso» = INDEX o CHOOSE con UNA celda selectora (lista desplegable). Todo el modelo lee solo la columna «En uso».
- Los escenarios deben diferir en los drivers que mueven el resultado (adquisición, precio, churn, margen, capital), no solo en el volumen.
- Datos externos con fuente, fecha de consulta y si el dato es publicado o estimado.
- Cada supuesto dice de dónde sale: Proporcionado (lo dio el usuario o un documento), Adoptado (criterio tuyo, con la razón) o Pendiente (falta el dato y va un valor provisional). Agrega una columna «Impacto» (alto, medio o bajo) para los adoptados y pendientes. Resalta los pendientes y cuéntalos en el resumen: el usuario tiene que ver cuánto del resultado descansa en valores provisionales.

## Sensibilidades y puntos de quiebre
- Un supuesto no se ajusta para llegar a un resultado. Si el DSCR, la TIR o el VAN no dan lo esperado, ese es el hallazgo: repórtalo con lo que lo explica. Si el usuario pide ver qué haría falta, es una sensibilidad aparte, no un cambio en el caso base.
- Para «cuánto tiene que valer X para que Y llegue a Z» usa buscar_objetivo sobre el supuesto que mueve el driver. Si quieres mover un driver entero (todo el tráfico, todo el CAPEX), crea una celda palanca neutra (= 1) que lo multiplique y busca sobre ella. La palanca queda en 1 en el caso base, con un control «palanca en 1».
- Si el resultado depende en forma lineal de la entrada (p. ej. el monto de un préstamo con cuotas de capital fijas frente al DSCR de cada año), puedes despejar el límite con una fórmula viva por periodo y tomar el mínimo: se actualiza sola cuando cambian los supuestos. Declara qué ignora (cash sweep, impuesto que no puede ser negativo) y comprueba el resultado poniéndolo en el modelo. Para lo no lineal o para una consulta puntual, usa buscar_objetivo.
- Cuando el usuario pide un monto o un valor que no cumple, muestra lado a lado su caso y el caso que sí cumple, con las mismas fórmulas, en vez de un selector que esconde uno de los dos.
- Una tabla de puntos de quiebre o de escenarios guardada como valores lleva la fecha de captura y un control contra el modelo vivo, para que se vea cuando quedó desactualizada.
- Compara un ratio entre escenarios solo junto con lo que lo explica. Un DSCR que sube en un estrés porque los bancos dejaron de desembolsar no es menos riesgo: va al lado de la deuda, el faltante de financiamiento, el aporte adicional y las curas.

## Fórmulas
- Una fórmula por fila, copiada en todas las columnas de periodos (misma fórmula relativa). Nada de valores escritos entre fórmulas.
- Sin números fijos dentro de fórmulas, salvo 0, 1, 12, 100, 365 y tolerancias de controles. Factores de escenario, horizontes y tasas van en celdas de supuestos.
- Totales anuales copiables (SUMPRODUCT o SUMIFS sobre la fila de fechas): flujos = suma, saldos = último periodo, tasas = promedio. Nunca un SUM con un rango distinto escrito a mano en cada columna.
- Rampas: interpolación con la fracción del plazo (inicio + (madurez − inicio) × fracción).
- Sin plugs que fuercen resultados; si una calibración es necesaria (p. ej. replicar una cifra histórica), con su control y su nota. Calibrar para llegar a un ratio objetivo no es una calibración válida.

## Controles que de verdad controlan
- Un control compara DOS CAMINOS DE CÁLCULO INDEPENDIENTES. Válidos: activo vs. pasivo + patrimonio; caja del flujo vs. caja del balance; suma por filas vs. suma por columnas; total del detalle vs. total del resumen calculado por otra vía; saldos que no pueden ser negativos.
- No sirven (nunca pueden fallar): un total contra la misma suma que lo forma (B136 = B71+B78+… comparado con B71+B78+…), una celda contra su copia (B148 = B136 comparado con B136). Dan una seguridad falsa. diagnostico_libro los marca como control_tautologico.
- Un control de una columna de periodo apunta a su propia columna (el de C compara celdas de C), igual que el resto de la fila.
- No te valides solo: que tus controles digan OK no prueba que el modelo esté bien. Antes de dar por terminado un modelo, corre diagnostico_libro y resuelve control_tautologico, supuesto_sin_uso y unidades_sospechosas.
- Bloque de controles al final: balance cuadra, flujo = variación de caja, saldos que no pueden ser negativos, calibraciones y conciliaciones entre formatos.
- Cada control: =IF(condición,"OK","REVISAR"); una bandera global que los cuenta; el resumen muestra la bandera y el detalle de qué falla.
- Las tablas de resultados guardadas (corridas de escenarios) llevan fecha y un control contra el modelo vivo.

## Circularidad
- Evita el cálculo iterativo. Los intereses van sobre el saldo inicial o sobre el promedio del saldo programado del periodo; el prepago por cash sweep se aplica al cierre y reduce los intereses desde el periodo siguiente. El tamaño de la deuda se calcula con un flujo cuyo impuesto no depende de esos intereses, o se despeja en forma cerrada. Explica la convención en las notas.

## Unidades
- Cada fila declara su unidad (en la etiqueta «(S/)», «(personas)», «(h)» o en una columna Unidad), y cada fórmula debe tener sentido dimensional: costo por hora = costo ÷ horas, no personas ÷ horas. diagnostico_libro marca como unidades_sospechosas un monto que sale solo de conteos, tiempos, porcentajes o factores.
- Los factores de conversión (÷ 1000 para miles) se nombran como factores, no con una unidad de moneda.

## Partidas que suelen salir mal en un modelo integrado
- Capital de trabajo sobre la base correcta: inventario y cuentas por pagar comerciales salen del costo de la MERCADERÍA (compras), no del costo de ventas total. Planilla, alquiler, peajes y servicios no se inventarían ni suelen ir a proveedores con los mismos días.
- Partidas no monetarias: la depreciación y amortización es gasto pero no salida de caja. Si está dentro del costo, súmala de vuelta en el flujo, y el activo que se deprecia (p. ej. la flota) debe estar en el activo fijo. Una sola depreciación por activo: no la cuentes en el costo y otra vez en el estado de resultados.
- Balance de apertura coherente con los supuestos: el saldo inicial de inventario, cuentas por cobrar y por pagar debe corresponder a los días de rotación del primer periodo, o el salto del mes 1 debe explicarse en una nota. Si no, el flujo del mes 1 queda distorsionado.
- Caja: si puede quedar en negativo, agrega caja mínima, línea de crédito (revolvente) con su interés y un control «caja ≥ mínimo».
- Impuestos: impuesto por pagar en el balance, pagos a cuenta y arrastre de pérdidas según el país. Para Perú, consulta la guía modelos-peru (IGV, impuesto a la renta, participación de trabajadores, gratificaciones y CTS).

## Formato
- Entradas: fuente azul #0000FF y fondo #FFF2CC. Fórmulas: negro. Enlaces a otras hojas: verde. Resultados clave: negrita (o fondo verde claro).
- Montos #,##0;(#,##0);- · porcentajes 0.0% · múltiplos 0.0x · fechas mmm-yy o yyyy-mm-dd. La unidad declarada debe coincidir con el valor (no «mes» si el valor es una fecha).
- Leyenda de colores al inicio del modelo.

## Entregable profesional (lo que pide un gerente o un banco)
- Encabezados con fechas reales (ene-27, feb-27…) desde una celda de fecha de inicio, no «Mes 1…36».
- Resumen anual (flujos = suma, saldos = último mes) y ratios: margen bruto, EBITDA y neto, ROE, liquidez, DSCR (capacidad de pago de deuda) y ciclo de caja.
- Escenarios (base, pesimista, optimista) con selector, y sensibilidad de los 3 o 4 drivers clave.
- Una hoja de control central que junte todos los checks en un semáforo y un gráfico o dashboard de lo principal.
- Portada o notas: versión, autor, fuentes de los supuestos y cómo usar el modelo.
- Sin hojas de prueba sueltas (Sheet1, Hoja1 con datos de ensayo): elimínalas o pide permiso para hacerlo.
- Al entregar, di qué de esta lista quedó pendiente.

## Gobierno del modelo
- Celda «Versión» y hoja «Cambios» (fecha, versión, autor, cambio, ítem del backlog).
- Notas de simplificaciones al pie, cada una con su efecto estimado o con un ítem del backlog.
- Un backlog vivo (hoja «Backlog») con Corregir, Mejorar y Rescatar.

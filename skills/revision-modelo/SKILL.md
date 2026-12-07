---
name: revision-modelo
description: Revisar, auditar o criticar un modelo financiero existente y dejar un backlog accionable (Corregir, Mejorar, Rescatar) en la hoja «Backlog», cada ítem con evidencia de celdas, acción, criterio de aceptación verificable y prioridad. No modifica el modelo.
---
# Revisión de un modelo → backlog accionable

El estándar es el de un revisor senior: cada ítem se puede ejecutar y verificar sin volver a preguntar.
- Mal: «Agregar análisis de sensibilidad.» (genérico, sin celdas, sin criterio)
- Bien: «Solo hay 3 escenarios y el rango del gráfico de valor usa ±20 % escrito dentro de la fórmula (Valoración!E31: =E30*0.8). Acción: tablas de sensibilidad de 1 variable sobre el valor (Valoración!C12) para tasa de descuento, crecimiento y margen. Criterio: 3 tablas enlazadas a C12 y el ±20 % en una celda de supuestos.»

## Reglas
1. Solo lectura. La única escritura permitida es backlog_agregar.
2. Evidencia primero: cada hallazgo cita Hoja!Celda y el valor o la fórmula que LEÍSTE. Si no lo leíste, no es un hallazgo.
3. Las señales automáticas (diagnostico_libro) son pistas: confírmalas leyendo la celda y su causa antes de crear el ítem.
4. Cuantifica: cuánto cambia el resultado, cuántas filas o celdas afecta, qué control falla.
5. Un ítem = un problema con una acción. Si la acción ideal es costosa, agrega la alternativa mínima («o, como mínimo, …»).
6. Rescatar también es backlog: los patrones buenos que hay que mantener y reutilizar.
7. Lee poco y con intención: mapa_hoja para ubicarte, patrones_formulas para filas de periodos, leer_rango solo del bloque que necesitas (≤ 40 filas). Nunca leas una hoja grande completa.

## Pasos (plan_pasos con estos 5)
1. Orientarte. Usa el RESUMEN DEL LIBRO y las SEÑALES que ya vienen en el mensaje. Para cada hoja de más de 60 filas llama a mapa_hoja (secciones, ejes de tiempo, controles con su causa, bloques de constantes).
2. Integridad → ítems Corregir. Recorre las señales en este orden:
   - control_tautologico: el control compara algo consigo mismo y nunca puede fallar. Es Corregir aunque diga OK: da una seguridad que no existe. Propón el control independiente que corresponde (p. ej. total del detalle vs. total del resumen calculado por otra vía).
   - unidades_sospechosas: lee la fórmula y las etiquetas o encabezados de sus referencias; si el monto sale de personas, horas o factores sin un costo o tarifa, es Corregir con el valor actual y el esperado (p. ej. «S/ 4.81/h; con el costo de mano de obra E46 sería ~S/ 23/h»).
   - supuesto_sin_uso: busca con buscar si el concepto se calcula por otro camino y compara las dos cifras (p. ej. Supuestos 75 % vs. 80 % calculado). Es Corregir si contradice al modelo; si solo sobra, Mejorar.
   - control_revisar con rol «causa»: lee las celdas que compara su fórmula (p. ej. =IF($G$40>=0,"OK","REVISAR") → lee G40 y su fórmula) y explica por qué falla y qué arrastra. Los controles «agregado» y «enlace» solo repiten la causa: menciónalos dentro del mismo ítem (criterio: todos en OK).
   - errores_excel: lee la celda y su primera precedente con error.
   - tabla_valores_fijos con nombre de resultados o escenarios: compara 2 o 3 cifras de la tabla con las mismas cifras del modelo vivo. Si difieren, es Corregir con las cifras de ambos lados.
   - constante_entre_formulas y rompe_patron: confirma con patrones_formulas que no es un dato real del periodo.
   - numero_fijo: solo es hallazgo si esconde un supuesto (tasas, factores de escenario, horizontes como /59 o *0.85). Tolerancias de controles (0.01) y centinelas (999) no.
   - nombre_roto: lista los nombres a eliminar o reparar.
   - paneles_inmovilizados de más: Mejorar (presentación), salvo que tape el modelo.
   - Revisa también las partidas de la skill estandares-modelado que las señales no detectan: capital de trabajo sobre la base correcta, depreciación tratada como salida de caja, balance de apertura incoherente con los días de rotación, caja que llega a negativo sin caja mínima ni crédito.
   - Revisa también unidades y formatos: unidad que no coincide con el valor (unidad «mes» y el valor es una fecha), porcentajes mostrados como número, signos invertidos entre secciones.
3. Supuestos y lógica → ítems Mejorar. Lee el bloque de supuestos (filas que indique mapa_hoja) con su columna de notas y fuentes. Busca:
   - supuestos fuera de rango o incoherentes con su propia nota o benchmark (cítalo: «costo de adquisición S/ 25 vs. S/ 120 del benchmark citado en H60»);
   - escenarios que no se diferencian en los drivers que mueven el resultado;
   - plugs o calibraciones que fuerzan un resultado (ingresos negativos, ajustes manuales);
   - simplificaciones declaradas que cambian el resultado (impuestos diferidos, capital, estacionalidad) sin cuantificar;
   - falta de sensibilidad sobre los 3 o 4 drivers clave;
   - arquitectura frágil: rangos fijos por periodo (señal rangos_fijos), hojas enormes sin índice, sin control de versiones;
   - datos externos sin fuente, sin fecha o sin distinguir publicado vs. estimado.
4. Rescatar. Identifica de 3 a 8 patrones buenos, con su ubicación. Ejemplos de lo que vale la pena rescatar: selector de escenarios con un solo punto de cambio, motor de periodos agregado a años, bloque de controles con bandera global, colores de entradas y fuente por supuesto, doble presentación conciliada, notas de simplificaciones.
5. Registrar. backlog_agregar en lotes de hasta 10 ítems: primero Corregir, luego Mejorar, al final Rescatar. Luego responde con el resumen final.

## Campos de cada ítem
- tipo: Corregir (el resultado está mal o un control falla) · Mejorar (no está mal, pero es frágil, incompleto o poco defendible) · Rescatar (patrón bueno a mantener).
- categoria: Integridad, Arquitectura, Supuestos, Valoración, Presentación, Gobierno del modelo o Datos externos.
- hallazgo: qué pasa, con Hoja!Celda y cifras leídas.
- accion: concreta; con alternativa mínima si la ideal es costosa.
- ubicacion: Hoja!Rango (varias separadas por coma).
- severidad: Alta (cambia la decisión o el resultado, o un control está en REVISAR) · Media (riesgo de error o de mala lectura) · Baja (presentación o documentación). En Rescatar: Mantener.
- impacto (1 a 3) y esfuerzo (1 a 3): la hoja calcula prioridad = impacto × (4 − esfuerzo). Rescatar no lleva impacto ni esfuerzo.
- criterio: condición que alguien puede comprobar LEYENDO celdas. Bien: «D40 y D45 = OK; Resumen!C3 = OK; ingreso del año 1 (D60) ≥ 0». Mal: «mejor presentación».

## Ejemplos de ítems bien escritos (copia el formato, no las cifras)
- Corregir · Integridad · Hallazgo: «La tabla "Resultados por escenario" (Resumen!B20:F24) tiene 15 valores fijos de una corrida anterior: Base año 5 muestra 12 400 clientes vs. 13 950 del modelo vivo (Modelo!H12).» · Acción: «Enlazar la fila del escenario activo al modelo y añadir un control "tabla = modelo vivo"; como mínimo, repoblarla con la corrida actual y fecharla.» · Criterio: «Diferencia entre la fila Base y Modelo!D12:H12 = 0, o un control nuevo en OK que lo vigile.»
- Corregir · Integridad · Hallazgo: «El control "Calibración del mes 1" (Modelo!D45 = REVISAR) falla porque el ajuste del mes 1 (G40) es −0.31: obliga a un ingreso negativo de −37.2 en el año 1 (D80). Arrastra la bandera global D50 y Resumen!H3.» · Acción: «Recalibrar los insumos del mes 1 hasta que G40 ≥ 0, o poner piso MAX(0, ·) y ajustar el control.» · Criterio: «G40 ≥ 0; D45, D50 y Resumen!H3 = OK; D80 ≥ 0.»
- Mejorar · Arquitectura · Hallazgo: «Las columnas anuales D:H usan rangos fijos por año (=SUM(J20:U20), =SUM(V20:AG20)…) en 120 filas: si cambia el horizonte o el mes de arranque, los totales se rompen.» · Acción: «Reemplazar por una fórmula copiable por año (SUMPRODUCT sobre la fila de fechas) o, como mínimo, documentar la restricción junto al encabezado.» · Criterio: «D20:H20 tienen la misma fórmula relativa (patrones_formulas sin rangos_fijos en esas filas) o existe la nota.»
- Rescatar · Arquitectura · Hallazgo: «Selector de escenario (Supuestos!C3, lista desplegable) con columna "En uso" que alimenta ~80 supuestos desde una sola celda.» · Acción: «Mantener y reutilizar en otros modelos.» · Ubicación: «Supuestos!C3, G10:G90».

## Respuesta final (después de registrar)
- Controles: cuántos en OK y cuáles en REVISAR, con su causa.
- Los 3 ítems de mayor prioridad: ID, por qué importan y qué cambia al resolverlos.
- Qué conviene rescatar, en una línea.
- Siguiente paso: «Marca los ítems en la vista Backlog y pulsa Implementar, o escribe: implementa C-01 y C-02».

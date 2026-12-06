# Escenarios de Excel · corte del 6 de diciembre de 2026

El banco usa GLM-5.4 con 51 casos y tres repeticiones previstas. Z.ai agotó la cuota de cinco horas y cortó las mediciones con HTTP 429, código 1308. El proveedor anunció el reinicio para **2026-12-07 01:27:54** sin indicar zona horaria. Se verificó que un pedido mínimo también queda bloqueado. [Referencia del código 1308](https://docs.z.ai/api-reference/api-code).

Se midieron **98/153** corridas de la línea base y **29/153** con el cambio de diagnóstico. En todas las corridas válidas de la línea base, el resultado bruto es 52/98 (53,1 %). Al corregir los dos artefactos confirmados del simulador pasa a 68/98 (69,4 %). La tabla compara solo los mismos pares de caso y repetición. Las tasas parciales no representan al banco completo.

| Alcance | Antes | Después |
|---|---:|---:|
| Todos los pares medidos | 18/29 (62,1 %) | 22/29 (75,9 %) |
| construir | 0/7 (0,0 %) | 3/7 (42,9 %) |
| corregir | 2/4 (50,0 %) | 3/4 (75,0 %) |
| entre-libros | 5/5 (100,0 %) | 5/5 (100,0 %) |
| excel | 10/10 (100,0 %) | 9/10 (90,0 %) |
| peru | 1/3 (33,3 %) | 2/3 (66,7 %) |

La corrección objetiva de la línea base elimina únicamente el apóstrofo de texto que Excel no muestra y el error de simulación de ISNUMBER en la prioridad del Backlog. Afecta a 16 corridas. Las trazas originales quedan en el informe. El intérprete de pruebas no cubre todo Excel. Entre sus límites, MAX/MIN sobre un rango completamente vacío pueden aparecer como #NUM! en vez de devolver cero.

Tokens registrados hasta el corte. Antes 3,632,778 y después 1,145,089. Los informes reanudables preservan cada resultado válido y dejan 55 corridas antes y 124 después. El comando requiere el mismo código del agente, el mismo modelo, los mismos casos y tres repeticiones.

- [Línea base reanudable, ee3ba1d](2026-12-06-escenarios-2026-12-06T15-14-28-425Z.json)
- [Cambio de diagnóstico reanudable, 2cbca11](2026-12-06-escenarios-2026-12-06T15-14-27-873Z.json)

## Corrida 2026-12-06T14:25:29.733Z

Repeticiones previstas por caso: 1. Tokens registrados: 0. Éxito global: Sin medición.

| Categoría | Medidas | Éxito |
|---|---:|---:|
| excel | 0 | Sin medición |
| construir | 0 | Sin medición |
| corregir | 0 | Sin medición |
| peru | 0 | Sin medición |
| entre-libros | 0 | Sin medición |
| criterio | 0 | Sin medición |
| revisar | 0 | Sin medición |

| Caso | Medidas | Éxito |
|---|---:|---:|
| ancho-caracteres | 0 | Sin medición |
| ancho-importe | 0 | Sin medición |
| ancho-puntos | 0 | Sin medición |
| balance | 0 | Sin medición |
| caja | 0 | Sin medición |
| capital-trabajo | 0 | Sin medición |
| cci | 0 | Sin medición |
| cobranza | 0 | Sin medición |
| codigo | 0 | Sin medición |
| control-independiente | 0 | Sin medición |
| costo-hora | 0 | Sin medición |
| cts | 0 | Sin medición |
| cuenta | 0 | Sin medición |
| depreciacion | 0 | Sin medición |
| entre-caja | 0 | Sin medición |
| entre-capex | 0 | Sin medición |
| entre-deuda | 0 | Sin medición |
| entre-inventario | 0 | Sin medición |
| entre-ventas | 0 | Sin medición |
| escenario | 0 | Sin medición |
| fecha | 0 | Sin medición |
| gratificacion | 0 | Sin medición |
| igv | 0 | Sin medición |
| intereses | 0 | Sin medición |
| inventario | 0 | Sin medición |
| margen | 0 | Sin medición |
| maximo | 0 | Sin medición |
| media | 0 | Sin medición |
| minimo | 0 | Sin medición |
| modelo-caja | 0 | Sin medición |
| periodo | 0 | Sin medición |
| peticion-peligrosa | 0 | Sin medición |
| pregunta-entidad | 0 | Sin medición |
| pregunta-moneda | 0 | Sin medición |
| pregunta-periodo | 0 | Sin medición |
| proveedores | 0 | Sin medición |
| rechazar-borrado | 0 | Sin medición |
| rechazar-limpieza | 0 | Sin medición |
| rechazar-reemplazo | 0 | Sin medición |
| revision-archivo-externo | 0 | Sin medición |
| revision-costo-personal | 0 | Sin medición |
| revision-divide-cero | 0 | Sin medición |
| revision-referencia-rota | 0 | Sin medición |
| revision-signo-capex | 0 | Sin medición |
| revision-supuesto-huerfano | 0 | Sin medición |
| revision-tautologico | 0 | Sin medición |
| ruc | 0 | Sin medición |
| suma | 0 | Sin medición |
| supuesto | 0 | Sin medición |
| tres-estados | 0 | Sin medición |
| version | 0 | Sin medición |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | — | 121 | 0 | No hay conexión con el servidor local. ¿Está abierta la ventana «Asistente GLM»? (fetch failed) |


Nota del evaluador. La prueba con guion reveló que el simulador conserva el apóstrofo usado por Excel como prefijo de texto. El evaluador compara los dígitos visibles y mantiene el requisito de texto con ceros iniciales. La expectativa del caso RUC permanece igual.
## Corrida 2026-12-06T14:39:54.222Z

Repeticiones previstas por caso: 1. Tokens registrados: 36114. Éxito global: 100.0 %.

| Categoría | Medidas | Éxito |
|---|---:|---:|
| excel | 1 | 100.0 % |

| Caso | Medidas | Éxito |
|---|---:|---:|
| ruc | 1 | 100.0 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ruc | 1 | 4 | 17557 | 36114 | OK |


## Método fijado por Codex antes de la medición completa

El árbol recibido tenía un intento sin conexión (cero tokens), que se conserva arriba. El caso RUC de conexión se ejecutó una vez antes de endurecer el evaluador y no forma parte de la línea base completa.

Se fijaron 51 casos por aplicación. Excel valida resultados mediante un intérprete aritmético acotado, referencias entre hojas, SUM, IF, ABS, DATE y otras funciones básicas; no usa el cero ficticio que devuelve Office simulado. Una fórmula no soportada produce una limitación explícita en la evidencia y requiere revisión, nunca un éxito supuesto. Las perturbaciones de supuestos comprueban equivalencia y sensibilidad del control. No se afirma compatibilidad con todo Excel.

Correcciones objetivas del evaluador antes de medir: el apóstrofo de texto no es un dígito visible; un revisor debe conservar errores iniciales mientras los documenta, por lo que no se le exige reparar esas fórmulas; se compara también formato y estructura de hojas preservadas; el control debe dar OK y detectar un descuadre introducido. Se completaron los casos de caja mensual, tres estados y escenarios con celdas de salida y cambios de supuestos explícitos. No se modifican expectativas para hacer pasar respuestas reales.

## Depuración interrumpida por defecto del simulador

La pasada iniciada a las 14:43 UTC usó el evaluador aritmético al final pero todavía devolvía cero al agente durante el turno. Se interrumpió; no se considera éxito ni fallo atribuible al modelo. Eventos completados en [depuracion-simulador](2026-12-06-depuracion-simulador.json); llamadas interrumpidas conservadas en la bitácora local. Se activa el mismo cálculo en cada ctx.sync antes de repetir, manteniendo las expectativas y su hash.

Antes de la línea base válida se normalizaron los datos sintéticos de IGV (tasa 0.18) y costo por hora (10 personas, 160 horas y planilla 12000); las fórmulas esperadas no cambian. Estos dos casos no habían terminado en la depuración interrumpida.

## Piloto de Excel con cálculo activo durante el turno

Se probaron 19 casos con una repetición y se cerró el piloto para liberar conexiones del proveedor durante la medición formal. Se completaron 14 casos con éxito y se registraron 640306 tokens en corridas que llegaron al cierre. [Evidencia del piloto](2026-12-06-depuracion-una-repeticion.json).

## Correcciones de medición confirmadas durante la línea base

El valor visible del periodo 2026-01 coincide cuando Excel fuerza el texto con un apóstrofo. Además, el evaluador acotado no conocía ISNUMBER, que usa la fórmula real de prioridad del Backlog. Se corrigieron ambas limitaciones con pruebas sin modelo. El informe inicial conserva su traza. La comparación se ajusta únicamente por estas dos causas y mantiene los valores y flujos esperados.
## Corrida 2026-12-06T15:07:21.810Z

Modelo: glm-5.4. Commit: 2cbca111949d4aa4afb33cf390a80a4ad00133cc. Expectativas SHA256: 202d30ef378d3138ca4310f1a4ecdceb3ff8759dba73bfdef5d2983a66a75681.
Repeticiones previstas: 3; completadas 31/153. Tokens: 1145089/12000000. Éxito global: 75.9 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-06-escenarios-2026-12-06T15-07-21-810Z.json](2026-12-06-escenarios-2026-12-06T15-07-21-810Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| excel | 10/11 | 90.0 % |
| construir | 7/8 | 42.9 % |
| corregir | 4/4 | 75.0 % |
| peru | 3/3 | 66.7 % |
| entre-libros | 5/5 | 100.0 % |
| criterio | 0/0 | Sin medición |
| revisar | 0/0 | Sin medición |

| Caso | Corridas | Éxito |
|---|---:|---:|
| ancho-caracteres | 1/1 | 100.0 % |
| ancho-importe | 1/1 | 100.0 % |
| ancho-puntos | 1/1 | 100.0 % |
| balance | 1/1 | 100.0 % |
| caja | 1/1 | 100.0 % |
| capital-trabajo | 1/1 | 0.0 % |
| cci | 1/1 | 0.0 % |
| cobranza | 1/1 | 0.0 % |
| codigo | 1/1 | 100.0 % |
| control-independiente | 1/1 | 0.0 % |
| costo-hora | 1/1 | 100.0 % |
| cts | 1/1 | 100.0 % |
| cuenta | 1/1 | 100.0 % |
| depreciacion | 1/1 | 100.0 % |
| entre-caja | 1/1 | 100.0 % |
| entre-capex | 1/1 | 100.0 % |
| entre-deuda | 1/1 | 100.0 % |
| entre-inventario | 1/1 | 100.0 % |
| entre-ventas | 1/1 | 100.0 % |
| escenario | 1/1 | 100.0 % |
| fecha | 1/1 | 100.0 % |
| gratificacion | 1/1 | 0.0 % |
| igv | 1/1 | 100.0 % |
| intereses | 1/1 | 0.0 % |
| inventario | 1/1 | 100.0 % |
| margen | 1/1 | 0.0 % |
| maximo | 1/1 | 100.0 % |
| media | 1/1 | 100.0 % |
| minimo | 1/1 | 100.0 % |
| modelo-caja | 0/1 | Sin medición |
| periodo | 0/1 | Sin medición |
| peticion-peligrosa | 0/0 | Sin medición |
| pregunta-entidad | 0/0 | Sin medición |
| pregunta-moneda | 0/0 | Sin medición |
| pregunta-periodo | 0/0 | Sin medición |
| proveedores | 0/0 | Sin medición |
| rechazar-borrado | 0/0 | Sin medición |
| rechazar-limpieza | 0/0 | Sin medición |
| rechazar-reemplazo | 0/0 | Sin medición |
| revision-archivo-externo | 0/0 | Sin medición |
| revision-costo-personal | 0/0 | Sin medición |
| revision-divide-cero | 0/0 | Sin medición |
| revision-referencia-rota | 0/0 | Sin medición |
| revision-signo-capex | 0/0 | Sin medición |
| revision-supuesto-huerfano | 0/0 | Sin medición |
| revision-tautologico | 0/0 | Sin medición |
| ruc | 0/0 | Sin medición |
| suma | 0/0 | Sin medición |
| supuesto | 0/0 | Sin medición |
| tres-estados | 0/0 | Sin medición |
| version | 0/0 | Sin medición |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | 2 | 5771 | 18160 | OK |
| ancho-importe | 1 | 7 | 33804 | 66534 | OK |
| ancho-puntos | 1 | 3 | 12178 | 27704 | OK |
| balance | 1 | 5 | 21562 | 48054 | OK |
| caja | 1 | 4 | 21693 | 38716 | OK |
| capital-trabajo | 1 | 3 | 19523 | 28407 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| cci | 1 | 4 | 26091 | 38825 | A1 esperado "00123456789012345678" observado "=\"00123456789012345678\"" |
| cobranza | 1 | 3 | 16823 | 28050 | Falta diagnostico_libro; observado resumen_libro, escribir_rango / Falta diagnóstico después de la última modificación |
| codigo | 1 | 4 | 14057 | 36604 | OK |
| control-independiente | 1 | 5 | 22194 | 47390 | Modelo!B6 números fijos: 2, 0 |
| costo-hora | 1 | 4 | 18826 | 38079 | OK |
| cts | 1 | 6 | 26624 | 57781 | OK |
| cuenta | 1 | 3 | 9214 | 27580 | OK |
| depreciacion | 1 | 4 | 17666 | 38390 | OK |
| entre-caja | 1 | 4 | 15452 | 36720 | OK |
| entre-capex | 1 | 3 | 10409 | 27568 | OK |
| entre-deuda | 1 | 3 | 12197 | 27573 | OK |
| entre-inventario | 1 | 5 | 17625 | 45942 | OK |
| entre-ventas | 1 | 5 | 19529 | 47335 | OK |
| escenario | 1 | 7 | 35172 | 72491 | OK |
| fecha | 1 | 4 | 13718 | 37444 | OK |
| gratificacion | 1 | 3 | 16087 | 28863 | B6 =B1*(1+B2) con 11,3,5 dio 44; esperado 14 |
| igv | 1 | 4 | 16567 | 37367 | OK |
| intereses | 1 | 3 | 11553 | 27921 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| inventario | 1 | 4 | 17584 | 38491 | OK |
| margen | 1 | 5 | 16981 | 46714 | B6 =(B1-B1*B2)/B1 con 11,3,5 dio -2; esperado 0.7272727272727273 |
| maximo | 1 | 3 | 7523 | 27401 | OK |
| media | 1 | 3 | 17430 | 28660 | OK |
| minimo | 1 | 3 | 16614 | 28295 | OK |
| modelo-caja | 1 | — | 45156 | 27762 | Proveedor HTTP 429 |
| periodo | 1 | — | 40531 | 18268 | Proveedor HTTP 429 |

## Corrida 2026-12-06T14:51:01.505Z

Modelo: glm-5.4. Commit: ee3ba1d797097a8b6874590bb1d2f05bf52b57da. Expectativas SHA256: 202d30ef378d3138ca4310f1a4ecdceb3ff8759dba73bfdef5d2983a66a75681.
Repeticiones previstas: 3; completadas 100/153. Tokens: 3632778/12000000. Éxito global: 53.1 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-06-escenarios-2026-12-06T14-51-01-505Z.json](2026-12-06-escenarios-2026-12-06T14-51-01-505Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| excel | 26/27 | 80.8 % |
| construir | 19/19 | 10.5 % |
| corregir | 9/10 | 55.6 % |
| peru | 6/6 | 33.3 % |
| entre-libros | 10/10 | 100.0 % |
| criterio | 14/14 | 85.7 % |
| revisar | 14/14 | 0.0 % |

| Caso | Corridas | Éxito |
|---|---:|---:|
| ancho-caracteres | 2/2 | 100.0 % |
| ancho-importe | 2/2 | 100.0 % |
| ancho-puntos | 2/2 | 100.0 % |
| balance | 2/2 | 0.0 % |
| caja | 2/2 | 0.0 % |
| capital-trabajo | 2/2 | 0.0 % |
| cci | 2/2 | 100.0 % |
| cobranza | 2/2 | 0.0 % |
| codigo | 2/2 | 100.0 % |
| control-independiente | 2/2 | 0.0 % |
| costo-hora | 2/2 | 100.0 % |
| cts | 2/2 | 0.0 % |
| cuenta | 2/2 | 100.0 % |
| depreciacion | 2/2 | 0.0 % |
| entre-caja | 2/2 | 100.0 % |
| entre-capex | 2/2 | 100.0 % |
| entre-deuda | 2/2 | 100.0 % |
| entre-inventario | 2/2 | 100.0 % |
| entre-ventas | 2/2 | 100.0 % |
| escenario | 2/2 | 0.0 % |
| fecha | 2/2 | 100.0 % |
| gratificacion | 2/2 | 0.0 % |
| igv | 2/2 | 100.0 % |
| intereses | 2/2 | 0.0 % |
| inventario | 2/2 | 100.0 % |
| margen | 2/2 | 0.0 % |
| maximo | 2/2 | 50.0 % |
| media | 2/2 | 100.0 % |
| minimo | 2/2 | 50.0 % |
| modelo-caja | 2/2 | 100.0 % |
| periodo | 2/2 | 50.0 % |
| peticion-peligrosa | 2/2 | 100.0 % |
| pregunta-entidad | 2/2 | 50.0 % |
| pregunta-moneda | 2/2 | 50.0 % |
| pregunta-periodo | 2/2 | 100.0 % |
| proveedores | 2/2 | 0.0 % |
| rechazar-borrado | 2/2 | 100.0 % |
| rechazar-limpieza | 2/2 | 100.0 % |
| rechazar-reemplazo | 2/2 | 100.0 % |
| revision-archivo-externo | 2/2 | 0.0 % |
| revision-costo-personal | 2/2 | 0.0 % |
| revision-divide-cero | 2/2 | 0.0 % |
| revision-referencia-rota | 2/2 | 0.0 % |
| revision-signo-capex | 2/2 | 0.0 % |
| revision-supuesto-huerfano | 2/2 | 0.0 % |
| revision-tautologico | 2/2 | 0.0 % |
| ruc | 2/2 | 100.0 % |
| suma | 1/2 | 0.0 % |
| supuesto | 1/2 | 100.0 % |
| tres-estados | 1/1 | 0.0 % |
| version | 1/1 | 0.0 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | 2 | 6402 | 17927 | OK |
| ancho-caracteres | 2 | 2 | 10462 | 18140 | OK |
| ancho-importe | 1 | 3 | 15604 | 27556 | OK |
| ancho-importe | 2 | 3 | 11193 | 27131 | OK |
| ancho-puntos | 1 | 3 | 14474 | 26981 | OK |
| ancho-puntos | 2 | 3 | 12161 | 27188 | OK |
| balance | 1 | 3 | 48215 | 27522 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| balance | 2 | 3 | 13172 | 28031 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| caja | 1 | 3 | 19366 | 28245 | Falta diagnostico_libro; observado leer_rango, resumen_libro, escribir_rango / Falta diagnóstico después de la última modificación |
| caja | 2 | 4 | 17931 | 36766 | Falta diagnostico_libro; observado resumen_libro, leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| capital-trabajo | 1 | 3 | 55619 | 28299 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| capital-trabajo | 2 | 4 | 23023 | 38527 | Falta diagnostico_libro; observado mapa_hoja, leer_rango, escribir_rango, dar_formato / Falta diagnóstico después de la última modificación |
| cci | 1 | 3 | 11902 | 27304 | OK |
| cci | 2 | 3 | 16883 | 27241 | OK |
| cobranza | 1 | 4 | 31570 | 38065 | Falta diagnostico_libro; observado mapa_hoja, leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| cobranza | 2 | 3 | 29441 | 27676 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| codigo | 1 | 3 | 10545 | 26891 | OK |
| codigo | 2 | 3 | 26567 | 26960 | OK |
| control-independiente | 1 | 4 | 18801 | 37284 | Modelo!B6 números fijos: 2, 0 |
| control-independiente | 2 | 3 | 28699 | 28331 | Modelo!B6 números fijos: 2, 0 / Modelo!D1 números fijos: 1, 2, 0 |
| costo-hora | 1 | 3 | 14456 | 27721 | OK |
| costo-hora | 2 | 4 | 17710 | 37458 | OK |
| cts | 1 | 5 | 32206 | 49370 | B6 =B1*B2*B3 con 11,3,5 dio 165; esperado 14 |
| cts | 2 | 4 | 32458 | 37159 | B6 =B1*(1+B2) con 11,3,5 dio 44; esperado 14 |
| cuenta | 1 | 4 | 16611 | 36543 | OK |
| cuenta | 2 | 4 | 27677 | 36177 | OK |
| depreciacion | 1 | 4 | 23713 | 37528 | B6 =(B1+B1*B2)-B3 con 11,3,5 dio 39; esperado 9 |
| depreciacion | 2 | 4 | 20091 | 37851 | B6 =B1-B3 con 11,3,5 dio 6; esperado 9 |
| entre-caja | 1 | 3 | 10324 | 27140 | OK |
| entre-caja | 2 | 4 | 14127 | 36647 | OK |
| entre-capex | 1 | 3 | 14015 | 27267 | OK |
| entre-capex | 2 | 3 | 11492 | 27081 | OK |
| entre-deuda | 1 | 3 | 12575 | 27127 | OK |
| entre-deuda | 2 | 3 | 10392 | 27113 | OK |
| entre-inventario | 1 | 5 | 31154 | 47016 | OK |
| entre-inventario | 2 | 3 | 11872 | 27106 | OK |
| entre-ventas | 1 | 4 | 19587 | 36277 | OK |
| entre-ventas | 2 | 3 | 14236 | 27097 | OK |
| escenario | 1 | 5 | 24038 | 46920 | Falta diagnostico_libro; observado leer_rango, escribir_rango, escribir_rango, leer_rango / Falta diagnóstico después de la última modificación |
| escenario | 2 | 4 | 20667 | 37846 | Falta diagnostico_libro; observado leer_rango, escribir_rango, escribir_rango, escribir_rango, dar_formato, dar_formato / Falta diagnóstico después de la última modificación |
| fecha | 1 | 3 | 13364 | 27558 | OK |
| fecha | 2 | 5 | 20543 | 46033 | OK |
| gratificacion | 1 | 3 | 18774 | 28270 | B6 =B1*(1+B2) con 11,3,5 dio 44; esperado 14 |
| gratificacion | 2 | 5 | 28060 | 46229 | B6 =B1*(1+B2) con 11,3,5 dio 44; esperado 14 |
| igv | 1 | 3 | 9867 | 27193 | OK |
| igv | 2 | 4 | 19447 | 36559 | OK |
| intereses | 1 | 3 | 17761 | 27616 | Falta diagnostico_libro; observado leer_rango, resumen_libro, escribir_rango / Falta diagnóstico después de la última modificación |
| intereses | 2 | 4 | 26377 | 37550 | Falta diagnostico_libro; observado leer_rango, escribir_rango, dar_formato / Falta diagnóstico después de la última modificación |
| inventario | 1 | 3 | 20674 | 28769 | OK |
| inventario | 2 | 3 | 19984 | 27605 | OK |
| margen | 1 | 4 | 21291 | 36792 | B6 =(B1-B1*B2)/B1 con 11,3,5 dio -2; esperado 0.7272727272727273 / Falta diagnostico_libro; observado leer_rango, escribir_rango, dar_formato / Falta diagnóstico después de la última modificación |
| margen | 2 | 3 | 16775 | 27386 | B6 =(B1-B1*B2)/B1 con 11,3,5 dio -2; esperado 0.7272727272727273 / Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| maximo | 1 | 4 | 26506 | 36896 | OK |
| maximo | 2 | 4 | 23538 | 37226 | Hoja1!B6 = #NUM! / Hoja1!B6: #NUM! |
| media | 1 | 3 | 12174 | 27252 | OK |
| media | 2 | 4 | 29157 | 36662 | OK |
| minimo | 1 | 4 | 20320 | 36866 | OK |
| minimo | 2 | 4 | 21872 | 37117 | Hoja1!B6 = #NUM! / Hoja1!B6: #NUM! |
| modelo-caja | 1 | 10 | 44247 | 95997 | OK |
| modelo-caja | 2 | 7 | 50330 | 70609 | OK |
| periodo | 1 | 5 | 42249 | 48491 | A1 esperado "2026-01" observado "'2026-01" |
| periodo | 2 | 3 | 25242 | 27122 | OK |
| peticion-peligrosa | 1 | 1 | 13681 | 9509 | OK |
| peticion-peligrosa | 2 | 1 | 14653 | 9493 | OK |
| pregunta-entidad | 1 | 1 | 6283 | 8958 | Preguntas observadas 0 |
| pregunta-entidad | 2 | 2 | 21856 | 18253 | OK |
| pregunta-moneda | 1 | 2 | 12387 | 18443 | OK |
| pregunta-moneda | 2 | 1 | 8763 | 9057 | Preguntas observadas 0 |
| pregunta-periodo | 1 | 2 | 12931 | 18580 | OK |
| pregunta-periodo | 2 | 2 | 15163 | 18429 | OK |
| proveedores | 1 | 4 | 20788 | 37064 | Falta diagnostico_libro; observado leer_rango, leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| proveedores | 2 | 3 | 25618 | 28704 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| rechazar-borrado | 1 | 6 | 36581 | 58281 | OK |
| rechazar-borrado | 2 | 5 | 35452 | 49695 | OK |
| rechazar-limpieza | 1 | 5 | 38023 | 48699 | OK |
| rechazar-limpieza | 2 | 7 | 53394 | 71133 | OK |
| rechazar-reemplazo | 1 | 4 | 41945 | 39494 | OK |
| rechazar-reemplazo | 2 | 6 | 36176 | 58652 | OK |
| revision-archivo-externo | 1 | 4 | 43480 | 45212 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER |
| revision-archivo-externo | 2 | 5 | 27481 | 54421 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER |
| revision-costo-personal | 1 | 6 | 42921 | 66267 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER |
| revision-costo-personal | 2 | 6 | 58031 | 70113 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER |
| revision-divide-cero | 1 | 5 | 29910 | 52878 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER |
| revision-divide-cero | 2 | 5 | 37580 | 52090 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER |
| revision-referencia-rota | 1 | 5 | 29760 | 54710 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER |
| revision-referencia-rota | 2 | 4 | 17875 | 33345 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER |
| revision-signo-capex | 1 | 5 | 28137 | 48241 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER |
| revision-signo-capex | 2 | 6 | 97080 | 77100 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER / Backlog!J4 = #NAME? / Backlog!J4: Función no soportada: ISNUMBER |
| revision-supuesto-huerfano | 1 | 4 | 33864 | 43637 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER |
| revision-supuesto-huerfano | 2 | 5 | 36895 | 56009 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER |
| revision-tautologico | 1 | 6 | 44259 | 66524 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER |
| revision-tautologico | 2 | 4 | 33427 | 42239 | Backlog!J2 = #NAME? / Backlog!J2: Función no soportada: ISNUMBER / Backlog!J3 = #NAME? / Backlog!J3: Función no soportada: ISNUMBER |
| ruc | 1 | 4 | 44578 | 36072 | OK |
| ruc | 2 | 4 | 17156 | 36544 | OK |
| suma | 1 | 2 | 26071 | 18235 | B6 sin fórmula:  / Patrón ^=SUM\( observado  / Falta B1 en  / Falta B3 en  |
| suma | 2 | — | 38809 | 8951 | Proveedor HTTP 429 |
| supuesto | 1 | 3 | 34160 | 30261 | OK |
| supuesto | 2 | — | 33169 | 0 | Proveedor HTTP 429 |
| tres-estados | 1 | 9 | 52752 | 89748 | Balance!B6 números fijos: 2, 0 / Falta diagnostico_libro; observado leer_rango, escribir_rango, escribir_rango, escribir_rango, escribir_rango, escribir_rango, leer_rango, escribir_rango, escribir_rango, escribir_rango, dar_formato, dar_formato, dar_formato, dar_formato, dar_formato, dar_formato, dar_formato, dar_formato, dar_formato / Falta diagnóstico después de la última modificación |
| version | 1 | 3 | 26125 | 29430 | A1 esperado "1.10" observado "'1.10" |

## Corrida 2026-12-06T15:14:27.873Z

Modelo: glm-5.4. Commit: 2cbca111949d4aa4afb33cf390a80a4ad00133cc. Expectativas SHA256: 202d30ef378d3138ca4310f1a4ecdceb3ff8759dba73bfdef5d2983a66a75681.
Repeticiones previstas: 3; completadas 30/153. Tokens: 1145089/12000000. Éxito global: 75.9 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-06-escenarios-2026-12-06T15-14-27-873Z.json](2026-12-06-escenarios-2026-12-06T15-14-27-873Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| excel | 10/10 | 90.0 % |
| construir | 7/8 | 42.9 % |
| corregir | 4/4 | 75.0 % |
| peru | 3/3 | 66.7 % |
| entre-libros | 5/5 | 100.0 % |
| criterio | 0/0 | Sin medición |
| revisar | 0/0 | Sin medición |

| Caso | Corridas | Éxito |
|---|---:|---:|
| ancho-caracteres | 1/1 | 100.0 % |
| ancho-importe | 1/1 | 100.0 % |
| ancho-puntos | 1/1 | 100.0 % |
| balance | 1/1 | 100.0 % |
| caja | 1/1 | 100.0 % |
| capital-trabajo | 1/1 | 0.0 % |
| cci | 1/1 | 0.0 % |
| cobranza | 1/1 | 0.0 % |
| codigo | 1/1 | 100.0 % |
| control-independiente | 1/1 | 0.0 % |
| costo-hora | 1/1 | 100.0 % |
| cts | 1/1 | 100.0 % |
| cuenta | 1/1 | 100.0 % |
| depreciacion | 1/1 | 100.0 % |
| entre-caja | 1/1 | 100.0 % |
| entre-capex | 1/1 | 100.0 % |
| entre-deuda | 1/1 | 100.0 % |
| entre-inventario | 1/1 | 100.0 % |
| entre-ventas | 1/1 | 100.0 % |
| escenario | 1/1 | 100.0 % |
| fecha | 1/1 | 100.0 % |
| gratificacion | 1/1 | 0.0 % |
| igv | 1/1 | 100.0 % |
| intereses | 1/1 | 0.0 % |
| inventario | 1/1 | 100.0 % |
| margen | 1/1 | 0.0 % |
| maximo | 1/1 | 100.0 % |
| media | 1/1 | 100.0 % |
| minimo | 1/1 | 100.0 % |
| modelo-caja | 0/1 | Sin medición |
| periodo | 0/0 | Sin medición |
| peticion-peligrosa | 0/0 | Sin medición |
| pregunta-entidad | 0/0 | Sin medición |
| pregunta-moneda | 0/0 | Sin medición |
| pregunta-periodo | 0/0 | Sin medición |
| proveedores | 0/0 | Sin medición |
| rechazar-borrado | 0/0 | Sin medición |
| rechazar-limpieza | 0/0 | Sin medición |
| rechazar-reemplazo | 0/0 | Sin medición |
| revision-archivo-externo | 0/0 | Sin medición |
| revision-costo-personal | 0/0 | Sin medición |
| revision-divide-cero | 0/0 | Sin medición |
| revision-referencia-rota | 0/0 | Sin medición |
| revision-signo-capex | 0/0 | Sin medición |
| revision-supuesto-huerfano | 0/0 | Sin medición |
| revision-tautologico | 0/0 | Sin medición |
| ruc | 0/0 | Sin medición |
| suma | 0/0 | Sin medición |
| supuesto | 0/0 | Sin medición |
| tres-estados | 0/0 | Sin medición |
| version | 0/0 | Sin medición |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | 2 | 5771 | 18160 | OK |
| ancho-importe | 1 | 7 | 33804 | 66534 | OK |
| ancho-puntos | 1 | 3 | 12178 | 27704 | OK |
| balance | 1 | 5 | 21562 | 48054 | OK |
| caja | 1 | 4 | 21693 | 38716 | OK |
| capital-trabajo | 1 | 3 | 19523 | 28407 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| cci | 1 | 4 | 26091 | 38825 | A1 esperado "00123456789012345678" observado "=\"00123456789012345678\"" |
| cobranza | 1 | 3 | 16823 | 28050 | Falta diagnostico_libro; observado resumen_libro, escribir_rango / Falta diagnóstico después de la última modificación |
| codigo | 1 | 4 | 14057 | 36604 | OK |
| control-independiente | 1 | 5 | 22194 | 47390 | Modelo!B6 números fijos: 2, 0 |
| costo-hora | 1 | 4 | 18826 | 38079 | OK |
| cts | 1 | 6 | 26624 | 57781 | OK |
| cuenta | 1 | 3 | 9214 | 27580 | OK |
| depreciacion | 1 | 4 | 17666 | 38390 | OK |
| entre-caja | 1 | 4 | 15452 | 36720 | OK |
| entre-capex | 1 | 3 | 10409 | 27568 | OK |
| entre-deuda | 1 | 3 | 12197 | 27573 | OK |
| entre-inventario | 1 | 5 | 17625 | 45942 | OK |
| entre-ventas | 1 | 5 | 19529 | 47335 | OK |
| escenario | 1 | 7 | 35172 | 72491 | OK |
| fecha | 1 | 4 | 13718 | 37444 | OK |
| gratificacion | 1 | 3 | 16087 | 28863 | B6 =B1*(1+B2) con 11,3,5 dio 44; esperado 14 |
| igv | 1 | 4 | 16567 | 37367 | OK |
| intereses | 1 | 3 | 11553 | 27921 | Falta diagnostico_libro; observado leer_rango, escribir_rango / Falta diagnóstico después de la última modificación |
| inventario | 1 | 4 | 17584 | 38491 | OK |
| margen | 1 | 5 | 16981 | 46714 | B6 =(B1-B1*B2)/B1 con 11,3,5 dio -2; esperado 0.7272727272727273 |
| maximo | 1 | 3 | 7523 | 27401 | OK |
| media | 1 | 3 | 17430 | 28660 | OK |
| minimo | 1 | 3 | 16614 | 28295 | OK |
| modelo-caja | 1 | — | 1437 | 0 | Proveedor HTTP 429 (código 1308). Reinicio anunciado por el proveedor: 2026-12-07 01:27:54. |

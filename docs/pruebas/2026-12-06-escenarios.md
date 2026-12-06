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

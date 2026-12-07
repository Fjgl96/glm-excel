# Criterios extraídos de los modelos de referencia

Los tres libros se inspeccionaron localmente en modo de solo lectura. Los patrones siguientes orientan la arquitectura del complemento. No se incorporan datos, macros, vínculos ni textos de los archivos de referencia.

| Patrón observado | Aplicación en el complemento | Control esperado |
|---|---|---|
| Modelo multigeografía con resumen de resultados, supuestos, dotación y costos centrales, puentes de ingresos, economía unitaria, FX, mensualización y controles. | Mapear primero entidades y periodos; separar histórico/proyección, consolidación y FX. Sostener cada conclusión con un impulsor y usar controles de integridad para agregados. | Suma de segmentos y eliminaciones concilia con consolidado. La conversión y la base de cada variación quedan visibles. |
| Modelo industrial con bloque operativo, estados, valuación, WACC y comparables. | Mantener las métricas operativas y los estados separados de los supuestos de descuento. Traducir el modelo en un rango de valuación con un puente EV a patrimonio. | EBITDA, caja libre, terminal y deuda neta se reconcilian antes de citar el resultado. |
| Modelo por apoyos con portada, panel de control, ingresos, costos, capex, financiación e impuestos. | Portada de decisión y control de escenarios, con cálculos en hojas de apoyo. Evitar que los supuestos queden mezclados con salidas para comité. | Un cambio de escenario actualiza indicadores y estados sin constantes ocultas ni dobles conteos. |

El procedimiento `modelo-banca-inversion` aplica estos patrones a estados, valoración y transacciones. La evidencia de un modelo destinado a una presentación se prepara a través del panel de Excel y se revisa antes de descargar: el JSON de versión 1 contiene corte, libro, métricas por periodo/escenario/unidad, cita de celda y pendientes. Las celdas porcentuales mantienen el valor visible en la presentación al convertir la fracción de Excel a puntos porcentuales. PowerPoint usa el mismo JSON como entrada de cifras y fuentes.

# Detectar descuadres que devuelven un número

- Fecha: 2027-01-01 · Autor: Codex · Repos: glm-excel
- Estado: en curso (rama astra/inteligencia-v1)
- Prioridad: impacto 3 · esfuerzo 2

## Evidencia

En ocho casos sintéticos del banco de criterio, la versión inicial acertó cinco. Quedaban sin aviso un control de balance con 12, un descuadre de apertura de −10 y una diferencia de 0,011 que debía ser cero. Para reproducir los casos usa `node --test tests/test-criterio.mjs` en esta rama.

## Problema

Una fórmula de control puede devolver la diferencia directamente. Si el detector solo reacciona a mensajes como REVISAR, el usuario puede recibir un modelo descuadrado sin advertencia.

## Cambio propuesto

En `src/analisis.js`, la función `controles` revisa fórmulas con etiquetas de cuadre y diferencias que explícitamente deben ser cero. Avisa cuando el valor absoluto supera 0,01. Respeta los datos manuales y las variaciones comerciales ordinarias.

## Cómo se verifica

Corre `npm test`. Deben pasar los ocho casos, incluidos el límite, el redondeo, la diferencia comercial y el dato manual. Antes de integrar, repite el banco con el modelo real y registra descuadres sin aviso y falsas alarmas por separado.

### Contraste financiero independiente

Ejecuta `node scripts/verificar-finanzas.mjs` para ver el formato y los valores de referencia de diez casos sintéticos. Prepara otro JSON con los valores observados en el libro y ejecuta `node scripts/verificar-finanzas.mjs resultados.json`. La salida identifica los campos por revisar y los casos pendientes. Devuelve código 1 cuando falta algún resultado o hay diferencias fuera de tolerancia. Usa números y tasas en tanto por uno.

| Caso | Qué contrastar |
|---|---|
| X-01 | Flujo libre del primer año, valor empresa, valor por acción y peso terminal |
| X-02 y X-15 | Valor por acción y centro de la sensibilidad con capital de trabajo normalizado o descuento a mitad de año |
| X-03 | Descuadre y patrimonio |
| X-05 | Préstamo de 500 000 a 36 meses con TEA del 12 %, cuota y cierre al mes 12 |
| X-06 | Beta reapalancada, coste de capital propio, deuda después de impuestos y WACC |
| X-07 y X-08 | Punto de equilibrio y desviaciones de ventas y costos |
| X-13 | Cantidad de movimientos y suma |
| X-18 | Combinaciones inválidas de WACC y crecimiento en una tabla de 5 × 5 |

Los supuestos de cada ejemplo están en el script. Compara valores finales. Para medir la calidad del modelo, revisa además fórmulas, vínculos, supuestos y respuesta a cambios en las entradas.

## Riesgos

Una fila genérica «Control» puede medir algo distinto de un descuadre. La tolerancia se expresa en unidades del libro y no se adapta a la escala. El aviso no modifica celdas. Se mantienen los permisos de escritura actuales.

## Revisión

Pendiente de revisión con libros reales y del banco de escenarios con un proveedor.

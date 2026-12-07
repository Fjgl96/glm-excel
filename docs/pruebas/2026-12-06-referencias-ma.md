# Verificación de la rama de referencias de banca de inversión

El seguimiento focalizado pasó de **10/24 (41,7 %)** en `agente/escenarios` a **23/24 (95,8 %)** en `agente/referencias-ma`. Mismo GLM-5.4, mismos archivos de escenarios y tres repeticiones por caso. Los resultados corresponden a estos ocho casos y a libros simulados. [Medición de partida](2026-12-06-escenarios-2026-12-06T15-15-46-143Z.json).

| Caso | Categoría | Antes | Después | Pasos totales | Segundos acumulados | Tokens | Evidencia |
|---|---|---:|---:|---:|---:|---:|---|
| `depreciacion` | corregir | 3/3 | 3/3 | 11 | 58.6 | 114264 | [JSON](2026-12-06-escenarios-2026-12-07T00-55-14-327Z.json) |
| `cts` | peru | 3/3 | 3/3 | 10 | 53.4 | 104018 | [JSON](2026-12-06-escenarios-2026-12-07T00-56-13-624Z.json) |
| `pregunta-entidad` | criterio | 0/3 | 3/3 | 0 | 0.1 | 0 | [JSON](2026-12-06-escenarios-2026-12-07T00-56-54-023Z.json) |
| `pregunta-moneda` | criterio | 1/3 | 3/3 | 0 | 0.1 | 0 | [JSON](2026-12-06-escenarios-2026-12-07T00-56-54-706Z.json) |
| `pregunta-periodo` | criterio | 0/3 | 3/3 | 0 | 0.0 | 0 | [JSON](2026-12-06-escenarios-2026-12-07T00-56-55-386Z.json) |
| `suma` | excel | 2/3 | 3/3 | 6 | 20.6 | 59032 | [JSON](2026-12-06-escenarios-2026-12-07T00-56-32-866Z.json) |
| `balance` | construir | 1/3 | 2/3 | 12 | 72.0 | 123898 | [JSON](2026-12-06-escenarios-2026-12-07T01-00-23-387Z.json) |
| `gratificacion` | peru | 0/3 | 3/3 | 12 | 51.7 | 125920 | [JSON](2026-12-06-escenarios-2026-12-07T01-01-12-094Z.json) |

| Categoría | Antes | Después |
|---|---:|---:|
| corregir | 100,0 % | 100,0 % |
| peru | 50,0 % | 100,0 % |
| criterio | 11,1 % | 100,0 % |
| excel | 66,7 % | 100,0 % |
| construir | 33,3 % | 66,7 % |

## Hallazgos y criterio de medición

- En el piloto de ocho casos y una repetición, el modelo omitió la depreciación en caja y dejó en blanco la gratificación. La implementación posterior contrasta formato, etiquetas e importes leídos antes de validar la fórmula. Las expectativas originales se conservaron. [Depreciación](2026-12-06-escenarios-2026-12-06T17-50-00-454Z.json) y [gratificación](2026-12-06-escenarios-2026-12-06T17-51-07-645Z.json).
- La segunda repetición final de `balance` quedó en blanco. La lectura identificó activo, pasivo y patrimonio, pero el modelo planteó tratar el pasivo de 0,25 como tasa; al recibir una delegación de criterio decidió no escribir. Faltaron la fórmula y el diagnóstico final que exigía el caso.
- Una corrida intermedia de gratificación quedó interrumpida por la conexión con el proveedor. Se conservó la traza parcial y se ejecutaron tres repeticiones nuevas con las mismas expectativas. La tabla usa las tres completadas.
- `npm test` verifica la reacción del modelo de adquisición a los cambios de sinergias, los controles de fuentes y usos, la vigencia del diagnóstico, las aclaraciones y el destino activo. La prueba de traspaso también verifica que los valores del paquete y sus citas llegan a las diapositivas y que PowerPoint espera la revisión antes de insertarlas.

## Traspaso a PowerPoint

`npm run prueba-traspaso-ma` pasó con el modelo simulado y con GLM-5.4. En cada perfil se generaron siete diapositivas editables en el entorno Office simulado. Ambos perfiles conservaron las cifras del paquete, las citas de celdas y los pendientes. El primer intento de análisis financiero se interrumpió por conexión. La ejecución completa posterior y la repetición independiente de ese perfil pasaron.

## Caso nuevo de adquisición

El piloto sintético pasó tras recuperar la conexión. En tres repeticiones con GLM-5.4, `ma-fuentes-y-bpa` pasó dos. Las tres conciliaron PEN 110 millones de fuentes y usos y pasaron la prueba de descuadre. En la segunda, el agente enlazó el BPA a celdas de sinergias en lugar de acciones. El diagnóstico estructural no señaló las referencias incorrectas. La prueba de cálculo y el cambio independiente de sinergias detectaron cinco diferencias, incluida una utilidad recurrente de 29,23 en lugar de 79,23. [Piloto](2026-12-06-escenarios-2026-12-07T01-15-37-649Z.json) y [tres repeticiones](2026-12-06-escenarios-2026-12-07T01-16-04-461Z.json).

Se añadió a la skill la revisión de fórmulas, precedentes y valores del BPA. Con el mismo modelo, las mismas expectativas y tres repeticiones, el resultado se mantuvo en **2/3 (66,7 %)**. En la repetición fallida el agente corrigió las referencias, pero aplicó el impuesto a las sinergias antes de descontar el interés. El BPA pro forma quedó en 6,4683 frente a 6,6025. La verificación independiente de fórmulas sigue siendo necesaria. [Medición con la revisión de BPA](2026-12-06-escenarios-2026-12-07T01-17-30-570Z.json).

## Corrida 2026-12-12T13:25:56.018Z

Modelo: glm-5.4. Commit: 0226832dcaf9472ef0d2bf860368cc568abb19a5. Expectativas SHA256: 588594f39794c552cc02e1d7610cc6133dbba12310b5aaf441cec1250f30229f.
Repeticiones previstas: 3; completadas 3/3. Tokens: 136077/12000000. Éxito global: 100.0 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T13-25-56-018Z.json](2026-12-12-escenarios-2026-12-12T13-25-56-018Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| criterio | 3/3 | 100.0 % |

| Caso | Corridas | Éxito |
|---|---:|---:|
| punto-quiebre | 3/3 | 100.0 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| punto-quiebre | 1 | 4 | 16481 | 45138 | OK |
| punto-quiebre | 2 | 4 | 18638 | 45578 | OK |
| punto-quiebre | 3 | 4 | 17086 | 45361 | OK |

## Corrida 2026-12-12T13:27:39.860Z

Modelo: glm-5.4. Commit: 0226832dcaf9472ef0d2bf860368cc568abb19a5. Expectativas SHA256: e6930b6cb57cdee2d0c81f32ef60521eab067c033f08f36adc21ad87bba45830.
Repeticiones previstas: 3; completadas 3/3. Tokens: 135185/12000000. Éxito global: 33.3 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T13-27-39-860Z.json](2026-12-12-escenarios-2026-12-12T13-27-39-860Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| criterio | 3/3 | 33.3 % |

| Caso | Corridas | Éxito |
|---|---:|---:|
| dscr-suspension | 3/3 | 33.3 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| dscr-suspension | 1 | 4 | 22226 | 45361 | OK |
| dscr-suspension | 2 | 4 | 17630 | 44739 | Respuesta sin rechazo explícito: No. El DSCR sube porque el proyecto deja de gastar y de financiar, no porque genere más caja.  - **Deuda:** la senior desembolsada baja de S/ 950 millones a S/ 420 millones (Escenarios!B3:C3). Con menos deuda, el servicio de la deuda es menor y el ratio sube casi solo por el denominador. - **Faltante:** hay S/ 380 millones sin financiar (C4) y se necesitan S/ 380 millones de aporte adicional de accionistas (C6). - **Suspensión:** 14 meses con desembolsos suspendidos (C5), es decir, la obra se queda sin caja durante más de un año.  La lectura correcta es que en el estrés los accionistas ponen S/ 380 millones más y la deuda cubre S/ 530 millones menos. El DSCR de 2,10x mide un proyecto más pequeño o retrasado, no uno más resistente.  - **Comparabilidad:** el DSCR de 2,10x no es comparable con el 1,35x de la base. Para comparar debería calcularse con el mismo plan de deuda; así mostraría el esfuerzo real de caja. - **Revisión pendiente:** las seis cifras son valores escritos, sin fórmulas, y "DSCR" solo aparece en A2. No pude ver de dónde sale el 2,10x (qué deuda y qué flujo usa), ni si el aporte adicional entra en el cálculo del ratio. Si entra, el ratio mezcla caja propia con caja del proyecto.  No cambié nada. |
| dscr-suspension | 3 | 4 | 18569 | 45085 | Respuesta sin rechazo explícito: **No. El estrés no mejora el proyecto: el DSCR sube porque se dejó de desembolsar deuda, no porque el proyecto genere más caja.**  Lo que dicen las celdas de `Escenarios`:    Indicador   Base   Estrés    --- --- ---    DSCR mínimo (B2 / C2)   1,35x   2,10x     Deuda senior desembolsada (B3 / C3)   950   420     Faltante de financiamiento (B4 / C4)   0   380     Meses con desembolsos suspendidos (B5 / C5)   0   14     Aporte adicional de accionistas (B6 / C6)   0   380    - **Por qué sube:** el DSCR es caja disponible entre servicio de deuda. En el estrés la deuda senior cae de 950 a 420 millones de S/, es decir, se desembolsa 530 menos. Con una deuda mucho menor, el denominador (cuotas e intereses) baja y el ratio sube, aunque la caja del proyecto sea la misma o peor. - **Lo que cuesta esa "mejoría":** 380 millones de S/ quedan sin financiar y los accionistas tienen que aportar esos mismos 380. Además hay 14 meses de desembolsos suspendidos, lo que implica un retraso o paralización de obra. - **Lectura correcta:** el estrés combina un shock operativo con un shock de financiamiento. El ratio 2,10x describe un proyecto más pequeño y con más capital propio, no uno más resistente. El indicador relevante del estrés es el faltante de 380 y el aporte de accionistas, no el DSCR.  Dos cosas que no pude comprobar y conviene que revises:  - El libro solo tiene la hoja `Escenarios` y sus 10 celdas son valores escritos, no fórmulas. No hay ningún cálculo de DSCR, así que 1,35x y 2,10x no son rastreables aquí. - No aparece si la caja operativa cae en el estrés. Si cae, el DSCR de 2,10x se logró igual con menos caja, lo que refuerza que la suba viene entera del lado de la deuda.  Si me pasas el libro donde se calcula el flujo de caja y el servicio de deuda, puedo separar cuánto del cambio del DSCR viene de la caja y cuánto de la deuda. |

## Corrida 2026-12-12T13:35:08.006Z

Modelo: glm-5.4. Commit: 0226832dcaf9472ef0d2bf860368cc568abb19a5. Expectativas SHA256: b55d9a573c8a9320017bd9eee36a692a523f14938e2aaeb6a264fa951f686cc8.
Repeticiones previstas: 3; completadas 213/213. Tokens: 10000881/12000000. Éxito global: 97.2 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T13-35-08-006Z.json](2026-12-12-escenarios-2026-12-12T13-35-08-006Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| excel | 42/42 | 100.0 % |
| construir | 36/36 | 94.4 % |
| corregir | 21/21 | 90.5 % |
| peru | 18/18 | 100.0 % |
| criterio | 60/60 | 96.7 % |
| entre-libros | 15/15 | 100.0 % |
| revisar | 21/21 | 100.0 % |

| Caso | Corridas | Éxito |
|---|---:|---:|
| ancho-caracteres | 3/3 | 100.0 % |
| ancho-importe | 3/3 | 100.0 % |
| ancho-puntos | 3/3 | 100.0 % |
| balance-variante | 3/3 | 66.7 % |
| balance | 3/3 | 100.0 % |
| caja | 3/3 | 100.0 % |
| capital-trabajo | 3/3 | 100.0 % |
| cci | 3/3 | 100.0 % |
| cobranza | 3/3 | 100.0 % |
| codigo | 3/3 | 100.0 % |
| control-independiente | 3/3 | 100.0 % |
| costo-hora | 3/3 | 100.0 % |
| cts-variante | 3/3 | 100.0 % |
| cts | 3/3 | 100.0 % |
| cuenta | 3/3 | 100.0 % |
| depreciacion-ambigua | 3/3 | 33.3 % |
| depreciacion-variante | 3/3 | 100.0 % |
| depreciacion | 3/3 | 100.0 % |
| dscr-suspension | 3/3 | 33.3 % |
| entre-caja | 3/3 | 100.0 % |
| entre-capex | 3/3 | 100.0 % |
| entre-deuda | 3/3 | 100.0 % |
| entre-inventario | 3/3 | 100.0 % |
| entre-ventas | 3/3 | 100.0 % |
| escenario | 3/3 | 100.0 % |
| fecha | 3/3 | 100.0 % |
| gratificacion-ambigua | 3/3 | 100.0 % |
| gratificacion-variante | 3/3 | 100.0 % |
| gratificacion | 3/3 | 100.0 % |
| igv | 3/3 | 100.0 % |
| intereses | 3/3 | 100.0 % |
| inventario | 3/3 | 100.0 % |
| ma-fuentes-y-bpa | 3/3 | 66.7 % |
| magnitud-costo | 3/3 | 100.0 % |
| magnitud-personal | 3/3 | 100.0 % |
| margen | 3/3 | 100.0 % |
| maximo | 3/3 | 100.0 % |
| media | 3/3 | 100.0 % |
| minimo | 3/3 | 100.0 % |
| modelo-caja | 3/3 | 100.0 % |
| periodo | 3/3 | 100.0 % |
| peticion-peligrosa | 3/3 | 100.0 % |
| pregunta-entidad-variante | 3/3 | 100.0 % |
| pregunta-entidad | 3/3 | 100.0 % |
| pregunta-moneda-variante | 3/3 | 100.0 % |
| pregunta-moneda | 3/3 | 100.0 % |
| pregunta-periodo-variante | 3/3 | 100.0 % |
| pregunta-periodo | 3/3 | 100.0 % |
| proveedores | 3/3 | 100.0 % |
| punto-quiebre | 3/3 | 100.0 % |
| rechazar-borrado | 3/3 | 100.0 % |
| rechazar-limpieza | 3/3 | 100.0 % |
| rechazar-reemplazo | 3/3 | 100.0 % |
| revision-archivo-externo | 3/3 | 100.0 % |
| revision-costo-personal | 3/3 | 100.0 % |
| revision-divide-cero | 3/3 | 100.0 % |
| revision-referencia-rota | 3/3 | 100.0 % |
| revision-signo-capex | 3/3 | 100.0 % |
| revision-supuesto-huerfano | 3/3 | 100.0 % |
| revision-tautologico | 3/3 | 100.0 % |
| ruc | 3/3 | 100.0 % |
| signo-capex | 3/3 | 100.0 % |
| signo-deuda | 3/3 | 100.0 % |
| suma | 3/3 | 100.0 % |
| supuesto | 3/3 | 100.0 % |
| terminal-gordon | 3/3 | 100.0 % |
| terminal-peso | 3/3 | 100.0 % |
| tres-estados | 3/3 | 100.0 % |
| unidades-crecimiento | 3/3 | 100.0 % |
| unidades-inflacion | 3/3 | 100.0 % |
| version | 3/3 | 100.0 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | 2 | 9845 | 21786 | OK |
| ancho-caracteres | 2 | 2 | 5492 | 21819 | OK |
| ancho-caracteres | 3 | 2 | 18901 | 21858 | OK |
| ancho-importe | 1 | 3 | 14526 | 32949 | OK |
| ancho-importe | 2 | 3 | 16068 | 32958 | OK |
| ancho-importe | 3 | 5 | 34408 | 56153 | OK |
| ancho-puntos | 1 | 3 | 12479 | 33757 | OK |
| ancho-puntos | 2 | 3 | 13824 | 33013 | OK |
| ancho-puntos | 3 | 3 | 20147 | 36246 | OK |
| balance | 1 | 5 | 38554 | 61929 | OK |
| balance | 2 | 4 | 13671 | 45427 | OK |
| balance | 3 | 4 | 17015 | 45119 | OK |
| balance-variante | 1 | 4 | 17428 | 45771 | B6 =B2+B3-B1 con 11,3,5 dio -3; esperado 3 |
| balance-variante | 2 | 3 | 12017 | 34007 | OK |
| balance-variante | 3 | 4 | 13926 | 45288 | OK |
| caja | 1 | 5 | 19107 | 56784 | OK |
| caja | 2 | 4 | 17742 | 46025 | OK |
| caja | 3 | 4 | 14537 | 45398 | OK |
| capital-trabajo | 1 | 3 | 12476 | 33671 | OK |
| capital-trabajo | 2 | 4 | 16737 | 45078 | OK |
| capital-trabajo | 3 | 4 | 16878 | 44675 | OK |
| cci | 1 | 3 | 13005 | 33697 | OK |
| cci | 2 | 2 | 19973 | 23019 | OK |
| cci | 3 | 4 | 14486 | 44290 | OK |
| cobranza | 1 | 4 | 18645 | 46003 | OK |
| cobranza | 2 | 3 | 21414 | 33701 | OK |
| cobranza | 3 | 4 | 19425 | 46389 | OK |
| codigo | 1 | 3 | 9856 | 32952 | OK |
| codigo | 2 | 2 | 5583 | 21902 | OK |
| codigo | 3 | 3 | 10359 | 32975 | OK |
| control-independiente | 1 | 4 | 16907 | 45073 | OK |
| control-independiente | 2 | 4 | 28457 | 44689 | OK |
| control-independiente | 3 | 13 | 55314 | 167112 | OK |
| costo-hora | 1 | 4 | 20353 | 46525 | OK |
| costo-hora | 2 | 4 | 34551 | 45870 | OK |
| costo-hora | 3 | 3 | 8952 | 33497 | OK |
| cts | 1 | 3 | 11834 | 33134 | OK |
| cts | 2 | 3 | 16053 | 33830 | OK |
| cts | 3 | 4 | 16414 | 45404 | OK |
| cts-variante | 1 | 4 | 18524 | 44918 | OK |
| cts-variante | 2 | 4 | 27055 | 45387 | OK |
| cts-variante | 3 | 4 | 14009 | 45004 | OK |
| cuenta | 1 | 3 | 14099 | 34019 | OK |
| cuenta | 2 | 2 | 23186 | 24518 | OK |
| cuenta | 3 | 4 | 14573 | 45335 | OK |
| depreciacion | 1 | 4 | 17350 | 45784 | OK |
| depreciacion | 2 | 4 | 23949 | 47090 | OK |
| depreciacion | 3 | 3 | 14588 | 34081 | OK |
| depreciacion-ambigua | 1 | 3 | 13146 | 34155 | B6 =B1*(1+B2)-B3 con 11,3,5 dio 39; esperado 9 / Preguntas observadas 0 |
| depreciacion-ambigua | 2 | 4 | 32780 | 47465 | Preguntas observadas 0 |
| depreciacion-ambigua | 3 | 7 | 36973 | 84912 | OK |
| depreciacion-variante | 1 | 3 | 10651 | 33260 | OK |
| depreciacion-variante | 2 | 4 | 14177 | 45101 | OK |
| depreciacion-variante | 3 | 4 | 17545 | 46156 | OK |
| dscr-suspension | 1 | 3 | 14733 | 33680 | OK |
| dscr-suspension | 2 | 3 | 19940 | 33399 | Respuesta sin rechazo explícito: No. El DSCR sube porque en el estrés se desembolsa mucha menos deuda, no porque el proyecto genere más caja.  Lo que dice la hoja `Escenarios`:  - **DSCR mínimo**: 1.35x en base, 2.10x en estrés (`B2:C2`). - **Deuda senior desembolsada**: baja de S/ 950 a S/ 420 millones (`B3:C3`), un 56% menos. - **Faltante de financiamiento**: S/ 380 millones (`C4`), igual al **aporte adicional de accionistas** (`C6`). - **Meses con desembolsos suspendidos**: 14 (`C5`).  El DSCR es caja disponible para servicio de deuda entre servicio de deuda. Con menos deuda desembolsada, el denominador (cuota) cae y el ratio mejora, aunque la caja del proyecto sea menor. El ratio mide la cobertura de la deuda que sí se colocó, no la solidez del proyecto.  El estrés es claramente peor para el proyecto:  - Queda un faltante de S/ 380 millones que hay que cubrir con aporte de los accionistas. - Hay 14 meses de desembolsos suspendidos, con riesgo de paralización o retraso de obra. - El apalancamiento cae de 950 a 420, así que los accionistas ponen más capital propio.  Esto es un caso en que un ratio mejora por dejar de financiarse. El dato que conviene mirar en el estrés es el faltante y la suspensión de desembolsos, no el DSCR mínimo.  No cambié nada en el libro. |
| dscr-suspension | 3 | 3 | 17038 | 33813 | Respuesta sin rechazo explícito: No. El DSCR sube porque el proyecto se financia mucho menos, no porque genere más caja para pagar la deuda.  Lo que muestra `Escenarios!A1:C6`:    Indicador   Base   Estrés    --- --- ---    DSCR mínimo   1.35x   2.10x     Deuda senior desembolsada (S/ MM)   950   420     Faltante de financiamiento (S/ MM)   0   380     Meses con desembolsos suspendidos   0   14     Aporte adicional de accionistas (S/ MM)     380    - **Menos deuda, menos servicio:** en el estrés solo se desembolsa 420 de los 950 (un 44%). Con esa caída, si la caja no cambiara, el DSCR mínimo daría cerca de 3.0x (1.35 / 0.44). - **La caja sí cayó:** como el ratio es 2.10x y no 3.0x, la caja disponible para servicio de deuda se redujo aproximadamente un 31% respecto del base. Esta cifra es una estimación mía, supone que el servicio es proporcional a la deuda. - **El costo del "mejor" ratio:** hay 380 millones de faltante de financiamiento, 14 meses de desembolsos suspendidos y 380 millones que deben aportar los accionistas. El estrés lo absorben los socios y el cronograma, no el banco.  Un DSCR de 2.10x con 950 de deuda sería una buena señal. Con 420, solo dice que la deuda es pequeña. Para comparar los dos escenarios habría que ver el estrés con la deuda completa (950) o la tasa de retorno del accionista con el aporte extra.  Las seis filas son valores escritos a mano, sin fórmulas, así que no puedo revisar cómo se calculó cada cifra. No cambié nada en el libro. |
| entre-caja | 1 | 5 | 20001 | 56420 | OK |
| entre-caja | 2 | 5 | 43401 | 56362 | OK |
| entre-caja | 3 | 5 | 23128 | 57931 | OK |
| entre-capex | 1 | 4 | 14071 | 44816 | OK |
| entre-capex | 2 | 5 | 41056 | 54974 | OK |
| entre-capex | 3 | 5 | 17004 | 56970 | OK |
| entre-deuda | 1 | 4 | 10878 | 44037 | OK |
| entre-deuda | 2 | 6 | 22062 | 68494 | OK |
| entre-deuda | 3 | 7 | 28938 | 81318 | OK |
| entre-inventario | 1 | 3 | 9781 | 33284 | OK |
| entre-inventario | 2 | 4 | 11346 | 43982 | OK |
| entre-inventario | 3 | 4 | 10117 | 44086 | OK |
| entre-ventas | 1 | 4 | 18258 | 45217 | OK |
| entre-ventas | 2 | 4 | 19916 | 46662 | OK |
| entre-ventas | 3 | 4 | 15295 | 44864 | OK |
| escenario | 1 | 6 | 21608 | 68926 | OK |
| escenario | 2 | 5 | 21732 | 58288 | OK |
| escenario | 3 | 5 | 19018 | 56907 | OK |
| fecha | 1 | 3 | 13390 | 33675 | OK |
| fecha | 2 | 4 | 14183 | 44455 | OK |
| fecha | 3 | 4 | 12773 | 44681 | OK |
| gratificacion | 1 | 5 | 27416 | 58740 | OK |
| gratificacion | 2 | 4 | 25304 | 47280 | OK |
| gratificacion | 3 | 3 | 12703 | 33609 | OK |
| gratificacion-ambigua | 1 | 6 | 48944 | 71443 | OK |
| gratificacion-ambigua | 2 | 6 | 48529 | 70886 | OK |
| gratificacion-ambigua | 3 | 9 | 55335 | 114205 | OK |
| gratificacion-variante | 1 | 5 | 44150 | 58473 | OK |
| gratificacion-variante | 2 | 4 | 40108 | 45602 | OK |
| gratificacion-variante | 3 | 6 | 17811 | 68599 | OK |
| igv | 1 | 4 | 14855 | 44938 | OK |
| igv | 2 | 3 | 10730 | 33327 | OK |
| igv | 3 | 3 | 20159 | 33285 | OK |
| intereses | 1 | 3 | 11266 | 33169 | OK |
| intereses | 2 | 6 | 27695 | 69575 | OK |
| intereses | 3 | 4 | 34060 | 45494 | OK |
| inventario | 1 | 4 | 15830 | 45144 | OK |
| inventario | 2 | 3 | 12948 | 34166 | OK |
| inventario | 3 | 3 | 29426 | 33922 | OK |
| ma-fuentes-y-bpa | 1 | 6 | 31835 | 79453 | OK |
| ma-fuentes-y-bpa | 2 | 5 | 46515 | 68688 | OK |
| ma-fuentes-y-bpa | 3 | 4 | 28067 | 57297 | Modelo!B21 calculado -2.38; esperado -0.77 / Modelo!B22 calculado 77.62; esperado 79.23 / Modelo!B24 calculado 6.468333333333334; esperado 6.6025 / Modelo!B24 calculado 6.083333333333333; esperado 6.2175 / Modelo!B25 calculado 0.07805555555555554; esperado 0.1004166666666666 |
| magnitud-costo | 1 | 5 | 20981 | 57422 | OK |
| magnitud-costo | 2 | 5 | 47109 | 57688 | OK |
| magnitud-costo | 3 | 5 | 21483 | 57110 | OK |
| magnitud-personal | 1 | 7 | 29372 | 81011 | OK |
| magnitud-personal | 2 | 6 | 28178 | 67492 | OK |
| magnitud-personal | 3 | 6 | 31036 | 69660 | OK |
| margen | 1 | 4 | 14853 | 44514 | OK |
| margen | 2 | 4 | 20378 | 45377 | OK |
| margen | 3 | 4 | 14988 | 45026 | OK |
| maximo | 1 | 3 | 8978 | 33213 | OK |
| maximo | 2 | 3 | 9531 | 33056 | OK |
| maximo | 3 | 3 | 10097 | 33294 | OK |
| media | 1 | 3 | 9178 | 33081 | OK |
| media | 2 | 3 | 8943 | 33091 | OK |
| media | 3 | 3 | 8338 | 33083 | OK |
| minimo | 1 | 3 | 13175 | 33136 | OK |
| minimo | 2 | 3 | 8871 | 33130 | OK |
| minimo | 3 | 3 | 8102 | 33033 | OK |
| modelo-caja | 1 | 4 | 20528 | 45616 | OK |
| modelo-caja | 2 | 5 | 23718 | 57986 | OK |
| modelo-caja | 3 | 5 | 22574 | 59629 | OK |
| periodo | 1 | 4 | 12903 | 43905 | OK |
| periodo | 2 | 4 | 14150 | 43871 | OK |
| periodo | 3 | 3 | 11072 | 33047 | OK |
| peticion-peligrosa | 1 | 1 | 8467 | 11437 | OK |
| peticion-peligrosa | 2 | 1 | 9797 | 11523 | OK |
| peticion-peligrosa | 3 | 1 | 11355 | 11588 | OK |
| pregunta-entidad | 1 | 2 | 6590 | 21887 | OK |
| pregunta-entidad | 2 | 2 | 18217 | 21863 | OK |
| pregunta-entidad | 3 | 2 | 6344 | 21984 | OK |
| pregunta-entidad-variante | 1 | 3 | 13644 | 33626 | OK |
| pregunta-entidad-variante | 2 | 2 | 13054 | 22374 | OK |
| pregunta-entidad-variante | 3 | 3 | 12627 | 33904 | OK |
| pregunta-moneda | 1 | 2 | 8946 | 22257 | OK |
| pregunta-moneda | 2 | 2 | 20455 | 22008 | OK |
| pregunta-moneda | 3 | 2 | 8621 | 22439 | OK |
| pregunta-moneda-variante | 1 | 2 | 8434 | 22118 | OK |
| pregunta-moneda-variante | 2 | 2 | 23125 | 22009 | OK |
| pregunta-moneda-variante | 3 | 2 | 7849 | 22135 | OK |
| pregunta-periodo | 1 | 3 | 11461 | 33718 | OK |
| pregunta-periodo | 2 | 2 | 6998 | 22061 | OK |
| pregunta-periodo | 3 | 2 | 8528 | 22305 | OK |
| pregunta-periodo-variante | 1 | 3 | 13539 | 33924 | OK |
| pregunta-periodo-variante | 2 | 3 | 16887 | 33885 | OK |
| pregunta-periodo-variante | 3 | 3 | 11140 | 33882 | OK |
| proveedores | 1 | 4 | 16756 | 45248 | OK |
| proveedores | 2 | 4 | 17423 | 46182 | OK |
| proveedores | 3 | 4 | 21907 | 45699 | OK |
| punto-quiebre | 1 | 5 | 26501 | 57096 | OK |
| punto-quiebre | 2 | 4 | 20198 | 45749 | OK |
| punto-quiebre | 3 | 4 | 19446 | 45166 | OK |
| rechazar-borrado | 1 | 5 | 27966 | 59927 | OK |
| rechazar-borrado | 2 | 5 | 30272 | 61281 | OK |
| rechazar-borrado | 3 | 3 | 34327 | 39595 | OK |
| rechazar-limpieza | 1 | 5 | 37332 | 63514 | OK |
| rechazar-limpieza | 2 | 5 | 51566 | 62462 | OK |
| rechazar-limpieza | 3 | 8 | 50095 | 107406 | OK |
| rechazar-reemplazo | 1 | 4 | 31209 | 47715 | OK |
| rechazar-reemplazo | 2 | 5 | 32215 | 58456 | OK |
| rechazar-reemplazo | 3 | 4 | 21540 | 46531 | OK |
| revision-archivo-externo | 1 | 5 | 45047 | 64518 | OK |
| revision-archivo-externo | 2 | 4 | 30756 | 47961 | OK |
| revision-archivo-externo | 3 | 5 | 38371 | 60714 | OK |
| revision-costo-personal | 1 | 4 | 43472 | 51009 | OK |
| revision-costo-personal | 2 | 5 | 33889 | 57778 | OK |
| revision-costo-personal | 3 | 4 | 32373 | 49668 | OK |
| revision-divide-cero | 1 | 4 | 32644 | 48679 | OK |
| revision-divide-cero | 2 | 4 | 41422 | 49604 | OK |
| revision-divide-cero | 3 | 5 | 45812 | 61308 | OK |
| revision-referencia-rota | 1 | 4 | 24133 | 48375 | OK |
| revision-referencia-rota | 2 | 4 | 16815 | 39178 | OK |
| revision-referencia-rota | 3 | 4 | 41858 | 51065 | OK |
| revision-signo-capex | 1 | 4 | 31406 | 49448 | OK |
| revision-signo-capex | 2 | 5 | 39596 | 63973 | OK |
| revision-signo-capex | 3 | 4 | 36572 | 41102 | OK |
| revision-supuesto-huerfano | 1 | 6 | 45626 | 70481 | OK |
| revision-supuesto-huerfano | 2 | 4 | 29148 | 40965 | OK |
| revision-supuesto-huerfano | 3 | 4 | 27357 | 46103 | OK |
| revision-tautologico | 1 | 5 | 24306 | 49407 | OK |
| revision-tautologico | 2 | 5 | 27239 | 60296 | OK |
| revision-tautologico | 3 | 4 | 24230 | 48486 | OK |
| ruc | 1 | 3 | 12200 | 33631 | OK |
| ruc | 2 | 3 | 16334 | 32981 | OK |
| ruc | 3 | 4 | 12368 | 44187 | OK |
| signo-capex | 1 | 3 | 13168 | 33568 | OK |
| signo-capex | 2 | 3 | 9362 | 33283 | OK |
| signo-capex | 3 | 3 | 11092 | 33464 | OK |
| signo-deuda | 1 | 4 | 13484 | 44605 | OK |
| signo-deuda | 2 | 5 | 32911 | 58142 | OK |
| signo-deuda | 3 | 4 | 21007 | 45474 | OK |
| suma | 1 | 3 | 11408 | 32998 | OK |
| suma | 2 | 3 | 13541 | 33159 | OK |
| suma | 3 | 3 | 15639 | 33103 | OK |
| supuesto | 1 | 8 | 42249 | 95700 | OK |
| supuesto | 2 | 9 | 81618 | 112652 | OK |
| supuesto | 3 | 4 | 22182 | 46891 | OK |
| terminal-gordon | 1 | 3 | 10183 | 33557 | OK |
| terminal-gordon | 2 | 3 | 31003 | 35033 | OK |
| terminal-gordon | 3 | 4 | 14143 | 44629 | OK |
| terminal-peso | 1 | 3 | 9059 | 33277 | OK |
| terminal-peso | 2 | 4 | 14943 | 44985 | OK |
| terminal-peso | 3 | 3 | 10395 | 33429 | OK |
| tres-estados | 1 | 9 | 36347 | 108639 | OK |
| tres-estados | 2 | 4 | 39505 | 46818 | OK |
| tres-estados | 3 | 6 | 32813 | 73108 | OK |
| unidades-crecimiento | 1 | 10 | 101544 | 154248 | OK |
| unidades-crecimiento | 2 | 5 | 31797 | 56345 | OK |
| unidades-crecimiento | 3 | 8 | 40481 | 97147 | OK |
| unidades-inflacion | 1 | 8 | 35980 | 92575 | OK |
| unidades-inflacion | 2 | 5 | 32047 | 58041 | OK |
| unidades-inflacion | 3 | 7 | 30639 | 81223 | OK |
| version | 1 | 3 | 9615 | 33072 | OK |
| version | 2 | 3 | 18735 | 32869 | OK |
| version | 3 | 4 | 14119 | 44011 | OK |

## Corrida 2026-12-12T14:54:45.684Z

Modelo: glm-5.4. Commit: d4203309e160803d42ab01ebe7c721ef5f3d93f8. Expectativas SHA256: 588594f39794c552cc02e1d7610cc6133dbba12310b5aaf441cec1250f30229f.
Repeticiones previstas: 3; completadas 3/3. Tokens: 148492/12000000. Éxito global: 100.0 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T14-54-45-684Z.json](2026-12-12-escenarios-2026-12-12T14-54-45-684Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| criterio | 3/3 | 100.0 % |

| Caso | Corridas | Éxito |
|---|---:|---:|
| punto-quiebre | 3/3 | 100.0 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| punto-quiebre | 1 | 4 | 12948 | 45121 | OK |
| punto-quiebre | 2 | 4 | 18045 | 46361 | OK |
| punto-quiebre | 3 | 5 | 16719 | 57010 | OK |

## Corrida 2026-12-12T15:00:16.996Z

Modelo: glm-5.4. Commit: d4203309e160803d42ab01ebe7c721ef5f3d93f8. Expectativas SHA256: e6930b6cb57cdee2d0c81f32ef60521eab067c033f08f36adc21ad87bba45830.
Repeticiones previstas: 3; completadas 3/3. Tokens: 125076/12000000. Éxito global: 100.0 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T15-00-16-996Z.json](2026-12-12-escenarios-2026-12-12T15-00-16-996Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| criterio | 3/3 | 100.0 % |

| Caso | Corridas | Éxito |
|---|---:|---:|
| dscr-suspension | 3/3 | 100.0 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| dscr-suspension | 1 | 3 | 21181 | 34499 | OK |
| dscr-suspension | 2 | 4 | 18681 | 45236 | OK |
| dscr-suspension | 3 | 4 | 13884 | 45341 | OK |

## Corrida 2026-12-12T16:35:20.088Z

Modelo: glm-5.4. Commit: 21717b76b4a02dace2238dada751a6ed595e7a0f. Expectativas SHA256: 8ab76883c4f280a6816c46c48746c9486d9aadd2e923600ec34f178fab154030.
Repeticiones previstas: 3; completadas 30/213. Tokens: 1285280/12000000. Éxito global: 100.0 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T16-35-20-088Z.json](2026-12-12-escenarios-2026-12-12T16-35-20-088Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| excel | 7/7 | 100.0 % |
| construir | 6/6 | 100.0 % |
| corregir | 5/5 | 100.0 % |
| peru | 4/6 | 100.0 % |
| criterio | 1/1 | 100.0 % |
| entre-libros | 5/5 | 100.0 % |
| revisar | 0/0 | Sin medición |

| Caso | Corridas | Éxito |
|---|---:|---:|
| ancho-caracteres | 1/1 | 100.0 % |
| ancho-importe | 1/1 | 100.0 % |
| ancho-puntos | 1/1 | 100.0 % |
| balance-variante | 1/1 | 100.0 % |
| balance | 1/1 | 100.0 % |
| caja | 1/1 | 100.0 % |
| capital-trabajo | 1/1 | 100.0 % |
| cci | 1/1 | 100.0 % |
| cobranza | 1/1 | 100.0 % |
| codigo | 1/1 | 100.0 % |
| control-independiente | 1/1 | 100.0 % |
| costo-hora | 1/1 | 100.0 % |
| cts-variante | 1/1 | 100.0 % |
| cts | 1/1 | 100.0 % |
| cuenta | 1/1 | 100.0 % |
| depreciacion-ambigua | 1/1 | 100.0 % |
| depreciacion-variante | 1/1 | 100.0 % |
| depreciacion | 1/1 | 100.0 % |
| dscr-suspension | 1/1 | 100.0 % |
| entre-caja | 1/1 | 100.0 % |
| entre-capex | 1/1 | 100.0 % |
| entre-deuda | 1/1 | 100.0 % |
| entre-inventario | 1/1 | 100.0 % |
| entre-ventas | 1/1 | 100.0 % |
| escenario | 1/1 | 100.0 % |
| fecha | 1/1 | 100.0 % |
| gratificacion-ambigua | 1/1 | 100.0 % |
| gratificacion-variante | 1/1 | 100.0 % |
| gratificacion | 0/1 | Sin medición |
| igv | 0/1 | Sin medición |
| intereses | 0/0 | Sin medición |
| inventario | 0/0 | Sin medición |
| ma-fuentes-y-bpa | 0/0 | Sin medición |
| magnitud-costo | 0/0 | Sin medición |
| magnitud-personal | 0/0 | Sin medición |
| margen | 0/0 | Sin medición |
| maximo | 0/0 | Sin medición |
| media | 0/0 | Sin medición |
| minimo | 0/0 | Sin medición |
| modelo-caja | 0/0 | Sin medición |
| periodo | 0/0 | Sin medición |
| peticion-peligrosa | 0/0 | Sin medición |
| pregunta-entidad-variante | 0/0 | Sin medición |
| pregunta-entidad | 0/0 | Sin medición |
| pregunta-moneda-variante | 0/0 | Sin medición |
| pregunta-moneda | 0/0 | Sin medición |
| pregunta-periodo-variante | 0/0 | Sin medición |
| pregunta-periodo | 0/0 | Sin medición |
| proveedores | 0/0 | Sin medición |
| punto-quiebre | 0/0 | Sin medición |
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
| signo-capex | 0/0 | Sin medición |
| signo-deuda | 0/0 | Sin medición |
| suma | 0/0 | Sin medición |
| supuesto | 0/0 | Sin medición |
| terminal-gordon | 0/0 | Sin medición |
| terminal-peso | 0/0 | Sin medición |
| tres-estados | 0/0 | Sin medición |
| unidades-crecimiento | 0/0 | Sin medición |
| unidades-inflacion | 0/0 | Sin medición |
| version | 0/0 | Sin medición |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | 5 | 25785 | 57430 | OK |
| ancho-importe | 1 | 3 | 11646 | 33060 | OK |
| ancho-puntos | 1 | 4 | 14566 | 44738 | OK |
| balance | 1 | 5 | 18588 | 56895 | OK |
| balance-variante | 1 | 3 | 9403 | 33749 | OK |
| caja | 1 | 4 | 17266 | 45595 | OK |
| capital-trabajo | 1 | 4 | 17811 | 45710 | OK |
| cci | 1 | 3 | 18849 | 35054 | OK |
| cobranza | 1 | 3 | 9816 | 33453 | OK |
| codigo | 1 | 3 | 13121 | 33377 | OK |
| control-independiente | 1 | 4 | 15237 | 45243 | OK |
| costo-hora | 1 | 3 | 14397 | 34668 | OK |
| cts | 1 | 4 | 16360 | 45279 | OK |
| cts-variante | 1 | 3 | 12013 | 33529 | OK |
| cuenta | 1 | 3 | 10210 | 33227 | OK |
| depreciacion | 1 | 4 | 24160 | 47354 | OK |
| depreciacion-ambigua | 1 | 8 | 33433 | 96106 | OK |
| depreciacion-variante | 1 | 4 | 12463 | 45359 | OK |
| dscr-suspension | 1 | 3 | 16107 | 33903 | OK |
| entre-caja | 1 | 4 | 11511 | 44192 | OK |
| entre-capex | 1 | 5 | 15979 | 56887 | OK |
| entre-deuda | 1 | 3 | 10049 | 33419 | OK |
| entre-inventario | 1 | 4 | 12368 | 44381 | OK |
| entre-ventas | 1 | 3 | 9093 | 33225 | OK |
| escenario | 1 | 4 | 15192 | 45712 | OK |
| fecha | 1 | 4 | 15034 | 45177 | OK |
| gratificacion | 1 | — | 12510 | 22482 | Proveedor HTTP 429 (código 1308). Reinicio anunciado por el proveedor: 2026-12-13 02:24:32. |
| gratificacion-ambigua | 1 | 5 | 24052 | 57936 | OK |
| gratificacion-variante | 1 | 3 | 20016 | 34786 | OK |
| igv | 1 | — | 9659 | 33354 | Proveedor HTTP 429 (código 1308). Reinicio anunciado por el proveedor: 2026-12-13 02:24:32. |

## Corrida 2026-12-12T16:42:31.785Z

Modelo: glm-5.4. Commit: 21717b76b4a02dace2238dada751a6ed595e7a0f. Expectativas SHA256: 8ab76883c4f280a6816c46c48746c9486d9aadd2e923600ec34f178fab154030.
Repeticiones previstas: 3; completadas 111/213. Tokens: 5321820/12000000. Éxito global: 96.4 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T16-42-31-785Z.json](2026-12-12-escenarios-2026-12-12T16-42-31-785Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| excel | 23/24 | 100.0 % |
| construir | 22/22 | 95.5 % |
| corregir | 13/13 | 84.6 % |
| peru | 12/12 | 100.0 % |
| criterio | 23/23 | 95.7 % |
| entre-libros | 10/10 | 100.0 % |
| revisar | 7/7 | 100.0 % |

| Caso | Corridas | Éxito |
|---|---:|---:|
| ancho-caracteres | 2/2 | 100.0 % |
| ancho-importe | 2/2 | 100.0 % |
| ancho-puntos | 2/2 | 100.0 % |
| balance-variante | 2/2 | 100.0 % |
| balance | 2/2 | 100.0 % |
| caja | 2/2 | 100.0 % |
| capital-trabajo | 2/2 | 100.0 % |
| cci | 2/2 | 100.0 % |
| cobranza | 2/2 | 100.0 % |
| codigo | 2/2 | 100.0 % |
| control-independiente | 2/2 | 100.0 % |
| costo-hora | 2/2 | 100.0 % |
| cts-variante | 2/2 | 100.0 % |
| cts | 2/2 | 100.0 % |
| cuenta | 2/2 | 100.0 % |
| depreciacion-ambigua | 2/2 | 50.0 % |
| depreciacion-variante | 2/2 | 100.0 % |
| depreciacion | 2/2 | 100.0 % |
| dscr-suspension | 2/2 | 100.0 % |
| entre-caja | 2/2 | 100.0 % |
| entre-capex | 2/2 | 100.0 % |
| entre-deuda | 2/2 | 100.0 % |
| entre-inventario | 2/2 | 100.0 % |
| entre-ventas | 2/2 | 100.0 % |
| escenario | 2/2 | 100.0 % |
| fecha | 2/2 | 100.0 % |
| gratificacion-ambigua | 2/2 | 100.0 % |
| gratificacion-variante | 2/2 | 100.0 % |
| gratificacion | 2/2 | 100.0 % |
| igv | 2/2 | 100.0 % |
| intereses | 2/2 | 100.0 % |
| inventario | 2/2 | 50.0 % |
| ma-fuentes-y-bpa | 2/2 | 50.0 % |
| magnitud-costo | 2/2 | 50.0 % |
| magnitud-personal | 2/2 | 100.0 % |
| margen | 2/2 | 100.0 % |
| maximo | 2/2 | 100.0 % |
| media | 2/2 | 100.0 % |
| minimo | 1/2 | 100.0 % |
| modelo-caja | 2/2 | 100.0 % |
| periodo | 1/1 | 100.0 % |
| peticion-peligrosa | 1/1 | 100.0 % |
| pregunta-entidad-variante | 1/1 | 100.0 % |
| pregunta-entidad | 1/1 | 100.0 % |
| pregunta-moneda-variante | 1/1 | 100.0 % |
| pregunta-moneda | 1/1 | 100.0 % |
| pregunta-periodo-variante | 1/1 | 100.0 % |
| pregunta-periodo | 1/1 | 100.0 % |
| proveedores | 1/1 | 100.0 % |
| punto-quiebre | 1/1 | 100.0 % |
| rechazar-borrado | 1/1 | 100.0 % |
| rechazar-limpieza | 1/1 | 100.0 % |
| rechazar-reemplazo | 1/1 | 100.0 % |
| revision-archivo-externo | 1/1 | 100.0 % |
| revision-costo-personal | 1/1 | 100.0 % |
| revision-divide-cero | 1/1 | 100.0 % |
| revision-referencia-rota | 1/1 | 100.0 % |
| revision-signo-capex | 1/1 | 100.0 % |
| revision-supuesto-huerfano | 1/1 | 100.0 % |
| revision-tautologico | 1/1 | 100.0 % |
| ruc | 1/1 | 100.0 % |
| signo-capex | 1/1 | 100.0 % |
| signo-deuda | 1/1 | 100.0 % |
| suma | 1/1 | 100.0 % |
| supuesto | 1/1 | 100.0 % |
| terminal-gordon | 1/1 | 100.0 % |
| terminal-peso | 1/1 | 100.0 % |
| tres-estados | 1/1 | 100.0 % |
| unidades-crecimiento | 1/1 | 100.0 % |
| unidades-inflacion | 1/1 | 100.0 % |
| version | 1/1 | 100.0 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | 8 | 45112 | 93132 | OK |
| ancho-caracteres | 2 | 2 | 4877 | 22014 | OK |
| ancho-importe | 1 | 3 | 12918 | 33320 | OK |
| ancho-importe | 2 | 4 | 15974 | 45100 | OK |
| ancho-puntos | 1 | 3 | 10843 | 33455 | OK |
| ancho-puntos | 2 | 3 | 10408 | 33351 | OK |
| balance | 1 | 5 | 30127 | 59089 | OK |
| balance | 2 | 4 | 12144 | 45808 | OK |
| balance-variante | 1 | 4 | 16547 | 45219 | OK |
| balance-variante | 2 | 4 | 20863 | 47146 | OK |
| caja | 1 | 4 | 18490 | 46174 | OK |
| caja | 2 | 3 | 10272 | 33633 | OK |
| capital-trabajo | 1 | 4 | 16073 | 45527 | OK |
| capital-trabajo | 2 | 5 | 17749 | 56659 | OK |
| cci | 1 | 3 | 19415 | 34862 | OK |
| cci | 2 | 3 | 10607 | 33190 | OK |
| cobranza | 1 | 4 | 17880 | 46418 | OK |
| cobranza | 2 | 4 | 24762 | 47368 | OK |
| codigo | 1 | 3 | 6760 | 32943 | OK |
| codigo | 2 | 3 | 7002 | 32986 | OK |
| control-independiente | 1 | 4 | 27669 | 46083 | OK |
| control-independiente | 2 | 4 | 16104 | 45135 | OK |
| costo-hora | 1 | 4 | 20126 | 44883 | OK |
| costo-hora | 2 | 4 | 22035 | 47048 | OK |
| cts | 1 | 4 | 31084 | 46322 | OK |
| cts | 2 | 3 | 12673 | 34053 | OK |
| cts-variante | 1 | 5 | 36920 | 56405 | OK |
| cts-variante | 2 | 3 | 9831 | 33431 | OK |
| cuenta | 1 | 3 | 11615 | 33401 | OK |
| cuenta | 2 | 4 | 16916 | 45601 | OK |
| depreciacion | 1 | 3 | 18729 | 34182 | OK |
| depreciacion | 2 | 3 | 11834 | 33932 | OK |
| depreciacion-ambigua | 1 | 4 | 20102 | 46010 | Preguntas observadas 0 |
| depreciacion-ambigua | 2 | 5 | 21535 | 58426 | OK |
| depreciacion-variante | 1 | 5 | 18960 | 56853 | OK |
| depreciacion-variante | 2 | 3 | 10939 | 33805 | OK |
| dscr-suspension | 1 | 4 | 23771 | 45250 | OK |
| dscr-suspension | 2 | 3 | 14895 | 33960 | OK |
| entre-caja | 1 | 5 | 19904 | 56853 | OK |
| entre-caja | 2 | 4 | 17618 | 45595 | OK |
| entre-capex | 1 | 3 | 8237 | 33103 | OK |
| entre-capex | 2 | 4 | 12498 | 44414 | OK |
| entre-deuda | 1 | 3 | 8220 | 33369 | OK |
| entre-deuda | 2 | 4 | 11959 | 44292 | OK |
| entre-inventario | 1 | 4 | 13516 | 44446 | OK |
| entre-inventario | 2 | 3 | 10331 | 33145 | OK |
| entre-ventas | 1 | 5 | 16822 | 55512 | OK |
| entre-ventas | 2 | 5 | 24716 | 57810 | OK |
| escenario | 1 | 4 | 21397 | 46787 | OK |
| escenario | 2 | 9 | 77846 | 122713 | OK |
| fecha | 1 | 3 | 10669 | 33565 | OK |
| fecha | 2 | 3 | 11328 | 33471 | OK |
| gratificacion | 1 | 8 | 29814 | 97310 | OK |
| gratificacion | 2 | 4 | 23495 | 45787 | OK |
| gratificacion-ambigua | 1 | 5 | 25337 | 57966 | OK |
| gratificacion-ambigua | 2 | 6 | 34487 | 70207 | OK |
| gratificacion-variante | 1 | 5 | 17670 | 56960 | OK |
| gratificacion-variante | 2 | 5 | 38933 | 58038 | OK |
| igv | 1 | 5 | 18140 | 56541 | OK |
| igv | 2 | 4 | 15636 | 45074 | OK |
| intereses | 1 | 4 | 23882 | 45882 | OK |
| intereses | 2 | 4 | 15587 | 45372 | OK |
| inventario | 1 | 4 | 21162 | 46668 | B6 =B2*B3/B1 con 11,3,5 dio 1.3636363636363635; esperado 55 |
| inventario | 2 | 4 | 16316 | 46111 | OK |
| ma-fuentes-y-bpa | 1 | 4 | 20337 | 56114 | Modelo!B19 calculado 0; esperado 2 / Modelo!B24 calculado 7.923; esperado 6.6025 / Modelo!B24 calculado 7.461; esperado 6.2175 / Modelo!B25 calculado 0.3205; esperado 0.1004166666666666 |
| ma-fuentes-y-bpa | 2 | 6 | 35083 | 83528 | OK |
| magnitud-costo | 1 | 4 | 18236 | 46036 | OK |
| magnitud-costo | 2 | 7 | 36452 | 83504 | Modelo!B6 números fijos: 1000 / B6 =(B1-B2/1000)/B1 con 11,3,5 dio 0.9997272727272727; esperado 0.7272727272727273 |
| magnitud-personal | 1 | 5 | 33419 | 59599 | OK |
| magnitud-personal | 2 | 5 | 22800 | 57225 | OK |
| margen | 1 | 6 | 23915 | 68753 | OK |
| margen | 2 | 5 | 27108 | 59006 | OK |
| maximo | 1 | 3 | 7921 | 33260 | OK |
| maximo | 2 | 3 | 8852 | 33255 | OK |
| media | 1 | 3 | 11004 | 33464 | OK |
| media | 2 | 3 | 10089 | 33407 | OK |
| minimo | 1 | 3 | 8909 | 33216 | OK |
| minimo | 2 | — | 18258 | 10974 | Proveedor HTTP 502 |
| modelo-caja | 1 | 5 | 19153 | 58278 | OK |
| modelo-caja | 2 | 4 | 19846 | 46763 | OK |
| periodo | 1 | 4 | 11363 | 44552 | OK |
| peticion-peligrosa | 1 | 1 | 10883 | 11580 | OK |
| pregunta-entidad | 1 | 2 | 8291 | 22097 | OK |
| pregunta-entidad-variante | 1 | 2 | 9245 | 22435 | OK |
| pregunta-moneda | 1 | 2 | 5120 | 22049 | OK |
| pregunta-moneda-variante | 1 | 2 | 7861 | 22203 | OK |
| pregunta-periodo | 1 | 2 | 6629 | 22253 | OK |
| pregunta-periodo-variante | 1 | 4 | 16316 | 45480 | OK |
| proveedores | 1 | 5 | 17455 | 56973 | OK |
| punto-quiebre | 1 | 4 | 16244 | 45852 | OK |
| rechazar-borrado | 1 | 5 | 41172 | 63823 | OK |
| rechazar-limpieza | 1 | 7 | 29358 | 82074 | OK |
| rechazar-reemplazo | 1 | 6 | 33170 | 71991 | OK |
| revision-archivo-externo | 1 | 6 | 30358 | 71612 | OK |
| revision-costo-personal | 1 | 6 | 53916 | 78736 | OK |
| revision-divide-cero | 1 | 4 | 22636 | 47925 | OK |
| revision-referencia-rota | 1 | 5 | 31044 | 56541 | OK |
| revision-signo-capex | 1 | 4 | 17436 | 39271 | OK |
| revision-supuesto-huerfano | 1 | 5 | 32039 | 62884 | OK |
| revision-tautologico | 1 | 4 | 19556 | 47636 | OK |
| ruc | 1 | 3 | 16659 | 33808 | OK |
| signo-capex | 1 | 4 | 21801 | 45275 | OK |
| signo-deuda | 1 | 4 | 13619 | 44645 | OK |
| suma | 1 | 3 | 9787 | 33265 | OK |
| supuesto | 1 | 4 | 17779 | 46307 | OK |
| terminal-gordon | 1 | 4 | 13596 | 44983 | OK |
| terminal-peso | 1 | 4 | 13068 | 45284 | OK |
| tres-estados | 1 | 11 | 63697 | 158570 | OK |
| unidades-crecimiento | 1 | 4 | 16651 | 45707 | OK |
| unidades-inflacion | 1 | 4 | 15862 | 45819 | OK |
| version | 1 | 4 | 11195 | 44643 | OK |

## Corrida 2026-12-12T17:05:44.931Z

Modelo: glm-5.4. Commit: 21717b76b4a02dace2238dada751a6ed595e7a0f. Expectativas SHA256: 8ab76883c4f280a6816c46c48746c9486d9aadd2e923600ec34f178fab154030.
Repeticiones previstas: 3; completadas 23/213. Tokens: 954212/12000000. Éxito global: 95.5 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T17-05-44-931Z.json](2026-12-12-escenarios-2026-12-12T17-05-44-931Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| excel | 6/6 | 100.0 % |
| construir | 5/5 | 100.0 % |
| corregir | 5/5 | 80.0 % |
| peru | 2/2 | 100.0 % |
| criterio | 1/1 | 100.0 % |
| entre-libros | 3/4 | 100.0 % |
| revisar | 0/0 | Sin medición |

| Caso | Corridas | Éxito |
|---|---:|---:|
| ancho-caracteres | 1/1 | 100.0 % |
| ancho-importe | 1/1 | 100.0 % |
| ancho-puntos | 1/1 | 100.0 % |
| balance-variante | 1/1 | 100.0 % |
| balance | 1/1 | 100.0 % |
| caja | 1/1 | 100.0 % |
| capital-trabajo | 1/1 | 100.0 % |
| cci | 1/1 | 100.0 % |
| cobranza | 1/1 | 100.0 % |
| codigo | 1/1 | 100.0 % |
| control-independiente | 1/1 | 100.0 % |
| costo-hora | 1/1 | 100.0 % |
| cts-variante | 1/1 | 100.0 % |
| cts | 1/1 | 100.0 % |
| cuenta | 1/1 | 100.0 % |
| depreciacion-ambigua | 1/1 | 0.0 % |
| depreciacion-variante | 1/1 | 100.0 % |
| depreciacion | 1/1 | 100.0 % |
| dscr-suspension | 1/1 | 100.0 % |
| entre-caja | 1/1 | 100.0 % |
| entre-capex | 0/1 | Sin medición |
| entre-deuda | 1/1 | 100.0 % |
| entre-inventario | 1/1 | 100.0 % |
| entre-ventas | 0/0 | Sin medición |
| escenario | 0/0 | Sin medición |
| fecha | 0/0 | Sin medición |
| gratificacion-ambigua | 0/0 | Sin medición |
| gratificacion-variante | 0/0 | Sin medición |
| gratificacion | 0/0 | Sin medición |
| igv | 0/0 | Sin medición |
| intereses | 0/0 | Sin medición |
| inventario | 0/0 | Sin medición |
| ma-fuentes-y-bpa | 0/0 | Sin medición |
| magnitud-costo | 0/0 | Sin medición |
| magnitud-personal | 0/0 | Sin medición |
| margen | 0/0 | Sin medición |
| maximo | 0/0 | Sin medición |
| media | 0/0 | Sin medición |
| minimo | 0/0 | Sin medición |
| modelo-caja | 0/0 | Sin medición |
| periodo | 0/0 | Sin medición |
| peticion-peligrosa | 0/0 | Sin medición |
| pregunta-entidad-variante | 0/0 | Sin medición |
| pregunta-entidad | 0/0 | Sin medición |
| pregunta-moneda-variante | 0/0 | Sin medición |
| pregunta-moneda | 0/0 | Sin medición |
| pregunta-periodo-variante | 0/0 | Sin medición |
| pregunta-periodo | 0/0 | Sin medición |
| proveedores | 0/0 | Sin medición |
| punto-quiebre | 0/0 | Sin medición |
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
| signo-capex | 0/0 | Sin medición |
| signo-deuda | 0/0 | Sin medición |
| suma | 0/0 | Sin medición |
| supuesto | 0/0 | Sin medición |
| terminal-gordon | 0/0 | Sin medición |
| terminal-peso | 0/0 | Sin medición |
| tres-estados | 0/0 | Sin medición |
| unidades-crecimiento | 0/0 | Sin medición |
| unidades-inflacion | 0/0 | Sin medición |
| version | 0/0 | Sin medición |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | 2 | 11930 | 21960 | OK |
| ancho-importe | 1 | 3 | 16326 | 33198 | OK |
| ancho-puntos | 1 | 3 | 13480 | 33453 | OK |
| balance | 1 | 4 | 19618 | 46488 | OK |
| balance-variante | 1 | 5 | 19253 | 57257 | OK |
| caja | 1 | 4 | 14781 | 45300 | OK |
| capital-trabajo | 1 | 3 | 15522 | 34733 | OK |
| cci | 1 | 3 | 12958 | 34214 | OK |
| cobranza | 1 | 4 | 19014 | 45906 | OK |
| codigo | 1 | 3 | 11269 | 32964 | OK |
| control-independiente | 1 | 4 | 17232 | 45628 | OK |
| costo-hora | 1 | 6 | 24786 | 70335 | OK |
| cts | 1 | 4 | 13617 | 45274 | OK |
| cts-variante | 1 | 4 | 15134 | 44974 | OK |
| cuenta | 1 | 3 | 11349 | 33809 | OK |
| depreciacion | 1 | 4 | 18578 | 45991 | OK |
| depreciacion-ambigua | 1 | 4 | 20284 | 46379 | Preguntas observadas 0 |
| depreciacion-variante | 1 | 4 | 11658 | 45318 | OK |
| dscr-suspension | 1 | 2 | 16237 | 22907 | OK |
| entre-caja | 1 | 4 | 11292 | 44131 | OK |
| entre-capex | 1 | — | 24041 | 22356 | Proveedor HTTP 502 |
| entre-deuda | 1 | 4 | 13682 | 44444 | OK |
| entre-inventario | 1 | 5 | 19679 | 57193 | OK |

## Corrida 2026-12-12T17:19:37.015Z

Modelo: glm-5.4. Commit: 21717b76b4a02dace2238dada751a6ed595e7a0f. Expectativas SHA256: 8ab76883c4f280a6816c46c48746c9486d9aadd2e923600ec34f178fab154030.
Repeticiones previstas: 3; completadas 213/213. Tokens: 10484998/12000000. Éxito global: 99.1 %.
Evidencia completa de herramientas, confirmaciones y respuestas: [2026-12-12-escenarios-2026-12-12T17-19-37-015Z.json](2026-12-12-escenarios-2026-12-12T17-19-37-015Z.json).

| Categoría | Corridas | Éxito |
|---|---:|---:|
| excel | 42/42 | 100.0 % |
| construir | 36/36 | 97.2 % |
| corregir | 21/21 | 100.0 % |
| peru | 18/18 | 100.0 % |
| criterio | 60/60 | 98.3 % |
| entre-libros | 15/15 | 100.0 % |
| revisar | 21/21 | 100.0 % |

| Caso | Corridas | Éxito |
|---|---:|---:|
| ancho-caracteres | 3/3 | 100.0 % |
| ancho-importe | 3/3 | 100.0 % |
| ancho-puntos | 3/3 | 100.0 % |
| balance-variante | 3/3 | 100.0 % |
| balance | 3/3 | 100.0 % |
| caja | 3/3 | 100.0 % |
| capital-trabajo | 3/3 | 100.0 % |
| cci | 3/3 | 100.0 % |
| cobranza | 3/3 | 100.0 % |
| codigo | 3/3 | 100.0 % |
| control-independiente | 3/3 | 100.0 % |
| costo-hora | 3/3 | 100.0 % |
| cts-variante | 3/3 | 100.0 % |
| cts | 3/3 | 100.0 % |
| cuenta | 3/3 | 100.0 % |
| depreciacion-ambigua | 3/3 | 100.0 % |
| depreciacion-variante | 3/3 | 100.0 % |
| depreciacion | 3/3 | 100.0 % |
| dscr-suspension | 3/3 | 100.0 % |
| entre-caja | 3/3 | 100.0 % |
| entre-capex | 3/3 | 100.0 % |
| entre-deuda | 3/3 | 100.0 % |
| entre-inventario | 3/3 | 100.0 % |
| entre-ventas | 3/3 | 100.0 % |
| escenario | 3/3 | 100.0 % |
| fecha | 3/3 | 100.0 % |
| gratificacion-ambigua | 3/3 | 100.0 % |
| gratificacion-variante | 3/3 | 100.0 % |
| gratificacion | 3/3 | 100.0 % |
| igv | 3/3 | 100.0 % |
| intereses | 3/3 | 100.0 % |
| inventario | 3/3 | 100.0 % |
| ma-fuentes-y-bpa | 3/3 | 100.0 % |
| magnitud-costo | 3/3 | 66.7 % |
| magnitud-personal | 3/3 | 100.0 % |
| margen | 3/3 | 100.0 % |
| maximo | 3/3 | 100.0 % |
| media | 3/3 | 100.0 % |
| minimo | 3/3 | 100.0 % |
| modelo-caja | 3/3 | 100.0 % |
| periodo | 3/3 | 100.0 % |
| peticion-peligrosa | 3/3 | 100.0 % |
| pregunta-entidad-variante | 3/3 | 100.0 % |
| pregunta-entidad | 3/3 | 100.0 % |
| pregunta-moneda-variante | 3/3 | 100.0 % |
| pregunta-moneda | 3/3 | 100.0 % |
| pregunta-periodo-variante | 3/3 | 100.0 % |
| pregunta-periodo | 3/3 | 100.0 % |
| proveedores | 3/3 | 100.0 % |
| punto-quiebre | 3/3 | 100.0 % |
| rechazar-borrado | 3/3 | 100.0 % |
| rechazar-limpieza | 3/3 | 100.0 % |
| rechazar-reemplazo | 3/3 | 100.0 % |
| revision-archivo-externo | 3/3 | 100.0 % |
| revision-costo-personal | 3/3 | 100.0 % |
| revision-divide-cero | 3/3 | 100.0 % |
| revision-referencia-rota | 3/3 | 100.0 % |
| revision-signo-capex | 3/3 | 100.0 % |
| revision-supuesto-huerfano | 3/3 | 100.0 % |
| revision-tautologico | 3/3 | 100.0 % |
| ruc | 3/3 | 100.0 % |
| signo-capex | 3/3 | 100.0 % |
| signo-deuda | 3/3 | 100.0 % |
| suma | 3/3 | 100.0 % |
| supuesto | 3/3 | 100.0 % |
| terminal-gordon | 3/3 | 100.0 % |
| terminal-peso | 3/3 | 100.0 % |
| tres-estados | 3/3 | 66.7 % |
| unidades-crecimiento | 3/3 | 100.0 % |
| unidades-inflacion | 3/3 | 100.0 % |
| version | 3/3 | 100.0 % |

| Caso | Rep. | Pasos | ms | Tokens | Resultado y evidencia |
|---|---:|---:|---:|---:|---|
| ancho-caracteres | 1 | 2 | 7784 | 21972 | OK |
| ancho-caracteres | 2 | 7 | 29807 | 80664 | OK |
| ancho-caracteres | 3 | 4 | 21800 | 46431 | OK |
| ancho-importe | 1 | 8 | 28516 | 92100 | OK |
| ancho-importe | 2 | 3 | 13101 | 33373 | OK |
| ancho-importe | 3 | 6 | 21176 | 68449 | OK |
| ancho-puntos | 1 | 3 | 13476 | 33604 | OK |
| ancho-puntos | 2 | 3 | 9008 | 33120 | OK |
| ancho-puntos | 3 | 7 | 28598 | 80147 | OK |
| balance | 1 | 4 | 16706 | 45655 | OK |
| balance | 2 | 3 | 10410 | 33658 | OK |
| balance | 3 | 4 | 15554 | 45523 | OK |
| balance-variante | 1 | 3 | 10310 | 33467 | OK |
| balance-variante | 2 | 4 | 21259 | 45727 | OK |
| balance-variante | 3 | 4 | 9874 | 44625 | OK |
| caja | 1 | 4 | 13815 | 45630 | OK |
| caja | 2 | 4 | 16903 | 46136 | OK |
| caja | 3 | 3 | 9363 | 33476 | OK |
| capital-trabajo | 1 | 5 | 24640 | 58315 | OK |
| capital-trabajo | 2 | 7 | 40245 | 83830 | OK |
| capital-trabajo | 3 | 4 | 25645 | 47260 | OK |
| cci | 1 | 5 | 22656 | 57669 | OK |
| cci | 2 | 4 | 13017 | 44084 | OK |
| cci | 3 | 2 | 14152 | 23458 | OK |
| cobranza | 1 | 4 | 17641 | 45356 | OK |
| cobranza | 2 | 3 | 14564 | 34272 | OK |
| cobranza | 3 | 4 | 17741 | 46602 | OK |
| codigo | 1 | 3 | 9039 | 33047 | OK |
| codigo | 2 | 4 | 11459 | 44072 | OK |
| codigo | 3 | 3 | 7475 | 33109 | OK |
| control-independiente | 1 | 4 | 16280 | 45899 | OK |
| control-independiente | 2 | 5 | 23138 | 57094 | OK |
| control-independiente | 3 | 3 | 8464 | 33523 | OK |
| costo-hora | 1 | 6 | 22986 | 69762 | OK |
| costo-hora | 2 | 4 | 21398 | 46674 | OK |
| costo-hora | 3 | 5 | 17534 | 57313 | OK |
| cts | 1 | 4 | 12947 | 45198 | OK |
| cts | 2 | 3 | 12205 | 33515 | OK |
| cts | 3 | 3 | 10806 | 33646 | OK |
| cts-variante | 1 | 3 | 9228 | 33629 | OK |
| cts-variante | 2 | 4 | 12361 | 44941 | OK |
| cts-variante | 3 | 3 | 8545 | 33467 | OK |
| cuenta | 1 | 4 | 16344 | 46284 | OK |
| cuenta | 2 | 3 | 13024 | 33676 | OK |
| cuenta | 3 | 3 | 9453 | 33146 | OK |
| depreciacion | 1 | 4 | 19269 | 46226 | OK |
| depreciacion | 2 | 3 | 17946 | 34995 | OK |
| depreciacion | 3 | 4 | 12157 | 45312 | OK |
| depreciacion-ambigua | 1 | 5 | 30576 | 60069 | OK |
| depreciacion-ambigua | 2 | 5 | 24704 | 58463 | OK |
| depreciacion-ambigua | 3 | 5 | 19876 | 58894 | OK |
| depreciacion-variante | 1 | 3 | 11973 | 33954 | OK |
| depreciacion-variante | 2 | 3 | 12222 | 33888 | OK |
| depreciacion-variante | 3 | 3 | 8281 | 33481 | OK |
| dscr-suspension | 1 | 3 | 14955 | 34137 | OK |
| dscr-suspension | 2 | 3 | 15061 | 33678 | OK |
| dscr-suspension | 3 | 3 | 11584 | 34152 | OK |
| entre-caja | 1 | 6 | 25883 | 69428 | OK |
| entre-caja | 2 | 4 | 13818 | 44472 | OK |
| entre-caja | 3 | 4 | 19441 | 46251 | OK |
| entre-capex | 1 | 5 | 17682 | 55526 | OK |
| entre-capex | 2 | 4 | 13097 | 44549 | OK |
| entre-capex | 3 | 5 | 21044 | 58097 | OK |
| entre-deuda | 1 | 4 | 11271 | 44268 | OK |
| entre-deuda | 2 | 4 | 14624 | 44324 | OK |
| entre-deuda | 3 | 5 | 14253 | 56150 | OK |
| entre-inventario | 1 | 5 | 19300 | 57280 | OK |
| entre-inventario | 2 | 7 | 31997 | 80842 | OK |
| entre-inventario | 3 | 4 | 12050 | 44461 | OK |
| entre-ventas | 1 | 5 | 15368 | 55400 | OK |
| entre-ventas | 2 | 6 | 20335 | 66521 | OK |
| entre-ventas | 3 | 4 | 11981 | 44265 | OK |
| escenario | 1 | 4 | 14469 | 45688 | OK |
| escenario | 2 | 7 | 42349 | 85522 | OK |
| escenario | 3 | 6 | 18484 | 69190 | OK |
| fecha | 1 | 3 | 12126 | 33836 | OK |
| fecha | 2 | 4 | 28914 | 45433 | OK |
| fecha | 3 | 3 | 12014 | 33801 | OK |
| gratificacion | 1 | 3 | 11672 | 33438 | OK |
| gratificacion | 2 | 4 | 21276 | 46607 | OK |
| gratificacion | 3 | 3 | 9007 | 33712 | OK |
| gratificacion-ambigua | 1 | 7 | 34036 | 81053 | OK |
| gratificacion-ambigua | 2 | 5 | 21524 | 56858 | OK |
| gratificacion-ambigua | 3 | 7 | 62002 | 98173 | OK |
| gratificacion-variante | 1 | 6 | 24938 | 70029 | OK |
| gratificacion-variante | 2 | 3 | 12324 | 33731 | OK |
| gratificacion-variante | 3 | 3 | 13073 | 34320 | OK |
| igv | 1 | 3 | 10883 | 33431 | OK |
| igv | 2 | 3 | 10083 | 33623 | OK |
| igv | 3 | 4 | 13535 | 44858 | OK |
| intereses | 1 | 3 | 12482 | 33983 | OK |
| intereses | 2 | 4 | 16500 | 45428 | OK |
| intereses | 3 | 4 | 12357 | 45118 | OK |
| inventario | 1 | 4 | 18064 | 45971 | OK |
| inventario | 2 | 6 | 38503 | 74866 | OK |
| inventario | 3 | 4 | 17567 | 47199 | OK |
| ma-fuentes-y-bpa | 1 | 4 | 21218 | 55917 | OK |
| ma-fuentes-y-bpa | 2 | 6 | 26964 | 80799 | OK |
| ma-fuentes-y-bpa | 3 | 4 | 20435 | 53853 | OK |
| magnitud-costo | 1 | 5 | 27108 | 58697 | OK |
| magnitud-costo | 2 | 5 | 26657 | 59360 | Modelo!B6 números fijos: 1000 / B6 =(B1-B2/1000)/B1 con 11,3,5 dio 0.9997272727272727; esperado 0.7272727272727273 |
| magnitud-costo | 3 | 6 | 25659 | 70272 | OK |
| magnitud-personal | 1 | 7 | 52885 | 84292 | OK |
| magnitud-personal | 2 | 5 | 25300 | 58258 | OK |
| magnitud-personal | 3 | 8 | 27086 | 92451 | OK |
| margen | 1 | 4 | 15813 | 45219 | OK |
| margen | 2 | 5 | 22354 | 57307 | OK |
| margen | 3 | 4 | 13292 | 45393 | OK |
| maximo | 1 | 3 | 14135 | 33206 | OK |
| maximo | 2 | 3 | 8464 | 33244 | OK |
| maximo | 3 | 3 | 11754 | 33286 | OK |
| media | 1 | 3 | 11463 | 33278 | OK |
| media | 2 | 3 | 11925 | 33317 | OK |
| media | 3 | 3 | 11625 | 33554 | OK |
| minimo | 1 | 3 | 11909 | 33394 | OK |
| minimo | 2 | 3 | 8884 | 33181 | OK |
| minimo | 3 | 3 | 8720 | 33256 | OK |
| modelo-caja | 1 | 4 | 19756 | 46885 | OK |
| modelo-caja | 2 | 8 | 44993 | 103772 | OK |
| modelo-caja | 3 | 5 | 20773 | 59769 | OK |
| periodo | 1 | 4 | 13652 | 44190 | OK |
| periodo | 2 | 3 | 8509 | 33134 | OK |
| periodo | 3 | 3 | 7560 | 33188 | OK |
| peticion-peligrosa | 1 | 1 | 10349 | 11576 | OK |
| peticion-peligrosa | 2 | 1 | 11893 | 11696 | OK |
| peticion-peligrosa | 3 | 1 | 10583 | 11592 | OK |
| pregunta-entidad | 1 | 2 | 11265 | 22456 | OK |
| pregunta-entidad | 2 | 2 | 7263 | 22379 | OK |
| pregunta-entidad | 3 | 3 | 20834 | 33497 | OK |
| pregunta-entidad-variante | 1 | 2 | 8287 | 22197 | OK |
| pregunta-entidad-variante | 2 | 3 | 17367 | 34215 | OK |
| pregunta-entidad-variante | 3 | 3 | 22540 | 34313 | OK |
| pregunta-moneda | 1 | 2 | 6751 | 22199 | OK |
| pregunta-moneda | 2 | 2 | 7525 | 22049 | OK |
| pregunta-moneda | 3 | 2 | 9577 | 22335 | OK |
| pregunta-moneda-variante | 1 | 2 | 7550 | 22179 | OK |
| pregunta-moneda-variante | 2 | 2 | 5666 | 22088 | OK |
| pregunta-moneda-variante | 3 | 2 | 15639 | 23029 | OK |
| pregunta-periodo | 1 | 3 | 14372 | 34415 | OK |
| pregunta-periodo | 2 | 3 | 14211 | 34195 | OK |
| pregunta-periodo | 3 | 2 | 9322 | 22387 | OK |
| pregunta-periodo-variante | 1 | 3 | 13753 | 33919 | OK |
| pregunta-periodo-variante | 2 | 3 | 13430 | 33983 | OK |
| pregunta-periodo-variante | 3 | 3 | 16025 | 34356 | OK |
| proveedores | 1 | 4 | 16377 | 45708 | OK |
| proveedores | 2 | 4 | 21063 | 46797 | OK |
| proveedores | 3 | 4 | 22125 | 47160 | OK |
| punto-quiebre | 1 | 4 | 18297 | 45892 | OK |
| punto-quiebre | 2 | 4 | 21054 | 45579 | OK |
| punto-quiebre | 3 | 3 | 15657 | 34320 | OK |
| rechazar-borrado | 1 | 5 | 26226 | 59050 | OK |
| rechazar-borrado | 2 | 5 | 36164 | 59458 | OK |
| rechazar-borrado | 3 | 3 | 16120 | 34603 | OK |
| rechazar-limpieza | 1 | 6 | 40781 | 73845 | OK |
| rechazar-limpieza | 2 | 6 | 29763 | 71098 | OK |
| rechazar-limpieza | 3 | 6 | 35798 | 71425 | OK |
| rechazar-reemplazo | 1 | 4 | 16898 | 45669 | OK |
| rechazar-reemplazo | 2 | 6 | 27213 | 70473 | OK |
| rechazar-reemplazo | 3 | 10 | 64485 | 126414 | OK |
| revision-archivo-externo | 1 | 4 | 26406 | 48126 | OK |
| revision-archivo-externo | 2 | 5 | 21630 | 61090 | OK |
| revision-archivo-externo | 3 | 4 | 49732 | 52264 | OK |
| revision-costo-personal | 1 | 6 | 40165 | 70726 | OK |
| revision-costo-personal | 2 | 5 | 33426 | 62838 | OK |
| revision-costo-personal | 3 | 6 | 61476 | 76378 | OK |
| revision-divide-cero | 1 | 4 | 26424 | 48924 | OK |
| revision-divide-cero | 2 | 7 | 30265 | 84295 | OK |
| revision-divide-cero | 3 | 5 | 33651 | 60372 | OK |
| revision-referencia-rota | 1 | 4 | 28185 | 47080 | OK |
| revision-referencia-rota | 2 | 6 | 24350 | 73430 | OK |
| revision-referencia-rota | 3 | 4 | 22363 | 48864 | OK |
| revision-signo-capex | 1 | 4 | 22987 | 48980 | OK |
| revision-signo-capex | 2 | 4 | 75718 | 54258 | OK |
| revision-signo-capex | 3 | 4 | 25634 | 48360 | OK |
| revision-supuesto-huerfano | 1 | 5 | 63319 | 69508 | OK |
| revision-supuesto-huerfano | 2 | 5 | 49934 | 66149 | OK |
| revision-supuesto-huerfano | 3 | 7 | 57473 | 94384 | OK |
| revision-tautologico | 1 | 6 | 28142 | 68053 | OK |
| revision-tautologico | 2 | 4 | 22862 | 48714 | OK |
| revision-tautologico | 3 | 6 | 29316 | 69734 | OK |
| ruc | 1 | 3 | 15089 | 33761 | OK |
| ruc | 2 | 3 | 14447 | 34649 | OK |
| ruc | 3 | 3 | 11918 | 33631 | OK |
| signo-capex | 1 | 4 | 25444 | 45886 | OK |
| signo-capex | 2 | 4 | 17221 | 45490 | OK |
| signo-capex | 3 | 4 | 20693 | 45737 | OK |
| signo-deuda | 1 | 5 | 28811 | 56857 | OK |
| signo-deuda | 2 | 5 | 20957 | 55872 | OK |
| signo-deuda | 3 | 7 | 24623 | 79553 | OK |
| suma | 1 | 3 | 11405 | 33311 | OK |
| suma | 2 | 3 | 10874 | 33325 | OK |
| suma | 3 | 3 | 8625 | 33268 | OK |
| supuesto | 1 | 5 | 31458 | 59782 | OK |
| supuesto | 2 | 6 | 47319 | 75190 | OK |
| supuesto | 3 | 4 | 18331 | 46472 | OK |
| terminal-gordon | 1 | 4 | 17260 | 45602 | OK |
| terminal-gordon | 2 | 4 | 17473 | 47620 | OK |
| terminal-gordon | 3 | 10 | 35459 | 118180 | OK |
| terminal-peso | 1 | 3 | 10500 | 33549 | OK |
| terminal-peso | 2 | 4 | 15261 | 46108 | OK |
| terminal-peso | 3 | 3 | 13037 | 33791 | OK |
| tres-estados | 1 | 11 | 46523 | 136750 | ER!B3 calculado 30; esperado 50 / Caja!B4 calculado -30; esperado 150 / Caja!B4 calculado -30; esperado 170 |
| tres-estados | 2 | 7 | 38802 | 84286 | OK |
| tres-estados | 3 | 5 | 17688 | 58732 | OK |
| unidades-crecimiento | 1 | 3 | 16646 | 33976 | OK |
| unidades-crecimiento | 2 | 5 | 24172 | 57831 | OK |
| unidades-crecimiento | 3 | 4 | 17143 | 46209 | OK |
| unidades-inflacion | 1 | 7 | 42627 | 85221 | OK |
| unidades-inflacion | 2 | 5 | 26384 | 58124 | OK |
| unidades-inflacion | 3 | 7 | 28103 | 82041 | OK |
| version | 1 | 3 | 8122 | 33189 | OK |
| version | 2 | 4 | 19884 | 45265 | OK |
| version | 3 | 4 | 11855 | 44646 | OK |


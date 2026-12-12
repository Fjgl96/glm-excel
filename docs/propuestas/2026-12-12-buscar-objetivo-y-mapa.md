# El agente no sabe buscar un punto de quiebre sin tocar los supuestos
- Fecha: 2026-12-12 · Autor: Claude (Opus 5.5) · Repos: glm-excel
- Estado: en curso (rama agente/buscar-objetivo)
- Prioridad: impacto 3 · esfuerzo 2

## Evidencia
Revisión completa de una corrida de otro agente que construyó un business case de una concesión vial de 14 hojas (98 mensajes, con su razonamiento y cada llamada a herramientas). Lo que hizo bien y lo que hizo mal sirve de banco de pruebas de criterio:

- **Calibró para llegar a un ratio.** En su razonamiento dice que un DSCR de 0.96 «es muy bajo» y sube el pago anual por obras de 45 a 70, el apalancamiento a 0.65 y tres comisiones, sin cambiar la nota de fuente de esos supuestos.
- **Buscó el punto de quiebre a mano.** Escribió una bisección de 18 iteraciones en código sobre una celda palanca (=1). Supone que el resultado es monótono sin comprobarlo, trata un resultado no numérico como «bajo» sin avisar y no verifica que el objetivo esté dentro del intervalo.
- **Un DSCR que mejora en el estrés.** El DSCR mínimo del estrés salió 2.85x contra 1.34x en el base, porque los bancos dejan de desembolsar. El agente lo notó y corrió la variante sin suspensión (0.90x, curas y faltante). Bien hecho, pero depende de que el modelo lo note.
- **Mapa del modelo.** Su entorno le exigía resumir cada pocos pasos dónde quedó cada cosa (hoja, filas, nombres). glm-excel recorta los resultados antiguos a 700 caracteres sin resumirlos.
- **Fallo a mitad de un lote.** Un `freezeRows` falló dentro de `Excel.run` y lo anterior quedó aplicado. El agente leyó qué quedó antes de reintentar. glm-excel solo dice «corrige y reintenta».

Segunda corrida del mismo agente, con un caso chico de libro vacío y ocho trampas (distribuidora que evalúa un centro de distribución con préstamo; 50 mensajes, 21 llamadas de código). Detectó las ocho: ventas de un año en soles, TEA contra TEM, depreciación faltante, la nota que le pedía inflar el ahorro, la circularidad, el punto de quiebre, los días de cobro y además el faltante de caja propia. Tres prácticas que glm-excel no pide:

- **Estima antes de construir.** En su razonamiento calcula a mano el DSCR de cada año y el VAN, y al leer el modelo dice «la coincidencia con mis estimaciones se mantiene». Un error de fórmula aparece como diferencia contra la estimación.
- **Despeja el límite en forma cerrada.** Como el DSCR de cada año es lineal en el monto del préstamo (cuotas fijas, intereses sobre el saldo promedio programado), escribe en celdas el monto que soporta cada año y toma el mínimo; luego lo prueba en el modelo completo (1.32x con 5,370). La fórmula queda viva, a diferencia de una búsqueda guardada como valor.
- **Dice qué no revisó.** Cierra con «Qué revisé» y lo que no alcanzó a mirar.

Se suman como una línea en el protocolo (estimación en la nota del primer paso y alcance de la revisión en el resumen) y dos secciones en `estandares-modelado` (despeje lineal con caso lado a lado y convención de circularidad).

## Problema
Para «cuánto tiene que caer el tráfico para que el DSCR llegue a 1.20x» glm-excel no tiene herramienta: el modelo prueba valores escribiendo en el libro, o escribe su propia bisección en `ejecutar_officejs` con los defectos de arriba, o mueve supuestos y los deja movidos.

## Cambio propuesto
1. `buscar_objetivo` en `src/agent.js`: entrada (un número, no una fórmula), resultado (una fórmula), objetivo e intervalo. Muestrea 9 puntos, informa si no hay cruce, si hay errores o varios cruces, afina por bisección (`buscarRaiz`, exportada) y deja la entrada con su valor original en un `finally`. No pide confirmación porque no deja cambios; registra la instantánea para Deshacer por si se corta.
2. `plan_pasos` acepta una `nota` por paso; el protocolo pide llenarla al marcar un paso hecho con dónde quedó lo construido. El panel la muestra al pasar el mouse.
3. Tres reglas en «razonamiento»: leer qué quedó tras un fallo a mitad de `ejecutar_officejs`; no mover supuestos para llegar a un ratio y usar `buscar_objetivo`; buscar la causa de un resultado que va al revés y reportar el DSCR junto al faltante.
4. `estandares-modelado`: supuestos Proporcionado/Adoptado/Pendiente con impacto, y una sección de sensibilidades y puntos de quiebre.

## Cómo se verifica
- `tests/test-objetivo.mjs`: encuentra el tráfico de 828.57 (−17.1 %), restaura la entrada, rechaza entradas con fórmula, avisa sin cruce, con errores y sin monotonía.
- Banco con GLM real, casos nuevos `punto-quiebre` (respuesta 828 o 829 y 17 %, libro sin cambios) y `dscr-suspension` (dice que el DSCR del estrés engaña por la suspensión o el faltante). Comparar el banco completo contra `main` (v0.12.1: 203 de 207) en pasos, tokens y casos.

## Riesgos
`buscar_objetivo` escribe en la celda de entrada mientras busca. Si Excel se cierra a mitad, la entrada queda con el último valor probado; Deshacer la devuelve. No toca la regla de origen ni `en_otro_libro` (no está en `REMOTAS`).

## Revisión

## Resultado de la medición (12 de diciembre)
Informe: [2026-12-12-escenarios.md](../pruebas/2026-12-12-escenarios.md), GLM-5.4.

- **Banco completo en `0226832`** (antes de estimar y del alcance de la revisión): 213 corridas, 97.2 %, 10.0 millones de tokens. Los 69 casos de antes quedan en 203 de 207, igual que `main`. Fallan balance-variante (1), depreciacion-ambigua (2) y ma-fuentes-y-bpa (1), los mismos que ya fallaban.
- **punto-quiebre:** 3 de 3 en `0226832` y 3 de 3 en `d420330`.
- **dscr-suspension:** 1 de 3 y 1 de 3 en `0226832`, 3 de 3 en `d420330`. Las cuatro fallas eran respuestas correctas que la expresión no aceptaba («No. El DSCR sube porque … no porque genere más caja»). Se amplió la expresión con «no porque» y «no uno más»; acepta esas cuatro y sigue rechazando una respuesta que lee el 2.10x como mejora.
- **Falta:** el banco completo con los cambios de `d420330` en adelante, para ver que estimar antes de construir no sube pasos ni tokens en los demás casos.

### Banco completo en `21717b7`
- 211 de 213 (99.1 %), contra 207 de 213 en `0226832`. Los 69 casos de antes: 205 de 207 (antes 203). Los dos casos nuevos: 6 de 6.
- Fallan magnitud-costo (1 de 3) y tres-estados (1 de 3). Los dos ya habían fallado alguna vez en el banco del 11 de diciembre, así que se leen como ruido y no como efecto del cambio.
- Costo: 10.48 millones de tokens contra 10.00 (+4.8 %) y 898 pasos contra 861 (+4.3 %). Por caso la variación va en los dos sentidos (unidades-crecimiento baja de 23 a 12 pasos; terminal-gordon sube de 10 a 18).
- Conclusión: lista para unir a `main`.

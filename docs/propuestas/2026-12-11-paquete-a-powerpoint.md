# El paquete para PowerPoint solo viaja como archivo descargado
- Fecha: 2026-12-11 · Autor: Claude (Opus 5.5) · Repos: ambos
- Estado: implementada en `agente/paquete-a-powerpoint` (glm-excel) y `agente/paquete-desde-excel` (glm-ppt), sin unir
- Prioridad: impacto 2 · esfuerzo 2

## Evidencia
- `AGENTS.md` de los dos repositorios pone primero en «Pendientes conocidos»: «Conectar GLM-ppt al relevo de Excel (`app: "powerpoint"`)».
- glm-excel `main` ya depende del modo presentación de glm-ppt (`scripts/prueba-traspaso-ma.mjs` importa `presentacion.mjs` y `tests/panel-falso.mjs`), pero ese modo estaba solo en la rama `agente/referencias-ma` de glm-ppt, sin unir a su `main` v0.2.1.
- Hoy el traspaso exige descargar `paquete-glm-presentacion.json` en Excel y adjuntarlo a mano en PowerPoint.

## Problema
El relevo entre paneles ya existe en el servidor de Excel, pero PowerPoint no puede usarlo: su panel corre en otro origen (`https://localhost:3011`) y la regla de origen de Excel lo rechaza, con razón. Además, un panel de otra aplicación registrado en el relevo se tomaría por un libro.

## Cambio propuesto
- glm-ppt (v0.3.0): une `agente/referencias-ma` con `main`. El servidor agrega `/api/excel/registrar`, `/api/excel/pedidos` y `/api/excel/respuesta`, que hablan con `https://localhost:3000/api/paneles` de servidor a servidor. Registra el panel como `app: "powerpoint"`, acepta solo `recibir_paquete`, valida con `leerPaquete` y arma él mismo la respuesta. El panel muestra «Paquete recibido de Excel», cambia a «Propuesta de M&A» si estaba en una diapositiva vacía y espera a que la persona genere y revise. Bitácora: `paquete_excel` (ok, metricas, pendientes, error), sin contenido del paquete.
- glm-excel (v0.11.0): `enviarPaqueteAPowerPoint` y el botón «Enviar a PowerPoint» en la tarjeta del paquete. `esPanelExcel` deja fuera de `elegirPanel`, `en_otro_libro` y `libros_abiertos` a los paneles de otras aplicaciones. Bitácora: `paquete_powerpoint` (ok, metricas, error).

## Cómo se verifica
- glm-excel: `tests/test-entre-libros.mjs` (PowerPoint no se toma por libro; el envío llega como `recibir_paquete`; error con 0 o 2 presentaciones; el puente de un libro rechaza `recibir_paquete`) y `tests/test-powerpoint.mjs` (de punta a punta con el servidor real de Excel, el de PowerPoint y su panel simulado; se omite si `../glm-ppt` no tiene el relevo).
- glm-ppt: `tests/test-relevo-excel.mjs` (registro como PowerPoint, sin Excel no hay error, regla de origen, paquete válido, otras herramientas y paquetes inválidos rechazados, el panel carga y no inserta).
- `npm run prueba-traspaso-ma` sigue en verde con los dos perfiles.

## Riesgos
- No relaja `origenPermitido`: el servidor de PowerPoint llama sin cabecera `Origin`, como cualquier cliente local del mismo equipo. Las rutas `/api/excel/*` de glm-ppt aplican su propia regla de mismo origen.
- El modelo de Excel no tiene herramienta para enviar a PowerPoint: solo lo hace el botón que pulsa la persona, y PowerPoint nunca inserta sin revisión.
- Con Excel cerrado, el panel de PowerPoint reintenta registrarse cada 2 a 30 s sin escribir en la bitácora.

## Revisión

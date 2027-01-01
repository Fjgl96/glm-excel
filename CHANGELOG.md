# Historial de versiones

Las versiones más nuevas van primero. Cada cambio de comportamiento del agente se mide con GLM real en el [banco de escenarios](docs/guia.md#banco-de-escenarios-con-el-modelo-real) antes de unirse a `main`.

## Próxima versión

El complemento pasa a llamarse **Yupana para Excel** (antes «Asistente GLM»).

- El panel, la cinta de Excel, la ventana del servidor y los README usan el nombre nuevo.
- No cambian el archivo `Abrir-Asistente-GLM.cmd`, el nombre del repositorio, la carpeta ni las funciones de celda `=GLM.PREGUNTAR`, `=GLM.CLASIFICAR` y `=GLM.EXTRAER`, para no romper accesos directos ni libros que ya las usan.
- El prompt del agente todavía se presenta como «Asistente GLM»: cambiarlo requiere medirlo antes y después con el banco.

Instalación en dos pasos:

- **Instalar-Yupana.cmd**: revisa Node.js (y ofrece instalarlo con winget), crea `.env`, instala el certificado de localhost, crea los accesos directos y abre Excel.
- **Conectar el modelo desde el panel**: la primera vez, o con el botón **Modelo**, eliges proveedor, URL, modelo y key, con un botón para probar la conexión. Se guarda en `.env` y el servidor la usa sin reiniciar. La key nunca vuelve al panel.
- Rutas nuevas del servidor: `POST /api/config` (guarda solo `LLM_BASE_URL`, `LLM_API_KEY` y `LLM_MODEL`, y respeta el resto del `.env`) y `POST /api/config/probar`. Las dos aceptan solo pedidos del panel, como el resto.

## v0.13.0 (12 de diciembre de 2026)

Busca puntos de quiebre sin tocar los supuestos ([propuesta y medición](docs/propuestas/2026-12-12-buscar-objetivo-y-mapa.md)).

- Nueva herramienta `buscar_objetivo`: encuentra el valor de una entrada con el que una fórmula llega a un objetivo, por ejemplo el tráfico con el que el DSCR baja a 1.20x. Prueba 9 puntos antes de afinar, avisa si no hay cruce, si hay errores o más de un cruce, y deja la entrada como estaba.
- Cada paso del plan guarda una nota con dónde quedó lo construido, para no perder el mapa en modelos grandes.
- Reglas nuevas de criterio: no mover supuestos para llegar a un ratio, no leer como mejora un DSCR que sube porque se dejó de financiar, estimar a mano antes de construir un modelo y decir al final qué no se revisó.
- Los estándares de modelado marcan cada supuesto como proporcionado, adoptado o pendiente, y suman secciones de puntos de quiebre y circularidad.
- El banco suma dos casos de criterio. Con GLM-5.4 da 211 de 213 (antes 203 de 207), con 4.8 % más tokens.

## v0.12.1 (11 de diciembre de 2026)

Avisa cuando un resultado depende casi todo de un dato ([propuesta y medición](docs/propuestas/2026-12-11-peso-de-un-componente.md)).

- `escribir_rango` avisa cuando una fórmula de solo sumas y restas tiene un sumando que pesa el 85 % o más de lo que se suma, por ejemplo un valor terminal que es el 92 % del valor de empresa.
- Con GLM-5.4, el caso del valor terminal pasa de 0 a 3 de 3 y criterio sube de 50 a 53 de 54. Perú sale 16 de 18 (antes 18): el caso de la gratificación ambigua no preguntó en 2 de 3 corridas, sin que el aviso saltara ahí.

## v0.12.0 (11 de diciembre de 2026)

Mejora el criterio ([propuesta y medición](docs/propuestas/2026-12-11-sentido-del-resultado.md)).

- `escribir_rango` lee las celdas que usa cada fórmula recién escrita y avisa de una referencia vacía, de una tasa escrita como entero dentro de `(1+x)` y de una resta con cifras de escalas muy distintas.
- El asistente lee los datos antes de escribir y rehace la cuenta antes de responder: escala, signo, tasas y si un solo componente explica casi todo el resultado.
- El banco suma ocho casos de criterio más exigentes. Con GLM-5.4, criterio sube de 48 a 50 de 54 sin bajar otras categorías.

## v0.11.1 (10 de diciembre de 2026)

Sale de un [análisis integral de los dos complementos](docs/analisis-integral-2026-12-11.md).

- Un pedido que no es JSON recibe 400 y no un error del servidor.
- El CI de GitHub corre también las pruebas de Python y la prueba del panel en el navegador.
- Con GLM para PowerPoint v0.4 basta el `.env` de esta carpeta: no hace falta una segunda key.

## v0.11.0 (10 de diciembre de 2026)

Conecta Excel con [GLM para PowerPoint](https://github.com/Fjgl96/glm-ppt).

- La tarjeta del paquete para presentaciones suma **Enviar a PowerPoint**: las cifras llegan al panel de PowerPoint abierto para que las revises allí, sin descargar ni adjuntar el archivo.
- Requiere GLM para PowerPoint v0.3 o posterior.

## v0.10.3 (7 de diciembre de 2026)

- Quita del prompt y de las guías las lecturas que copiaban casos del banco.
- Si un dato puede ser tasa o importe y ni la etiqueta, ni el formato, ni la escala lo aclaran, el asistente pregunta. Si le dices que decida, elige la lectura que mejor encaja y la declara como supuesto.

## v0.10.2 (7 de diciembre de 2026)

- Si el modelo escribe un texto fijo como fórmula (`="00123…"`), el complemento guarda el texto mismo, con formato Texto cuando Excel lo convertiría.
- En el banco, los casos que usaban 0,25 como importe pasan a importes verosímiles, y la duda entre tasa e importe se mide en dos casos gemelos que exigen preguntar.
- La revisión de números fijos acepta lo que piden las guías, como `ROUND(x,2)` y las tolerancias de los controles.

## v0.10.1 (7 de diciembre de 2026)

Sale de medir la v0.10 con GLM-5.4 real.

- Cuando el modelo necesita un dato tuyo, lo pide en la tarjeta de pregunta y no en el texto final. La tarjeta ya no exige opciones.
- El diagnóstico final del libro se activa cuando el turno escribe fórmulas, sin importar cómo redactaste el pedido. Si sale limpio y no lo pediste, no agrega texto a la respuesta.

## v0.10.0 (7 de diciembre de 2026)

- Une las dos líneas de trabajo: las fotos dentro del mensaje con la bitácora, las guías de Excel, el trabajo entre libros abiertos y el banco de escenarios.
- Quita del agente las reglas que reconocían frases exactas de los casos del banco. Así el banco mide al modelo, y `npm test` falla si el código vuelve a contener frases de sus casos.

## v0.9.0 (6 de diciembre de 2026)

- Bitácora de logs en `logs/`, prueba integral con PowerPoint y guía para agentes de código (`AGENTS.md`).

## v0.8.0 (5 de diciembre de 2026)

- Trabajo entre libros abiertos: desde un libro puedes leer y escribir en otro que tenga el panel abierto.

## v0.7.1 (5 de diciembre de 2026)

- Criterio de revisión en `diagnostico_libro` (controles tautológicos, unidades sospechosas y supuestos sin uso) y guía de modelos de Perú.

## v0.7.0 (5 de diciembre de 2026)

- Base de conocimiento de Excel en `conocimiento/`. El servidor muestra al arrancar cuántas guías y skills cargó.

## v0.6.1 (5 y 7 de diciembre de 2026)

- Las fotos van dentro de tu mensaje al modelo, como en Claude: GLM-5.4 las ve directamente.
- Verificación visual con `ver_imagen` y un verificador que exige leer celdas.

## v0.6.0 (4 de diciembre de 2026)

- Recibe archivos y fotos: adjuntas un Excel, CSV, PDF o Word, o pegas una captura, y el asistente los analiza con Python en tu PC, mira las fotos y lleva los resultados al libro.
- Cada respuesta se puede valorar con 👍/👎 y un comentario que corrige, se guarda como preferencia o reabre un ítem del backlog.

## v0.5.0 (4 de diciembre de 2026)

- Revisa modelos grandes con el estándar de un revisor senior: deja un backlog en la hoja «Backlog» (Corregir, Mejorar y Rescatar), cada ítem con la celda que lo prueba, la acción y un criterio de aceptación.
- Lo ejecuta ítem por ítem con un panel de agentes, donde un verificador independiente comprueba cada uno leyendo celdas.

## v0.3.0 (4 de diciembre de 2026)

- Primera versión pública del código: agente con herramientas de Office.js, skills y servidor local con tu propia key.

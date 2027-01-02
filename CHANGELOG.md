# Historial de versiones

Las versiones más nuevas van primero. Cada cambio de comportamiento del agente se mide con GLM real en el [banco de escenarios](docs/guia.md#banco-de-escenarios-con-el-modelo-real) antes de unirse a `main`.

## Próxima versión: Yupana

**Controles de cierre** con yupana-core 0.3.0. Se avisa si una fórmula identificada como control de cuadre se desvía de cero en más de 0,01. El [evaluador financiero](docs/propuestas/2027-01-01-criterio-office.md) permite contrastar diez casos sin abrir Excel.

**Una sola interfaz** con yupana-core 0.4.0. Excel, Word y PowerPoint comparten el diseño del panel y el formulario de proveedor; el botón de la cinta se llama **Abrir Yupana** y lleva el logo. Los accesos directos dejan el pedido escrito en la caja, para revisarlo antes de enviarlo.

- Con un gráfico seleccionado, el asistente ya no falla al leer la selección (`InvalidSelection`).
- Para usar una versión nueva del panel hay que cerrar y volver a abrir el libro: cerrar solo el panel no recarga el código.

**Menos vueltas.** El asistente manda juntas las acciones que ya puede decidir, en lugar de una por respuesta:

- Recibe la hoja activa dentro del pedido si es pequeña (hasta 400 celdas), sin gastar una respuesta en leerla. Ese contenido va al proveedor de IA con cada pedido, aunque no haga falta para responder.
- Herramientas nuevas: `presentar_tabla` (encabezado, total, formatos y anchos) y `crear_grafico` (completo y sin tapar datos; **Deshacer** lo quita).
- Si una acción falla, se rechaza o deja errores de Excel, las escrituras siguientes de esa respuesta no se hacen. El panel las marca como pendientes.
- Al cerrar, la aplicación corre el diagnóstico. Si encuentra señales en las hojas tocadas, se las devuelve una vez al modelo para que corrija lo que causó. El aviso final dice en qué hoja quedaron.
- El pie del pedido separa el tiempo de trabajo del tiempo que esperó tu respuesta o confirmación.

**Revisión visual.** Yupana mira cómo quedó la hoja y corrige el formato:

- Después de dar formato a una tabla o crear un gráfico, captura esa sección, busca defectos (`####`, textos cortados, números con formatos distintos, gráficos que tapan datos) y se los devuelve una vez al modelo. Luego mira de nuevo y, si algo sigue mal, lo dice. Lo que solo se vio en la captura de las celdas, sin medirlo, queda en el detalle del paso.
- Botón **Revisar cómo se ve**: revisa la selección o lo que tienes en pantalla, muestra los defectos y espera **Corregir**. Solo cambia formato, nunca cifras ni textos.
- **Deshacer** devuelve también el formato anterior, salvo los bordes.
- La captura va a tu proveedor de IA. Necesita un modelo que vea imágenes.

**La key, cifrada fuera del `.env`** (etapa 3 del roadmap, yupana-core 0.2.0):

- El botón **Modelo** guarda la key en `%APPDATA%\Yupana\key.json`, cifrada con la protección de datos de Windows: solo tu usuario, en esa PC, la puede descifrar. El `.env` queda con la URL y el modelo. Word y PowerPoint la usan igual que antes.
- Al arrancar, si el `.env` todavía trae la key, la pasa a ese archivo y la borra del `.env` solo después de leerla de vuelta. Si no puede, la deja y lo dice en la ventana.
- Si el cifrado falla al guardar, no se guarda nada (tampoco en el `.env`) y el panel lo dice: la key nunca cae al texto plano sin que la persona lo pida. El llavero y el `.env` se guardan juntos: si uno falla, o una variable de entorno no deja usar la key, los dos vuelven a como estaban y la configuración activa no cambia. Una key puesta a mano en `.env` o en el entorno sigue valiendo y manda.
- El panel dice cómo se guarda la key en esa PC: cifrada para el usuario de Windows, en un archivo que solo el usuario lee, o en el `.env`.
- Si la migración automática no puede quitar la key del `.env` (un `.env` de solo lectura), el llavero anterior queda como estaba, no queda ningún temporal y Excel arranca con la key del `.env`, con un aviso que no la muestra. Un error al leer la configuración ya no se informa como un certificado dañado. El panel distingue la protección que hay en la PC de dónde está la key de ahora: si sigue sin cifrar, lo dice.

**Un solo proceso y una sola ventana para Excel, Word y PowerPoint** (etapa 3 del roadmap):

- `npm start` y el acceso directo de Excel abren `yupana.mjs`, que arranca Excel y, si están en carpetas hermanas (como en `Yupana-Windows.zip`), Word y PowerPoint en el mismo proceso. La ventana dice cuáles quedaron abiertas.
- Cada app sigue en su puerto (3000, 3012 y 3011) para que cada panel conserve su propio origen: el panel de Word o de PowerPoint no puede usar Python, los archivos ni la memoria de Excel.
- Al final, la ventana muestra una línea por app: abierta, no instalada, de una versión anterior, Node.js anterior a 20.6, no arrancó (con el motivo) o tardó demasiado. `npm run solo-excel` abre solo Excel.
- Word y PowerPoint arrancan a la vez, con 20 segundos como máximo cada uno: si una se cuelga, la otra no la espera. Antes de importar una app, el lanzador lee su `package.json` y exige el nombre y el contrato de arranque (`yupana.arranque: 1`).
- Si Excel no arranca (puerto ocupado o inválido, certificado dañado), la ventana lo dice y el proceso termina con código 1. Una excepción que nadie atrapó también cierra el proceso con código 1, con una línea de diagnóstico sin la pila.

El complemento pasa a llamarse **Yupana para Excel** (antes «Asistente GLM»).

- El panel, la cinta de Excel, la ventana del servidor y los README usan el nombre nuevo.
- No cambian el archivo `Abrir-Asistente-GLM.cmd`, el nombre del repositorio, la carpeta ni las funciones de celda `=GLM.PREGUNTAR`, `=GLM.CLASIFICAR` y `=GLM.EXTRAER`, para no romper accesos directos ni libros que ya las usan.
- El prompt del agente todavía se presenta como «Asistente GLM»: cambiarlo requiere medirlo antes y después con el banco.

Instalación en dos pasos:

- **Instalar-Yupana.cmd**: revisa Node.js (y ofrece instalarlo con winget), crea `.env`, instala el certificado de localhost, crea los accesos directos y abre Excel.
- **Conectar el modelo desde el panel**: la primera vez, o con el botón **Modelo**, eliges proveedor, URL, modelo y key, con un botón para probar la conexión. Se guarda en `.env` y el servidor la usa sin reiniciar. La key nunca vuelve al panel.
- **Descarga única**: `Yupana-Windows.zip` trae Excel, Word y PowerPoint en carpetas hermanas, con un `Instalar-Yupana.cmd` arriba. Lo arma `scripts/armar-paquete.sh` y el flujo «Paquete de Windows» lo publica en la versión «descarga» con cada cambio en `main` y cada lunes. El instalador crea también el acceso directo de Word.
- **Sin modelo conectado, el panel avisa antes de empezar**: un pedido, «Revisar modelo» o «Implementar» no leen el libro ni llaman al modelo; muestran un aviso con el botón **Conectar modelo** y abren la configuración. El pedido se queda en la caja.
- **Sección «Avanzado» en «Modelo»** (plegada): temperatura, máximo de tokens y esfuerzo de razonamiento, con un botón para volver a los valores por defecto. Se guardan en el mismo `.env` (`LLM_TEMPERATURE`, `LLM_MAX_TOKENS`, `LLM_REASONING_EFFORT` y `LLM_SEND_EFFORT`) y se aplican sin reiniciar.
  - El esfuerzo tiene seis opciones: por defecto del proveedor, según «Velocidad», bajo, medio o alto siempre, y no enviar. **Cambio de comportamiento:** un nivel fijo en `LLM_REASONING_EFFORT` ahora manda sobre «Velocidad»; antes solo aplicaba a llamadas que no traían esfuerzo.
  - Con OpenRouter el esfuerzo va como `reasoning: { effort }`, que es el campo que OpenRouter lee; antes se mandaba `reasoning_effort` y se perdía.
  - El panel avisa cuando el modelo ignora el esfuerzo: en OpenRouter lo consulta en la lista de modelos (no razona, o no acepta ese nivel), y con cualquier proveedor cuando rechaza el parámetro con un error 400.
  - El máximo de tokens elegido es la base de cada paso del agente; si el modelo se corta dos veces, sube al doble (hasta 65536, o se queda en tu valor si ya es mayor).
- Las ayudas de error sobre la key, el proveedor o el nombre del modelo mandan al botón **Modelo** y ya no a editar el `.env` y reiniciar el servidor.
- Rutas nuevas del servidor: `POST /api/config` (guarda solo `LLM_BASE_URL`, `LLM_API_KEY` y `LLM_MODEL`, y respeta el resto del `.env`) y `POST /api/config/probar`. Las dos aceptan solo pedidos del panel, como el resto.
- **Base común yupana-core** (carpeta `core/`): la lectura y escritura del `.env`, la validación de «Modelo» y el reintento ante 429 y 5xx ahora vienen de [yupana-core](https://github.com/Fjgl96/yupana-core), la misma copia que usan Word, PowerPoint y el navegador. Cambios que trae:
  - El `.env` reconoce `export CLAVE=valor`, ignora nombres que no son claves válidas y quita la marca BOM de forma explícita. Si el archivo existe pero no se puede leer, el servidor avisa con un error en lugar de arrancar como si estuviera vacío.
  - Al guardar desde «Modelo», una clave repetida en el `.env` queda en una sola línea, así lo que se lee después es lo que se guardó. La escritura es atómica.
  - Los errores del proveedor se limpian de la key en cuanto se leen, antes de llegar al panel, la consola o la bitácora. Lo mismo el error general del servidor.
  - Detener corta en el acto la espera de un reintento.
  - Cada pedido al modelo se queda con el proveedor y la key que había al empezar, también en sus reintentos: si se guarda otro en «Modelo» mientras tanto, solo lo usan los pedidos nuevos.
  - Si el proveedor corta la respuesta ya empezada, el panel recibe un motivo fijo («se cortó la conexión», «dejó de enviar datos») y nunca el texto del error; la bitácora guarda el diagnóstico sin la key. Un error inesperado del servidor tampoco devuelve la key.
  - La configuración al arrancar y al guardar en «Modelo» sale de `cargarEntorno` del core: una `LLM_BASE_URL` del entorno que apunta a otro proveedor no se lleva la key del `.env`, y una URL http fuera de la PC no recibe key. Si al guardar una variable de entorno lo impide, «Modelo» lo avisa y sigue la configuración anterior.
  - La configuración del pedido se toma al entrar, antes de leer su cuerpo. Lo que se recuerda de cada modelo (que no acepta fotos o esfuerzo) se guarda por proveedor y modelo.
  - Un streaming que termina sin `finish_reason` ni `[DONE]` se avisa al panel como respuesta incompleta, y el agente no ejecuta herramientas a medio escribir. El aviso empieza con dos saltos de línea, así queda en su propio evento aunque el proveedor haya cortado a mitad de una línea.
  - Una `LLM_BASE_URL` mal formada ya no tumba el servidor: queda marcada, la ventana lo avisa y el panel pide corregirla desde «Modelo».
  - Solo los motivos de fin conocidos (`stop`, `length`, `tool_calls`…) llegan a la bitácora y la consola; cualquier otro queda como «otro».
  - El rechazo de un parámetro opcional se reconoce en el cuerpo completo del error, aunque el proveedor lo nombre después de los primeros 2000 caracteres.
- Python: al Detener o al agotarse el tiempo, si Windows no confirma que el proceso terminó, a los 3 s se cierran sus tubos y el servidor queda libre. Un taskkill que no está o falla ya no tumba el servidor, y corre sin tubos, con 5 s de plazo y sin retener el proceso de Node.
- Pruebas: las de instalación arman las rutas con `fileURLToPath` (en Windows duplicaban la unidad) y la suite corre también en Node 18 y en Windows.

## Próxima versión: panel más claro y accesible (24 de diciembre de 2026)

Sale del panel de revisión de interfaz del 24-dic (hallazgos 7, 8, 11 a 14).

- Colores de estado saturados: las etiquetas de severidad y estado van con relleno y texto blanco (5.3:1 o más), y avisos, errores y tarjetas llevan un borde izquierdo fuerte. Los botones deshabilitados son gris sólido y no transparentes.
- Bordes de campos y botones visibles (3.4:1) y controles de al menos 28 px de alto.
- Lector de pantalla: el chat ya no se lee entero mientras llega el texto; se anuncian el inicio, la respuesta final, las confirmaciones, las preguntas y los errores. Las tarjetas tienen nombre, reciben el foco y lo devuelven al cuadro de texto al cerrarse.
- Botones de solo ícono con nombre (📎, ↻, ×, 👍/👎, quitar adjunto) y campos con etiqueta.
- Bienvenida más corta, con cuatro sugerencias. Velocidad y Confirmar pasan a «Opciones», con el valor actual a la vista. El botón «PPT» se llama «Cifras a PPT».
- Respeta «reducir movimiento» y el alto contraste de Windows.
- Ayudas de error más precisas: Ollama apagado, modelo sin herramientas, sin conexión al proveedor y límites de los modelos gratis.

## v0.13.2 (1 de enero de 2027)

Confirmaciones por lista blanca y reintento ante límites del proveedor (etapa 1 del análisis de la lógica de decisión).

- `ejecutar_officejs` se confirma si usa cualquier método que no sea de lectura o formato. Antes `copyFrom`, `sort.apply`, `replaceAll`, `autoFill`, `moveTo`, `merge` o `rows.add` cambiaban datos sin tarjeta.
- Deshacer también revierte lo que escribe `ejecutar_officejs`: guarda una instantánea de las hojas que nombra el código. Si no puede cubrirlo todo, el resultado lo avisa.
- La tarjeta dice qué operaciones del código pueden cambiar datos.
- Un 429 o un 5xx del proveedor se reintenta hasta dos veces con espera, en lugar de terminar el pedido. Queda en la bitácora como `reintento_proveedor`.

## v0.13.1 (24 de diciembre de 2026)

Cierra dos caminos para que un texto inyectado en una celda o un adjunto corra código sin que lo veas (revisión de seguridad del 24-dic).

- Office.js que se conecta fuera del libro (`fetch`, `XMLHttpRequest`, `localStorage`, `eval`, `import()`…) pide confirmación siempre, también en el modo «Nunca». También se confirman las escrituras escritas como `r["values"] =` o `r.set({ values })`.
- Python riesgoso se confirma también en «Nunca», y el filtro detecta `".."` suelto y el `.env`.
- El código Python del modelo ya no tiene red ni puede abrir archivos del complemento fuera de la carpeta de trabajo (donde está el `.env`). No es un sandbox: es una segunda capa.
- Guardar una preferencia para siempre pide confirmación (salvo en «Nunca»), porque entra al prompt de todas las sesiones.
- Al elegir «Nunca» el panel avisa qué se sigue preguntando.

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

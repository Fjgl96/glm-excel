# AGENTS.md: guía para agentes de código (Zcode, OpenCode, Claude Code…)

Este repositorio es **Yupana para Excel** (glm-excel, antes «Asistente GLM»): un complemento de Office, de código abierto, equivalente a «Claude para Excel» pero con modelos GLM u otros compatibles con la API de OpenAI. Su repositorio hermano es **glm-ppt** (Yupana para PowerPoint), que se clona en la carpeta de al lado (`../glm-ppt`). Los dos comparten el formato de logs y los scripts de prueba. **glm-word** (Yupana para Word, `../glm-word`) comparte `bitacora.mjs`.

Todo se escribe en español: la interfaz, los mensajes, los prompts, los comentarios y los commits. La persona que usa esto trabaja en Windows con PowerShell.

## Arquitectura (lo mínimo para orientarte)
| Archivo | Qué hace |
|---|---|
| `yupana.mjs` | Lanzador único: arranca Excel y luego, a la vez y con tiempo máximo, Word y PowerPoint (carpetas hermanas o dentro de esta) con su `arrancar()`, en el mismo proceso y cada uno en su puerto (3000, 3012, 3011), para que cada panel conserve su origen y no pueda usar la API de otra app. Antes de importar una app lee su `package.json` (nombre y `yupana.arranque: 1`). Si una app falta, es vieja o no arranca, lo dice y sigue; si Excel no arranca, o hay una excepción sin atrapar, termina con código 1. |
| `server.mjs` | Servidor local HTTPS (puerto 3000). Guarda la key en el llavero (`core/llavero-node.mjs`: cifrada con DPAPI en `%APPDATA%\Yupana`; el `.env` queda con URL y modelo) y al arrancar mueve al llavero la que quede en `.env` (`prepararConfig`), reenvía al proveedor (`/api/chat`, streaming), corre Python, hace visión, guarda feedback, guías y skills, el relevo entre libros (`/api/paneles`) y la bitácora (`/api/log`, `/api/logs`). |
| `src/agent.js` | Núcleo del agente: prompt (SECCIONES), herramientas (HERRAMIENTAS), ejecutor Office.js (`crearEjecutor`), bucle (`ejecutarAgente`), roles revisor, ejecutor y verificador, confirmaciones (`requiereConfirmacion`) y límites (`validarLimites`), y el puente entre libros (`crearPuente`). Corre en el navegador de Office y en Node, para las pruebas. |
| `src/analisis.js` | Análisis estructural puro: patrones R1C1 y señales de `diagnostico_libro`, como controles tautológicos, unidades sospechosas y supuestos sin uso. |
| `src/taskpane.js` / `.html` / `.css` | Panel de chat: interfaz, tarjetas de confirmación, backlog y bitácora del panel. |
| `src/configuracion.js` | Pantalla «Conecta tu modelo» (botón **Modelo**): proveedor, URL, modelo y key. Usa `POST /api/config` (URL y modelo en `.env`, key en el llavero, y recarga el proveedor sin reiniciar) y `POST /api/config/probar`. La key nunca vuelve al panel. |
| `Instalar-Yupana.cmd`, `scripts/instalar.ps1`, `scripts/desinstalar.ps1`, `scripts/instalador/` | Instalador de Windows sin pasos de desarrollador: copia a `%LOCALAPPDATA%\Programs\Yupana` conservando los datos de la persona (`instalar.mjs`), certificado propio de localhost (`certificado.mjs`), registro en Office, accesos directos que arrancan Yupana sin ventana (`abrir.mjs`) y desinstalador. No pide la key. La prueba completa en Windows es `tests/instalador-windows.ps1` (CI). |
| `src/functions.js` | Funciones de celda `=GLM.PREGUNTAR`, `=GLM.CLASIFICAR` y `=GLM.EXTRAER`. |
| `skills/*/SKILL.md` | Procedimientos por tarea (DCF, tres estados, revisión, estándares…). Se cargan bajo demanda. |
| `conocimiento/*.md` | Guías de Excel como plataforma: unidades, fórmulas en inglés, Office.js, Perú… |
| `core/` | **Copia de [yupana-core](https://github.com/Fjgl96/yupana-core)**: `.env`, validación de «Modelo», reintentos, cifras y la política de confirmación común de las cuatro apps. No se edita aquí: se cambia en yupana-core y se copia con `node scripts/sincronizar.mjs ../glm-excel`. `tests/test-core.mjs` falla si alguien la edita a mano. Para comprobar además que es la del commit que declara: `node ../yupana-core/scripts/verificar.mjs core --contra ../yupana-core --procedencia`. |
| `bitacora.mjs` | Logs estructurados. **Es el mismo archivo en glm-ppt.** |
| `scripts/prueba-integral.mjs`, `scripts/ver-logs.mjs` | **Son los mismos archivos en glm-ppt.** |
| `tests/` | Pruebas de Node con un Excel simulado (`excel-falso.js`) y la prueba del panel en un navegador real (`e2e-panel.mjs`). |
| `docs/arquitectura.md` | Arquitectura detallada. `npm run arquitectura` genera `docs/arquitectura-modulos.csv` con todos los prompts y herramientas. |

## Comandos
| Comando | Necesita | Para qué |
|---|---|---|
| `npm test` | nada | Pruebas unitarias y de integración con Excel y proveedor simulados. **Deben pasar siempre.** |
| `npm run e2e` | Chromium y Playwright | Abre el panel real en un navegador con Excel y modelo simulados. Además comprueba que la bitácora registra eventos. |
| `npm start` | `.env` con `LLM_API_KEY` y certificados (`npm run certs`) | Arranca Yupana completo (`yupana.mjs`): Excel y, si están en carpetas hermanas, Word y PowerPoint, en un solo proceso, cada uno en su puerto. |
| `npm run solo-excel` | lo mismo | Arranca solo el servidor de Excel (`server.mjs`). |
| `npm run prueba-integral` | servidores reales corriendo (Excel en 3000 y PowerPoint en 3011) | Revisa el entorno, los dos servidores, la seguridad y una llamada real al modelo. `-- --sin-modelo` no gasta tokens, `-- --solo excel` o `-- --solo ppt` prueba uno solo, y `-- --guardar` escribe el informe en `docs/pruebas/`. |
| `npm run logs` | logs en `logs/` | Resumen de los logs de **los dos** complementos: llamadas al modelo, turnos, herramientas con más fallas, errores y señales para mejorar. Acepta `-- --dias 7`, `-- --sesion`, `-- --json` (para agentes) y `-- --guardar`. |
| `npm run arquitectura` | nada | Regenera `docs/arquitectura-modulos.csv`. |

## Logs (bitácora)
Los logs se guardan en `logs/glm-excel-AAAA-MM-DD.jsonl`, una línea JSON por evento. Esa carpeta no se sube a git porque trae nombres de libros y hojas. El nivel se fija con `LOG_NIVEL` en `.env`:
- `info` (por defecto);
- `debug` agrega el texto de los pedidos, recortado. Úsalo solo en pruebas;
- `off` no registra nada.

Campos comunes: `ts`, `app`, `version`, `sesion` (un arranque del servidor), `origen` (`servidor`, `panel` o `prueba`), `tipo`, `nivel` (`error`, `aviso`, `info` o `debug`).

| tipo | origen | Campos |
|---|---|---|
| `inicio` | servidor | puerto, https, proveedor, modelo, key (sí/no), python, guias, skills, node |
| `llamada_modelo` | servidor | modelo, esfuerzo, stream, ms, mensajes, herramientas, tokens_entrada, tokens_salida, tokens_razonamiento, fin, cortado, status y error si falló |
| `reintento_proveedor` | servidor | modelo, intento, motivo (`http 429`, `http 503`, `red`…): el proveedor limitó o falló y se reintentó con espera |
| `vision`, `python` | servidor | ms o segundos, ok, error |
| `entre_libros` | servidor | libro_origen, destino, herramienta, ms, ok, error |
| `bloqueado` | servidor | ruta y origen del pedido rechazado por la regla de origen. `de_prueba` si lo provocó la prueba integral |
| `error_servidor` | servidor | ruta y error con su stack |
| `feedback` | servidor | valor (1 o −1), item, comentario |
| `panel_abierto` | panel | libro, plataforma, version_office, excel_api_1_13 |
| `turno` | panel | modo (`chat`, `revision`), ok, detenido, segundos, pasos, tokens, herramientas, fallidas, limite, error |
| `herramienta` | panel | nombre, ok, ms, error, rango; `sub` y `destino` en `en_otro_libro` |
| `item_backlog` | panel | id, estado, cumple, intentos |
| `paquete_powerpoint` | panel | ok, metricas, error; lo registra el libro que envió el paquete a GLM para PowerPoint |
| `pedido_remoto` | panel | desde, herramienta y ok; lo registra el libro que recibió un pedido de otro |
| `error_panel` | panel | error de JavaScript y dónde ocurrió |
| `prueba_integral` | prueba | grupo, nombre, estado (`ok`, `falla`, `aviso` u `omitida`), detalle |

## Reglas que no se rompen
1. **`npm test` pasa antes de cada commit.** Si cambias un comportamiento, cambia o agrega su prueba. Nunca borres ni saltes una prueba para que pase.
2. **Seguridad** (cada punto tiene pruebas):
   - la key solo vive en el llavero (o en `.env`/entorno si la persona la pone a mano) y en el servidor, nunca en el panel, en los logs ni en git;
   - la regla de origen (`origenPermitido`) no se relaja;
   - las escrituras riesgosas y en otro libro piden confirmación;
   - Office.js que sale del libro (red, almacenamiento, `eval`) y Python riesgoso se confirman también en el modo «nunca» (`siempreSeConfirma`); `runner.py` corta la red y los archivos del complemento fuera de la carpeta de trabajo;
   - `en_otro_libro` solo acepta las herramientas de `REMOTAS`: sin código ni Python;
   - el panel receptor vuelve a validar cada pedido.
3. **No subas a git** `.env`, `logs/`, `trabajo/`, `memoria.md` ni `feedback.jsonl`, ni datos de libros del usuario.
4. **`bitacora.mjs`, `scripts/prueba-integral.mjs` y `scripts/ver-logs.mjs` son iguales en los dos repositorios.** Si cambias uno, copia el cambio al otro en el mismo ciclo. `tests/test-compartidos.mjs` lo comprueba cuando glm-ppt está en la carpeta de al lado: si falla, copia el archivo, no lo marques como hecho. Los campos del log solo se agregan: nunca se renombran ni se quitan, porque los resúmenes y el análisis dependen de ellos.
5. **Estilo de `src/agent.js` y `src/analisis.js`**: corren en el navegador de Office. Usa `var` y `function`, permite `async/await`, pero no `?.` ni `??` en esos dos archivos.
6. **Fórmulas en `range.formulas`**: en inglés, con coma como separador. `columnWidth` está en puntos, no en caracteres (ver `conocimiento/unidades-y-dimensiones.md`).
7. **Nada en `src/` reconoce frases de los casos del banco.** Una regla que se activa con la redacción de un caso mide la regla y no al modelo, y falla con el mismo pedido dicho de otra forma. `tests/test-banco-limpio.mjs` lo vigila, y también que la respuesta por defecto del banco («Decide según el pedido.») no aparezca en `src/`, `conocimiento/` ni las skills; los casos `*-variante` piden lo mismo con otras palabras. Si una mejora solo funciona con la frase exacta de un caso, no es una mejora.
8. **Trabaja en una rama** `agente/<tema>`, con commits pequeños en español que digan qué cambió y por qué. No hagas push a `main` sin que la persona lo apruebe.

## Ciclo de mejora (cómo proponer cambios)
1. **Mide.** Corre `npm test`. Con los servidores arriba, corre `npm run prueba-integral -- --guardar`. Usa los complementos, o pide a la persona que los use, y corre `npm run logs -- --guardar`.
2. **Encuentra un problema con evidencia.** Usa una señal del resumen de logs, una prueba que falla, un error repetido o una herramienta con muchas fallas. Sin evidencia no hay propuesta.
3. **Escribe la propuesta** en `docs/propuestas/AAAA-MM-DD-<tema>.md` con la plantilla de `docs/propuestas/README.md`, y agrega una línea en `docs/propuestas/INDICE.md`. Si afecta a los dos complementos, va en glm-excel y se indica «Repos: ambos».
4. **Implementa solo si la propuesta es pequeña y segura** (impacto ≥ esfuerzo, sin tocar las reglas de seguridad): en una rama, con su prueba. Si no, déjala en estado «propuesta» para la revisión integral.
5. **Revisa las propuestas del otro agente** antes de crear una nueva: comenta en la misma propuesta (sección «Revisión») si estás de acuerdo, si hay riesgos o si hay una alternativa mejor. No dupliques propuestas.

## Pendientes conocidos (por orden)
1. ~~Conectar GLM-ppt al relevo de Excel (`app: "powerpoint"`)~~: hecho en v0.11 (glm-ppt v0.3) con «Enviar a PowerPoint» en la tarjeta del paquete. Falta pedir «arma una diapositiva con este modelo» desde el chat de Excel sin pasar por la tarjeta.
2. Banco de pruebas de criterio: casos de libros con fallas conocidas y la respuesta esperada del agente.
3. Herramienta de precedentes y dependientes.
4. Deshacer para formatos. Detectar la configuración regional y el modo de cálculo. Citas a celdas en las que se pueda hacer clic.

# Asistente GLM para Excel (v0.4)

Complemento de Excel open source al estilo de Claude para Excel, con tu propia API key. Funciona con GLM (Z.ai) o con cualquier proveedor compatible con OpenAI: OpenRouter, DeepSeek, Ollama local y otros.

El asistente trabaja **por partes y en vivo**:

1. Piensa el siguiente paso.
2. Ejecuta una acción pequeña sobre el libro.
3. Revisa el resultado.
4. Sigue con el siguiente paso.

Ves todo mientras ocurre, puedes detenerlo en cualquier momento y deshacer lo que hizo. El análisis completo del diseño está en [docs/arquitectura.md](docs/arquitectura.md).

## Qué trae

**Panel de chat**

- **En vivo.**
  - Mientras piensa ves «Pensando… N s» con una vista previa de lo que razona; el razonamiento completo se despliega con un clic.
  - El texto aparece a medida que se escribe.
  - Mientras arma una acción ves «Preparando la escritura · 1.234 caracteres», y al terminarla un ✓ o un ✗ con el detalle.
- **Plan visible** arriba del chat, que se va marcando (`plan_pasos`).
- **Detener**, para cortarlo en cualquier momento. **Deshacer**, que revierte las celdas y hojas que cambió el último pedido. **Continuar**, si se pausó.
- **Preguntas con botones** cuando falta un dato crítico (`preguntar_usuario`). También puedes responder escribiendo en la caja.
- **Velocidad**:
  - Rápido: piensa poco en cada paso.
  - Equilibrado (por defecto): rápido, y piensa más si algo falla.
  - Profundo: piensa más en cada paso.
- **Confirmar**:
  - Solo riesgosos (por defecto): sobrescribir celdas o código que borra.
  - Todos los cambios.
  - Nunca.
- Al pie de cada pedido ves los pasos, el tiempo y los tokens de entrada y salida.

**Herramientas sobre el libro**

- **Lectura**:
  - `resumen_libro`: mapa del libro que se envía automáticamente al empezar.
  - `leer_rango`: valores, fórmulas y formatos.
  - `leer_csv`, `leer_tabla`, `buscar` y `seleccion_actual`.
- **Escritura**:
  - `escribir_rango`: crea la hoja si no existe, no sobrescribe sin permiso y devuelve los errores de Excel que aparecieron.
  - `copiar_rango`: extiende fórmulas.
  - `crear_hoja`, `dar_formato` y `crear_tabla`.
- `ejecutar_officejs` para todo lo demás: gráficos, tablas dinámicas, validación, formato condicional y formato en lote.

**Skills con receta exacta** (carpeta `skills/`). El modelo ve solo el catálogo y carga la skill que necesita. Las incluidas traen el mapa de celdas, las fórmulas y el orden de pasos, así el modelo no tiene que diseñar el modelo financiero desde cero:

| Skill | Qué construye |
|---|---|
| `proyecto-inmobiliario` | Supuestos, flujo trimestral, VAN, TIR, margen y exposición de caja |
| `modelo-dcf` | Valoración por FCFF, valor terminal y tabla de sensibilidad WACC vs g |
| `tres-estados` | Resultados, balance y flujo de efectivo a 5 años que cuadran |
| `auditoria-libro` | Revisión sin modificar: errores, números fijos en fórmulas e inconsistencias |

**Más funciones**

- **Memoria de preferencias.** Si le pides «recuerda que trabajo en soles», lo guarda en `memoria.md` y lo aplica en futuras sesiones.
- **Funciones de celda**: `=GLM.PREGUNTAR("pregunta"; [rango])`, `=GLM.CLASIFICAR(texto; categorías)` y `=GLM.EXTRAER(texto; "qué dato")`. Las respuestas se guardan en caché.
- **Tu key no sale de tu PC.** El servidor local (`server.mjs`) la lee de `.env` y reenvía las llamadas al proveedor.

## Importante sobre el GLM Coding Plan

La [política de uso de Z.ai](https://docs.z.ai/devpack/usage-policy) limita el Coding Plan a las herramientas de programación que ellos listan. Usarlo aquí puede llevar a limitación, congelamiento o ban de la cuenta. Usa la **API general de pago por uso** (`https://api.z.ai/api/paas/v4`), que es la configuración por defecto.

## Instalación (Windows con Excel de Microsoft 365)

Requisitos: Node.js 18 o superior.

```bash
cd glm-excel
copy .env.example .env      # luego edita .env y pon LLM_API_KEY
npm run certs               # certificado HTTPS local de confianza (una sola vez)
```

Para usarlo, abre **Abrir-Asistente-GLM.cmd** o el acceso directo **«Excel con Asistente GLM»** del escritorio:

1. Arranca el servidor en una ventana negra llamada «Asistente GLM». Déjala abierta: ahí ves el tiempo y los tokens de cada llamada.
2. Abre Excel con el complemento cargado. En Excel ve a **Inicio > Asistente GLM > Abrir chat**.

Si prefieres hacerlo a mano: `npm start` en una terminal y `npm run sideload` en otra. Si el sideload falla, en Excel ve a **Inicio > Complementos > Más complementos > Mis complementos > Cargar mi complemento** y elige `manifest.xml`.

## Actualizar

```bash
git pull
```

Después cierra la ventana negra «Asistente GLM» y vuelve a abrir el acceso directo. Los cambios del panel se cargan solos al reabrirlo; los del servidor necesitan este reinicio.

## Solución de problemas

| Ves | Qué hacer |
|---|---|
| «servidor local apagado» | Abre el acceso directo «Excel con Asistente GLM» (o `npm start`). |
| «falta la API key en .env» | Pon `LLM_API_KEY` en `.env` y reinicia la ventana del servidor. |
| Error 401 o 403 | La key es incorrecta o no tiene acceso al modelo. |
| Error 429 o de saldo | El proveedor limitó las llamadas o no hay saldo. |
| «Pausé aquí…» con botón Continuar | El modelo intentó hacer demasiado de una vez varias veces. Pulsa Continuar o divide el pedido. |
| Muy lento | Usa la velocidad «Rápido» y mira en la ventana del servidor cuánto tarda cada llamada y cuántos tokens usa. |
| El complemento no aparece en Excel | Ábrelo con el acceso directo: el sideload carga el complemento solo en el libro que abre. |

## Pruebas

```bash
npm test         # 43 pruebas: servidor, agente, herramientas y las tres recetas completas
npm run e2e      # el panel real en Chromium con un proveedor y un Excel simulados (requiere playwright)
```

Las recetas de las skills también se recalcularon en una hoja de cálculo real (LibreOffice) y dan exactamente los valores de control que cada skill indica.

## Supuestos y límites

- **Modelo**: se elige en `.env` con `LLM_MODEL` (p. ej. `glm-5.4` o `glm-5.3`). Tras cambiarlo, reinicia la ventana del servidor.
- **Tool calling**: el proveedor debe soportar `tools` en `/chat/completions` con streaming. GLM lo soporta. Con modelos locales pequeños puede fallar.
- **Funciones de celda**: requieren Excel 365 con runtime compartido (SharedRuntime 1.1). No funcionan en Excel 2016 ni 2019 perpetuo.
- **Por llamada**:
  - escritura de hasta 40 filas y 1.200 celdas;
  - código de hasta 8.000 caracteres;
  - lectura de hasta 5.000 celdas.
  Son límites a propósito, para que el modelo trabaje por partes.
- **Deshacer** revierte valores, fórmulas y hojas creadas. No revierte el formato.
- **Uso local**: el servidor escucha solo en `localhost:3000`.

## Comparación con la arquitectura observable de Claude para Excel

| Capacidad | Estado aquí |
|---|---|
| Bucle de agente con herramientas (Office.js) | Hecho |
| Respuesta en vivo (razonamiento, texto y acciones) | Hecho |
| Contexto automático (mapa del libro, hoja activa y selección) | Hecho |
| Lectura de valores, fórmulas y formatos, CSV y búsqueda | Hecho |
| Escritura con protección contra sobrescritura, copiar y rellenar | Hecho |
| Verificación automática tras escribir (errores de Excel) | Hecho |
| Comodín `execute_office_js` con aprobación de lo riesgoso | Hecho (`ejecutar_officejs`) |
| Plan de pasos visible | Hecho (`plan_pasos`) |
| Preguntas con opciones | Hecho (`preguntar_usuario`) |
| Skills con carga progresiva | Hecho (4, con receta exacta) |
| Detener, Deshacer y Continuar | Hecho |
| Memoria de preferencias entre sesiones | Hecho (`guardar_preferencia`) |
| Compresión de contexto en conversaciones largas | Hecho (recorte de resultados y razonamientos antiguos) |
| Python en sandbox para archivos subidos | Pendiente |
| Búsqueda web | Pendiente |
| Conectores MCP | Pendiente: el servidor local actuaría como cliente MCP |
| Multiagente con PowerPoint o Word | Pendiente: complemento hermano con el servidor como puente |

## Hoja de ruta

1. **Complemento hermano para PowerPoint y Word.** Mismo servidor y misma key. El servidor hace de puente entre complementos, porque Office no deja que se hablen directamente.
2. **Puente MCP.** El servidor expondría las herramientas del libro para que Claude Desktop u otros clientes trabajen sobre el Excel abierto.
3. **Modo colaborativo.** Un backend opcional y autoalojado con sesiones compartidas, cola de tareas e historial de cambios hechos por la IA.
4. **Más skills con receta**: flujo de caja mensual, conciliación y presupuesto vs. real.

## Estructura

```
manifest.xml           Manifiesto del complemento (panel + funciones, runtime compartido)
server.mjs             Servidor HTTPS local: archivos del panel, proxy con streaming, skills y memoria
src/agent.js           Protocolo de operación, herramientas, bucle del agente y recuperación
src/taskpane.*         Interfaz del chat en vivo
src/functions.js       =GLM.PREGUNTAR / CLASIFICAR / EXTRAER
skills/                Skills (SKILL.md) con receta paso a paso
docs/arquitectura.md   Análisis integral y diseño
tests/                 Pruebas (node --test), Excel simulado y prueba del panel en navegador
Abrir-Asistente-GLM.cmd  Arranca el servidor y abre Excel con el complemento
```

Licencia MIT.

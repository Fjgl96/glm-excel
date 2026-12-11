# Lanzamiento público

Lo que falta para abrir el repositorio, en orden. Lo que dice «a mano» se hace en GitHub o en Excel y no está en el código.

## 1. GIF de demostración (a mano)

Graba la pantalla de Excel con el panel abierto. Unos 30 a 45 segundos, sin audio, a 1280 × 720. Herramientas gratis para Windows: ScreenToGif o ShareX.

Guion:

1. **(0 a 3 s)** Libro vacío con el panel abierto. Se ve la cabecera con el modelo conectado.
2. **(3 a 8 s)** Escribe: «Arma un flujo de caja de 12 meses para una cafetería: ventas de S/ 40,000 al mes que crecen 2 %, costo de ventas 35 %, alquiler S/ 6,000 y planilla S/ 12,000».
3. **(8 a 25 s)** Deja correr: se ve el plan arriba, «Pensando…», las escrituras con su ✓ y la hoja llenándose. Acelera esta parte al doble si pasa de 15 segundos.
4. **(25 a 35 s)** Haz clic en una celda del total para que se vea que es una fórmula y no un número fijo.
5. **(35 a 45 s)** Termina en la respuesta del asistente, con el resumen y los tokens al pie.

Guárdalo como `docs/img/demo.gif`, de menos de 10 MB (GitHub no muestra GIF más grandes en el README). Luego, en `README.md` y `README.en.md`, quita el comentario que rodea la línea de la imagen.

Antes de grabar, revisa que no se vea tu key, la ruta de tu usuario ni datos de clientes.

## 2. Datos del repositorio en GitHub (a mano)

En la página del repositorio, el engranaje junto a **About**:

- **Descripción**: «Asistente de IA open source para Excel que trabaja con tu propio modelo: GLM, DeepSeek, OpenRouter u Ollama. Tu key se queda en tu PC.»
- **Topics**: `excel`, `excel-addin`, `office-addin`, `ai-assistant`, `llm`, `openai-compatible`, `glm`, `ollama`, `financial-modeling`, `peru`, `spanish`.
- **Imagen para redes** (Settings > General > Social preview): 1280 × 640 px con el nombre y una captura del panel. Es lo que se ve cuando compartes el enlace en LinkedIn.

## 3. Ramas antiguas (decisión tuya)

Hay 17 ramas viejas (`claude/*` y `agente/*`) de trabajos ya unidos o descartados, sin contar las de los PR abiertos. Borrarlas no se puede deshacer fácilmente, así que se borran solo cuando lo decidas.

## 4. Hacer público el repositorio (a mano)

Settings > General > Danger Zone > Change visibility. Antes, una última revisión: en los 70 commits no hay `.env`, logs, `trabajo/`, `memoria.md`, `feedback.jsonl` ni archivos de Excel; la búsqueda fue por nombres de archivo y patrones de keys, no una auditoría completa.

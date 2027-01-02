# Yupana para Excel

*Antes «Asistente GLM».*

**Un asistente de IA dentro de Excel, gratis y open source, que trabaja con el modelo que tú elijas.** Lee tu libro, escribe fórmulas, revisa modelos financieros y analiza archivos, paso a paso y a la vista. Tu API key y tus archivos se quedan en tu PC.

[English version](README.en.md) · [Guía completa](docs/guia.md) · [Historial de versiones](CHANGELOG.md) · [Yupana para PowerPoint](https://github.com/Fjgl96/glm-ppt) · [Yupana para Word](https://github.com/Fjgl96/glm-word)

<!-- Cuando esté grabado, quita este comentario y deja la línea de abajo:
![El asistente arma un flujo de caja en Excel](docs/img/demo.gif)
-->

## Por qué existe

Los asistentes de IA para Excel suelen pedir una suscripción y un modelo fijo. Este no: lo instalas en tu PC y lo conectas al proveedor que ya usas o que puedes pagar. La idea es que cualquier analista, estudiante o pyme tenga acceso a la misma ayuda, con su propio modelo y su propia infraestructura.

## Qué hace

- **Trabaja en vivo y por partes.** Muestra cada acción en el libro, se detiene si una falla y revisa el resultado antes de terminar. Lo puedes detener cuando quieras y deshacer lo que hizo.
- **Construye modelos financieros** con recetas probadas: flujo de caja descontado, tres estados financieros integrados y proyectos inmobiliarios con VAN y TIR.
- **Revisa modelos ajenos** como un revisor senior. Deja un backlog en el libro con la celda que prueba cada hallazgo, y un verificador independiente comprueba cada arreglo.
- **Analiza archivos y fotos.** Adjuntas un Excel, CSV, PDF, Word o una captura, y lo analiza con Python en tu PC antes de llevar el resultado al libro.
- **Conoce Excel como plataforma**: anchos en caracteres y en puntos, fórmulas en inglés, códigos con ceros a la izquierda, fechas y límites de la API.
- **Sabe de Perú**: IGV, impuesto a la renta, gratificaciones, CTS y EsSalud.
- **Pasa las cifras a PowerPoint** con [Yupana para PowerPoint](https://github.com/Fjgl96/glm-ppt), y trabaja entre varios libros abiertos. Para Word está [Yupana para Word](https://github.com/Fjgl96/glm-word).

## Con qué modelo funciona

Con cualquier proveedor compatible con la API de OpenAI que soporte herramientas (tool calling). Se elige en el archivo `.env`.

| Proveedor | `LLM_BASE_URL` | Ejemplo de `LLM_MODEL` |
|---|---|---|
| Z.ai (GLM), por defecto | `https://api.z.ai/api/paas/v4` | `glm-5.4` |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-flash` |
| OpenRouter | `https://openrouter.ai/api/v1` | `deepseek/deepseek-v4.1-flash-1214` |
| Ollama en tu PC | `http://localhost:11434/v1` | `qwen2.5:14b` |

Los modelos locales pequeños pueden fallar al usar herramientas. Con GLM, usa la API general de pago por uso y no el GLM Coding Plan: la [política de Z.ai](https://docs.z.ai/devpack/usage-policy) no permite usarlo aquí.

## Instalación

Funciona en Windows con Excel de Microsoft 365. Python 3 con pandas (Anaconda ya lo trae) es opcional y sirve para analizar archivos.

1. **Descarga y abre el instalador**: baja [Yupana-Windows.zip](https://github.com/Fjgl96/glm-excel/releases/latest/download/Yupana-Windows.zip), que trae Excel, Word y PowerPoint, descomprímelo y abre **Instalar-Yupana.cmd**. Revisa Node.js (y ofrece instalarlo), instala el certificado de localhost, crea los accesos directos de las tres aplicaciones y abre Excel. Si solo quieres Excel, también sirve **Code > Download ZIP** de esta página.
2. **Conecta tu modelo**: la primera vez, el panel te pide el proveedor y la API key, con un botón para probar la conexión. La key se guarda solo en tu PC: en Windows, cifrada con la protección de datos del sistema en tu carpeta de usuario (`%APPDATA%\Yupana`), fuera de la carpeta del programa. Para cambiarla después, usa el botón **Modelo** del panel.

Desde ahí, abre Yupana con el acceso directo del escritorio: el panel está en **Inicio > Yupana > Abrir Yupana**.

Los pasos detallados, cómo actualizar y la solución de problemas están en la [guía completa](docs/guia.md#instalación-windows-con-excel-de-microsoft-365).

## Medido, no supuesto

Cada cambio en el comportamiento del agente se mide contra un banco de casos antes de llegar a `main`. Si un cambio suena mejor pero mide peor, no entra.

Resultado de la v0.13.0 con GLM-5.4, banco completo con tres repeticiones por caso (12 de diciembre de 2026):

| Categoría | Qué mide | Aciertos |
|---|---|---|
| Construir | Flujos de caja, estados integrados, márgenes y escenarios | 35 de 36 |
| Corregir | Arreglar fórmulas, controles y supuestos rotos | 21 de 21 |
| Revisar | Encontrar errores en un modelo sin tocarlo | 21 de 21 |
| Perú | IGV, CTS y gratificaciones bien calculados | 18 de 18 |
| Excel | Anchos, códigos, fechas y fórmulas que Excel acepta | 42 de 42 |
| Entre libros | Traer y llevar datos entre libros abiertos | 15 de 15 |
| Criterio | Preguntar si falta un dato, avisar si uno no cuadra y no borrar sin permiso | 59 de 60 |

En total, 211 de 213. Los informes con cada corrida están en [`docs/pruebas`](docs/pruebas/2026-12-12-escenarios.md), y cómo correr el banco con tu propio modelo, en la [guía](docs/guia.md#banco-de-escenarios-con-el-modelo-real).

## Privacidad y seguridad

- **Tu key no sale de tu PC.** Vive cifrada en tu carpeta de usuario (en Windows solo tu usuario en esa PC puede descifrarla) y la usa solo el servidor local, que reenvía las llamadas a tu proveedor. Otras páginas web no pueden usar ese servidor.
- **Tus archivos tampoco.** Quedan en la carpeta `trabajo/`. Al modelo le llega lo que Python imprime y una vista previa. Las fotos que adjuntas sí se envían a tu proveedor.
- **Lo que se lee del libro sí va a tu proveedor.** Cada pedido lleva un resumen del libro y, si la hoja activa es pequeña (hasta 400 celdas), su contenido completo.
- **Los cambios riesgosos piden confirmación** por defecto: sobrescribir celdas, código que borra y cualquier escritura en otro libro.
- **Python no es un sandbox**: corre con tus permisos, en una carpeta de trabajo y sin tu key en el entorno.

## Contribuir

Las ideas y los arreglos son bienvenidos. Antes de abrir un PR, `npm test` tiene que pasar, y un cambio en el prompt necesita una medición antes y después con el banco. [`AGENTS.md`](AGENTS.md) explica la arquitectura y las reglas, y también sirve para agentes de código como Claude Code u OpenCode.

Licencia [MIT](LICENSE).

# Análisis integral de GLM para Excel y GLM para PowerPoint (11 de diciembre de 2026)

Revisión de los dos complementos juntos: arquitectura, código, panel, robustez, pruebas, documentación y la conexión entre ellos. Base: glm-excel v0.11.0 (`7e90b80`) y glm-ppt v0.3.0 (`bd92dad`). Autor: Claude (Opus 5.5).

## Cómo están hoy

| | GLM para Excel | GLM para PowerPoint |
|---|---|---|
| Versión | 0.11.0 | 0.3.0 |
| Servidor | `server.mjs`, 1107 líneas, HTTPS en 3000 | `server.mjs`, 336 líneas, HTTPS en 3011 |
| Lógica | `src/agent.js` 2217, `src/analisis.js` 855 | `presentacion.mjs` 145 |
| Panel | `src/taskpane.js` 1495 | `panel.js` 375 |
| Conocimiento | 8 skills con receta, 8 guías | 2 perfiles (M&A y estados financieros) |
| Pruebas | `npm test` 154 y `npm run e2e` | `npm test` 28 |
| Conexión | relevo `/api/paneles`; botón «Enviar a PowerPoint» | se registra en el relevo como `app: "powerpoint"`; solo acepta `recibir_paquete` |

Lo que está bien y conviene conservar:

- **Seguridad.** La key vive solo en `.env` y en el servidor. La regla de origen es estricta en los dos. El panel receptor vuelve a validar cada pedido, y PowerPoint solo acepta el paquete, no herramientas.
- **Revisión humana.** Las escrituras riesgosas piden confirmación en Excel. PowerPoint nunca inserta sin que la persona revise el borrador.
- **Bitácora compartida.** `bitacora.mjs`, `prueba-integral` y `ver-logs` son iguales en los dos repositorios, y una prueba lo vigila.
- **Banco de escenarios con el modelo real** y propuestas con medición antes y después.

## Hallazgos, por impacto

### 1. Instalación y uso diario (alto impacto, poco esfuerzo)

- PowerPoint pedía su propio `.env`, una segunda copia de la misma key, y `npm start` fallaba sin él (`--env-file=.env`).
- PowerPoint no tenía lanzador. Excel tiene `Abrir-Asistente-GLM.cmd`.
- Al arrancar, PowerPoint no decía si el servidor de Excel estaba abierto, que es lo primero que hay que saber cuando «Enviar a PowerPoint» no aparece.
- El manifiesto de PowerPoint seguía en 0.1.0.0.

**Hecho en glm-ppt v0.4.0** (rama `agente/mejora-integral`): sin `.env` propio usa el de `../glm-excel`; lo propio y las variables de entorno mandan; mensaje de arranque con la fuente de la configuración y el estado de Excel; `Abrir-GLM-PowerPoint.cmd`; manifiesto 0.4.0.0; `fuente_key` en el log `inicio` (nunca la key).

### 2. Pruebas que no corrían en el CI (alto impacto, poco esfuerzo)

- Las pruebas de Python se saltaban en GitHub porque no había pandas.
- La prueba del panel en navegador (`npm run e2e`) no corría en ningún lado de forma automática.

**Hecho en glm-excel v0.11.1:** el CI instala Python con sus librerías y suma el trabajo «panel-en-navegador», que instala Playwright solo para esa prueba y guarda las capturas si falla.

### 3. Robustez del servidor de Excel (medio impacto, poco esfuerzo)

- Un cuerpo que no era JSON en cualquier ruta (`/api/paneles`, pedidos, respuestas, memoria, skills…) devolvía 500 y dejaba un `error_servidor` en la bitácora, como si fuera una falla del servidor.

**Hecho en glm-excel v0.11.1:** `leerJSON` responde 400 «JSON inválido» y no ensucia la bitácora. `/api/chat` sin `messages` responde 400 en vez de llamar al proveedor. Prueba nueva en `test-entre-libros.mjs`.

### 4. Documentación desactualizada (medio impacto, poco esfuerzo)

- README decía 149 pruebas y la arquitectura 81.
- El índice de propuestas marcaba como «sin unir» siete propuestas que ya están en `main` (v0.10 a v0.11).
- La hoja de ruta y los pendientes seguían listando el complemento de PowerPoint como algo por hacer.

**Hecho en glm-excel v0.11.1.**

### 5. Ramas viejas (bajo impacto, necesita tu visto bueno)

Hay 14 ramas en glm-excel y 5 en glm-ppt que ya están unidas o reemplazadas. No se borra nada sin tu sí.

### 6. Medición con el modelo real (alto impacto, solo en tu PC)

La última medición completa es del 7 de diciembre (`docs/pruebas/2026-12-07-escenarios.md`, GLM-5.4). Desde entonces cambiaron el prompt (v0.10.3) y la conexión con PowerPoint. Falta:

- `npm run escenarios` con el banco completo y tres repeticiones;
- `npm run prueba-integral` con los dos servidores abiertos;
- `npm run logs -- --guardar` después de una semana de uso real, para ver errores y avisos que las pruebas no cubren.

### 7. Arquitectura (medio impacto, mucho esfuerzo; solo propuesta)

- `src/agent.js` concentra protocolo, herramientas, bucle, roles y orquestador en 2217 líneas. Separarlo en módulos (herramientas, bucle, roles) bajaría el riesgo de cada cambio, pero toca casi todas las pruebas. Conviene hacerlo con calma y medir el banco antes y después.
- Dos servidores y dos puertos: hoy funciona bien con el relevo. Un solo servidor que sirva los dos paneles ahorraría una ventana, pero mezcla dos repositorios. No lo recomiendo por ahora.

### 8. PowerPoint: diseños de diapositiva (alto impacto para el uso, esfuerzo medio)

La diapositiva suelta es un título y una lista de viñetas. La presentación de cinco secciones ya trae un cuadro de indicadores y barras cuando las cifras son comparables. Falta una tabla con varias columnas (periodos o escenarios) y un diseño de dos columnas, y llevar el cuadro a la diapositiva suelta. Las cifras siguen viniendo del paquete, nunca del modelo.

### 9. Próximo paso de la conexión

Pedir desde el chat de Excel «crea una diapositiva con…», con confirmación en los dos paneles. Necesita una herramienta nueva en Excel que solo arme el paquete y lo envíe; PowerPoint seguiría sin insertar hasta que la persona revise.

## Plan por prioridad

1. **Unir las dos ramas `agente/mejora-integral`** (instalación, CI, robustez y docs). Reversible y con pruebas.
2. **Probar en tu PC**: `Abrir-Asistente-GLM.cmd` y luego `Abrir-GLM-PowerPoint.cmd`, enviar un paquete y generar el borrador.
3. **Medir con el modelo real** y guardar los logs de una semana (punto 6).
4. **Diseños de tabla, gráfico y dos columnas en PowerPoint** (punto 8).
5. **Crear diapositivas desde el chat de Excel** con confirmación (punto 9).
6. **Separar `agent.js`** en módulos, con medición antes y después (punto 7).
7. **Borrar las ramas viejas**, cuando digas que sí.

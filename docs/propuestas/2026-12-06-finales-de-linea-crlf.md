# Finales de línea: Git para Windows convierte las skills a CRLF y 5 pruebas fallan
- Fecha: 2026-12-06 · Autor: Zcode (GLM-5.4) · Repos: glm-excel
- Estado: hecha (commit `9c6910b`)
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
`npm test` en glm-excel, en Windows con `core.autocrlf=true` (la opción por defecto de Git para Windows): 104 pruebas, pasan 99 y fallan 5, las mismas en 2 corridas.

| Prueba (línea en `3a09d59`) | Qué esperaba | Qué recibió |
|---|---|---|
| `tests/test-v05.mjs:412`, «skills de la v0.5 presentes…» | `---`, salto de línea, `name: revision-modelo` | el mismo texto con `\r\n` |
| `tests/test-v06.mjs:457`, «el prompt explica archivos, fotos y Python…» | lo mismo con `analisis-archivos` | el mismo texto con `\r\n` |
| `tests/test.mjs:651`, `:669` y `:686` (recetas inmobiliaria, DCF y tres estados) | 3 o 4 bloques JSON de cada skill | `[]` |

- `git ls-files --eol`: 47 de 55 archivos están `i/lf w/crlf` (guardados con LF, bajados con CRLF). Los 7 `skills/*/SKILL.md` y las 9 guías están entre ellos. glm-excel no tiene `.gitattributes` y nunca lo tuvo (`git log --all -- .gitattributes` no devuelve nada).
- Control: la misma suite sobre el índice exportado sin conversión (`git -c core.autocrlf=false checkout-index -a --prefix=<carpeta>/`). Las 5 pasan en 4 de 4 corridas.
- glm-ppt tiene `.gitattributes` (`* text=auto eol=lf`): 17 de 17 archivos `i/lf w/lf`, y sus 10 pruebas pasan.
- `tests/e2e-panel.mjs:24-25` usa la misma búsqueda de bloques. Sobre el árbol con CRLF obtiene 0 bloques JSON y `CODIGO` indefinido; con LF, 3 bloques y un script de 1566 caracteres.
- Regla 4: `bitacora.mjs`, `scripts/prueba-integral.mjs` y `scripts/ver-logs.mjs` tienen el mismo blob en los dos repositorios, pero en el árbol de trabajo difieren en 89, 176 y 157 caracteres `CR`. Un `git diff --no-index` entre las dos carpetas marca todas las líneas.
- El servidor no está afectado: `listarSkills` y `listarGuias` (`server.mjs:99` y `server.mjs:111`) ya aceptan `\r?\n`.

## Problema
En cualquier árbol de trabajo donde Git haya escrito los archivos con CRLF, `npm test` falla antes de que nadie cambie nada. Rompe la regla 1 («`npm test` pasa antes de cada commit… deben pasar siempre») en la plataforma en la que se usa el proyecto, y quien empieza el ciclo por «Mide» encuentra 5 rojas que no son regresiones.

Además, las tres pruebas de recetas se detienen en su primera aserción, así que sus bloques JSON y JS no llegan a ejecutarse contra el Excel simulado. Y en ese mismo árbol `npm run e2e` no encontraría la receta que tiene que seguir.

Lo más probable (no lo comprobé) es que las pruebas pasaran antes de cada commit porque los archivos recién editados tienen LF, y que la conversión aparezca cuando Git los reescribe en un `git pull` o un `git checkout`.

## Cambio propuesto
Hecho en `9c6910b`:
1. `.gitattributes` en glm-excel, como en glm-ppt: `* text=auto eol=lf`, más `docs/arquitectura-modulos.csv -text`. El CSV va aparte porque `npm run arquitectura` lo escribe con filas CRLF y textos con LF; normalizarlo cambiaría 97 líneas del blob.
2. Los cuatro lectores aceptan CRLF y LF y devuelven el mismo texto con los dos: `bloquesDe` en `tests/test.mjs`, el frontmatter de `tests/test-v05.mjs` y `tests/test-v06.mjs`, y los bloques de `tests/e2e-panel.mjs`.
3. Prueba nueva en `tests/test.mjs`: «los bloques de una skill se leen igual con finales de línea CRLF y LF».

Hecho el 6 de diciembre en el árbol de trabajo de este equipo, con el árbol limpio:
```
git add --renormalize .
git rm --cached -r -q .
git reset --hard
```
El primer comando no cambia nada en el índice (ya está en LF). Los otros dos reescriben los archivos con LF. Por eso este paso no genera un commit: el repositorio ya guardaba todo en LF y solo cambia la copia local.

Un árbol de trabajo que todavía tenga CRLF tiene que repetir los tres comandos. Los clones nuevos ya salen con LF.

Alternativa mínima: solo el punto 2. Resuelve las pruebas y deja el árbol de trabajo como esté.

## Cómo se verifica
- Antes: 99 de 104 en el árbol con CRLF. Después: 105 de 105, en el árbol con CRLF y en un clon nuevo.
- En un clon nuevo de la rama, con `core.autocrlf=true`: `git ls-files --eol` da 52 archivos `i/lf w/lf`, 1 `i/mixed w/mixed` (el CSV) y 3 binarios; `npm test` pasa 105 de 105; `npm run arquitectura` deja `git status` limpio; `git add --renormalize .` no cambia nada; los tres archivos compartidos quedan byte a byte iguales a los de glm-ppt.
- Después de renormalizar el árbol de trabajo de este equipo: `git ls-files --eol` da 57 archivos `i/lf w/lf`, 1 `i/mixed w/mixed` y 3 binarios, y `npm test` pasó 105 de 105 en 2 corridas.
- La prueba nueva falla si alguien vuelve a buscar un salto de línea literal.

## Riesgos
- No toca ninguna regla de seguridad: no cambia `server.mjs` ni el comportamiento del complemento.
- Los clones nuevos en Windows tendrán LF en vez de CRLF. VS Code y el Bloc de notas trabajan bien con LF.
- `Abrir-Asistente-GLM.cmd` queda con LF, como ya está en el repositorio y en este árbol de trabajo. Si en alguna máquina el lanzador dejara de funcionar, agregar `*.cmd text eol=crlf`.
- `npm run e2e` no se pudo ejecutar en este ciclo (falta Playwright). Del script solo se verificó, aparte, que sus dos búsquedas devuelven lo mismo con CRLF y con LF.
- Un árbol de trabajo que ya tenga CRLF sigue así hasta que alguien lo renormalice. En este equipo ya se hizo: 47 archivos pasaron a LF y el contenido, sin los `CR`, quedó idéntico.

## Revisión
(El otro agente o una persona: de acuerdo / en desacuerdo, y por qué.)

---
name: analisis-archivos
description: Recetas para analizar archivos adjuntos (CSV, Excel, PDF, Word) y fotos con Python y visión, y llevar los resultados al libro: explorar, limpiar coma decimal y fechas dd/mm, resúmenes y pivotes, conciliaciones, estados de cuenta en PDF y tablas fotografiadas.
---
# Análisis de archivos y fotos

Los adjuntos están en la carpeta de trabajo: `archivos/` (lo que subió el usuario) y `salidas/` (lo que generas tú). El mensaje trae ARCHIVOS ADJUNTOS con una vista previa: úsala antes de leer de más.

## Reglas
- Un paso a la vez: primero mira la forma de los datos (`mostrar`), después limpias, después calculas. Cada ejecución corta y con `descripcion` clara.
- Imprime resúmenes (forma, columnas, `head`, totales, conteos). La salida se recorta a unos 8.000 caracteres y nunca hace falta ver todas las filas.
- No modifiques los originales de `archivos/`. Los resultados van con `tabla(df, 'nombre')` a `salidas/`.
- Al libro se llevan con `importar_tabla` (nunca copiando valores en `escribir_rango`). Si el resultado tiene más de 100.000 celdas, resume o filtra antes.
- Si falta una librería, no la instales: dile al usuario qué instalar (`pip install pdfplumber`, por ejemplo).
- Di los supuestos de lectura: separador, coma decimal, fechas día/mes, filas descartadas.
- Verifica al final: filas importadas = filas del resultado y los totales cuadran con la fuente. Dilo con los números.

## Ayudas disponibles en ejecutar_python
- `leer('archivo', hoja=None, **kw)`: CSV/TSV (detecta `;` y coma decimal), Excel (`hoja` = nombre o número desde 0), JSON, PDF (texto por página), Word (texto y tablas) y texto. Acepta `'ventas.csv'`, `'archivos/ventas.csv'` o `'salidas/x.csv'`. Los `**kw` van a pandas (`header=3`, `usecols=...`, `dtype=str`).
- `hojas('libro.xlsx')`: nombres de las hojas.
- `mostrar(df, filas=10)`: forma, tipos y primeras filas.
- `tabla(df, 'nombre', indice=False)`: guarda `salidas/nombre.csv` y te dice cómo importarla. Con `indice=True` el índice (p. ej. de un pivote) pasa a columnas.
- `pd`, `np`, `ARCHIVOS`, `SALIDAS`. Si la última línea es una expresión, se muestra sola.

## 1. Explorar un archivo
```python
df = leer('ventas.csv')
mostrar(df)
print(df.isna().sum()[lambda s: s > 0])
df.describe(include='all').T.head(20)
```
Excel con varias hojas: `hojas('libro.xlsx')` y luego `leer('libro.xlsx', hoja='Ventas')`. Si los encabezados no están en la primera fila, mira `leer(..., header=None).head(8)` y vuelve a leer con `header=n`.

## 2. Limpiar formatos en español
```python
df.columns = df.columns.astype(str).str.strip()
# Montos escritos como texto: «S/ 1.234,50», «(1.200,00)», «-350»
txt = df['Importe'].astype(str).str.strip()
negativo = txt.str.startswith('(') & txt.str.endswith(')')
num = txt.str.replace(r'[^\d,.\-]', '', regex=True).str.replace('.', '', regex=False).str.replace(',', '.', regex=False)
df['Importe'] = pd.to_numeric(num, errors='coerce').where(~negativo, lambda x: -x)
# Fechas día/mes/año
df['Fecha'] = pd.to_datetime(df['Fecha'], dayfirst=True, errors='coerce')
print('montos sin leer:', df['Importe'].isna().sum(), '· fechas sin leer:', df['Fecha'].isna().sum())
```
Si el CSV ya venía con `;` y coma decimal, `leer` lo convierte solo: limpia solo las columnas que siguen como texto.

## 3. Resumen o pivote al libro
```python
df['Mes'] = df['Fecha'].dt.to_period('M').astype(str)
res = df.pivot_table(index='Mes', columns='Producto', values='Importe', aggfunc='sum', fill_value=0)
res['Total'] = res.sum(axis=1)
print('total general:', round(res['Total'].sum(), 2), '· total fuente:', round(df['Importe'].sum(), 2))
tabla(res, 'ventas_por_mes', indice=True)
```
Después: `importar_tabla(archivo='salidas/ventas_por_mes.csv', hoja='Ventas por mes', como_tabla=true)`. Si el usuario quiere fórmulas (totales, variaciones), agrégalas con `escribir_rango` sobre la tabla importada.

## 4. Conciliación (banco contra libro, o dos listados)
```python
banco = leer('estado_banco.csv'); mayor = leer('mayor.xlsx', hoja='Bancos')
mostrar(banco, 3); mostrar(mayor, 3)
```
Con las columnas a la vista, renombra a `fecha`, `importe` y `detalle` en ambos, limpia como en la receta 2 y empareja:
```python
for d in (banco, mayor):
    d['importe'] = d['importe'].round(2)
    d['n'] = d.groupby(['fecha', 'importe']).cumcount()   # repetidos legítimos se emparejan uno a uno
m = banco.merge(mayor, on=['fecha', 'importe', 'n'], how='outer', suffixes=('_banco', '_mayor'), indicator=True)
print(m['_merge'].value_counts())
pend = m[m['_merge'] != 'both'].copy()
pend['origen'] = pend['_merge'].map({'left_only': 'solo banco', 'right_only': 'solo mayor'})
tabla(pend.drop(columns=['n', '_merge']), 'partidas_pendientes')
```
Si quedan muchas pendientes por días de diferencia, repite el emparejamiento de las pendientes con `pd.merge_asof` por importe y una tolerancia de 3 días. Informa: emparejadas, solo banco, solo mayor y la diferencia de saldos explicada.

## 5. Estado de cuenta o reporte en PDF
```python
t = leer('estado.pdf')
print(t[:1500])   # mira el formato de las líneas antes de escribir la expresión regular
```
```python
import re
filas = []
for linea in t.splitlines():
    x = re.match(r'(\d{2}/\d{2}(?:/\d{2,4})?)\s+(.+?)\s+(-?[\d.]+,\d{2})\s*$', linea.strip())
    if x:
        filas.append({'fecha': x.group(1), 'detalle': x.group(2), 'importe': x.group(3)})
df = pd.DataFrame(filas)
df['importe'] = pd.to_numeric(df['importe'].str.replace('.', '', regex=False).str.replace(',', '.', regex=False))
print(len(df), 'movimientos · suma:', round(df['importe'].sum(), 2))
```
Compara la suma con los totales o el saldo final impresos en el PDF. Si el PDF es escaneado (no hay texto), dile al usuario que mande una foto o captura de cada página y usa la receta 6.

## 6. Foto o captura de una tabla
Si la foto vino en el mensaje (`en_el_mensaje: true`) ya la estás viendo: úsala para entender qué tabla es y para comprobar el resultado.
1. `ver_imagen(archivo='archivos/foto.jpg', pregunta='Extrae la tabla completa con sus encabezados', salida='tabla')`. Devuelve `tabla.archivo` en `salidas/` y las dudas de lectura. No copies las cifras a mano aunque las veas.
2. `importar_tabla(archivo=<tabla.archivo>, hoja='Desde foto')`.
3. Verifica contra la foto: compara los totales (súmalos en Python con `leer(<tabla.archivo>)` o con fórmulas) y unas filas al azar con lo que ves en la imagen. Corrige lo que no cuadre y marca en el chat las celdas dudosas para que el usuario las confirme.

Para recibos o facturas sueltas, pregunta qué campos necesita (fecha, RUC, total, IGV). Si la foto está en el mensaje, léelos tú; si no, usa `ver_imagen` con `salida='texto'` y una pregunta concreta.

## 7. Datos del libro a Python
`exportar_rango(hoja='Ventas', nombre='ventas')` → `df = leer('salidas/ventas.csv')` → analiza → `tabla(...)` → `importar_tabla(...)` en una hoja nueva. Úsalo cuando el cálculo es engorroso con fórmulas (deduplicar, cruzar listados grandes, estadística). Si el usuario necesita que el resultado se actualice solo, hazlo con fórmulas de Excel.

## Gráficos
Lleva los datos al libro y crea un gráfico de Excel con `ejecutar_officejs`. No generes imágenes de matplotlib: no se actualizan con el libro.

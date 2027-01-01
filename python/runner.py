# -*- coding: utf-8 -*-
"""Ejecutor de Python del Asistente GLM. Lo lanza server.mjs; no hace falta correrlo a mano.

Modos (siempre dentro de la carpeta de trabajo, que es el directorio actual):
  ejecutar <archivo.py>   corre el código del modelo con ayudas: leer, hojas, mostrar, tabla
  inspeccionar <nombre>   vista previa de un archivo subido (hojas, filas, columnas, texto)
  tabla <json>            devuelve un archivo como tabla JSON para llevarlo a Excel
Al final imprime una línea <<<GLM>>>{json} con el resultado estructurado.
"""
import ast
import datetime
import io
import json
import linecache
import math
import os
import re
import sys
import time
import traceback
import warnings

MARCA = "<<<GLM>>>"
TRABAJO = os.path.realpath(os.getcwd())
ARCHIVOS = os.path.join(TRABAJO, "archivos")
SALIDAS = os.path.join(TRABAJO, "salidas")
IMAGENES = (".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp")
os.makedirs(ARCHIVOS, exist_ok=True)
os.makedirs(SALIDAS, exist_ok=True)
warnings.filterwarnings("ignore")

try:
    import pandas as pd
except Exception:  # sin pandas: leer() solo devuelve texto
    pd = None
try:
    import numpy as np
except Exception:
    np = None

_tablas = []


def _fin(resultado):
    sys.stdout.flush()
    sys.stdout.write("\n" + MARCA + json.dumps(resultado, ensure_ascii=False, default=str) + "\n")
    sys.stdout.flush()


def _disponibles():
    out = []
    for carpeta in (ARCHIVOS, SALIDAS):
        if os.path.isdir(carpeta):
            out += sorted(os.listdir(carpeta))
    return out


def _ruta(nombre):
    """Ubica un archivo de la carpeta de trabajo: 'ventas.csv', 'archivos/ventas.csv' o 'salidas/x.csv'."""
    nombre = str(nombre).replace("\\", "/").strip()
    base = os.path.basename(nombre)
    for c in (os.path.join(TRABAJO, nombre), os.path.join(ARCHIVOS, nombre), os.path.join(SALIDAS, nombre),
              os.path.join(ARCHIVOS, base), os.path.join(SALIDAS, base)):
        real = os.path.realpath(c)
        if real.startswith(TRABAJO + os.sep) and os.path.isfile(real):
            return real
    raise FileNotFoundError("No encuentro '%s' en la carpeta de trabajo. Archivos: %s" % (nombre, ", ".join(_disponibles()) or "(ninguno)"))


def _requiere_pandas():
    if pd is None:
        raise RuntimeError("Falta pandas en este Python. Instálalo (pip install pandas openpyxl) o usa otro Python con PYTHON_PATH en .env.")


def _leer_texto(ruta):
    for enc in ("utf-8-sig", "cp1252", "latin-1"):
        try:
            with open(ruta, encoding=enc) as f:
                return f.read()
        except UnicodeDecodeError:
            continue
    with open(ruta, encoding="utf-8", errors="replace") as f:
        return f.read()


def _formato_csv(ruta):
    """Separador y separador decimal probables (los CSV de Excel en español usan ';' y coma decimal)."""
    muestra = _leer_texto(ruta)[:20000]
    lineas = [l for l in muestra.splitlines() if l.strip()][:20]
    conteo = {s: sum(l.count(s) for l in lineas) for s in (",", ";", "\t", "|")}
    sep = max(conteo, key=conteo.get) if any(conteo.values()) else ","
    decimal = "," if sep != "," and re.search(r"\d,\d", muestra) and not re.search(r"\d\.\d{1,2}(?!\d)", muestra) else "."
    return sep, decimal


def leer(nombre, hoja=None, **kw):
    """Abre un archivo de la carpeta de trabajo: CSV/TSV y Excel → DataFrame; JSON → DataFrame o dict;
    PDF, Word y texto → str. hoja = nombre o número de hoja en Excel (por defecto la primera)."""
    ruta = _ruta(nombre)
    ext = os.path.splitext(ruta)[1].lower()
    if ext in IMAGENES:
        raise ValueError("Es una imagen: usa la herramienta ver_imagen.")
    if ext in (".csv", ".tsv"):
        _requiere_pandas()
        sep, decimal = _formato_csv(ruta)
        kw.setdefault("sep", "\t" if ext == ".tsv" else sep)
        kw.setdefault("decimal", decimal)
        if kw["decimal"] == ",":
            kw.setdefault("thousands", ".")
        ultimo = None
        for enc in ("utf-8-sig", "cp1252", "latin-1"):
            try:
                return pd.read_csv(ruta, encoding=enc, **kw)
            except UnicodeDecodeError as e:
                ultimo = e
        raise ultimo
    if ext in (".xlsx", ".xlsm", ".xls"):
        _requiere_pandas()
        return pd.read_excel(ruta, sheet_name=_hoja_excel(nombre, hoja), **kw)
    if ext == ".json":
        with open(ruta, encoding="utf-8-sig") as f:
            datos = json.load(f)
        if pd is not None and isinstance(datos, list):
            return pd.json_normalize(datos)
        return datos
    if ext == ".pdf":
        return _texto_pdf(ruta, kw.get("paginas"))
    if ext == ".docx":
        return _texto_docx(ruta)
    return _leer_texto(ruta)


def _hoja_excel(nombre, hoja):
    """Hoja por nombre (sin distinguir mayúsculas ni espacios) o por número (0 = la primera)."""
    if hoja is None or (isinstance(hoja, str) and not hoja.strip()):
        return 0
    if not isinstance(hoja, str):
        return hoja
    nombres = hojas(nombre)
    if hoja in nombres:
        return hoja
    parecidas = [n for n in nombres if n.strip().lower() == hoja.strip().lower()]
    if parecidas:
        return parecidas[0]
    if re.fullmatch(r"\d+", hoja.strip()):
        return int(hoja.strip())
    raise ValueError("No existe la hoja '%s'. Hojas: %s" % (hoja, ", ".join(nombres)))


def hojas(nombre):
    """Nombres de las hojas de un archivo Excel."""
    ruta = _ruta(nombre)
    try:
        import openpyxl
        wb = openpyxl.load_workbook(ruta, read_only=True)
        nombres = list(wb.sheetnames)
        wb.close()
        return nombres
    except Exception:
        _requiere_pandas()
        return list(pd.ExcelFile(ruta).sheet_names)


def _texto_pdf(ruta, paginas=None):
    try:
        import pdfplumber
        with pdfplumber.open(ruta) as pdf:
            sel = pdf.pages if paginas is None else [pdf.pages[i] for i in paginas]
            return "\n\n".join("--- página %d ---\n%s" % (p.page_number, p.extract_text() or "") for p in sel)
    except ImportError:
        pass
    try:
        from pypdf import PdfReader
    except ImportError:
        try:
            from PyPDF2 import PdfReader
        except ImportError:
            raise RuntimeError("Para leer PDF instala pdfplumber o pypdf (pip install pdfplumber).")
    r = PdfReader(ruta)
    idx = range(len(r.pages)) if paginas is None else paginas
    return "\n\n".join("--- página %d ---\n%s" % (i + 1, r.pages[i].extract_text() or "") for i in idx)


def _texto_docx(ruta):
    try:
        import docx
    except ImportError:
        raise RuntimeError("Para leer Word instala python-docx (pip install python-docx).")
    d = docx.Document(ruta)
    partes = [p.text for p in d.paragraphs]
    for t in d.tables:
        for fila in t.rows:
            partes.append(" | ".join(c.text for c in fila.cells))
    return "\n".join(partes)


def mostrar(obj, filas=10):
    """Resumen corto para ver datos sin imprimir tablas enteras."""
    if pd is not None and isinstance(obj, pd.Series):
        obj = obj.to_frame()
    if pd is not None and isinstance(obj, pd.DataFrame):
        print("%d filas × %d columnas" % obj.shape)
        tipos = ", ".join("%s (%s)" % (c, t) for c, t in list(obj.dtypes.astype(str).items())[:30])
        print("Columnas: " + tipos + (" …" if obj.shape[1] > 30 else ""))
        with pd.option_context("display.width", 200, "display.max_columns", 30, "display.max_colwidth", 40):
            print(obj.head(filas).to_string())
        return
    texto = obj if isinstance(obj, str) else repr(obj)
    print(texto[:4000] + ("…(recortado)" if len(texto) > 4000 else ""))


def _nombre_seguro(nombre):
    nombre = re.sub(r"[^\w\-. ]+", "_", str(nombre)).strip(" .") or "resultado"
    return nombre[:80]


def tabla(datos, nombre="resultado", indice=False):
    """Guarda un resultado como CSV en salidas/ para llevarlo a Excel con importar_tabla."""
    _requiere_pandas()
    if isinstance(datos, pd.Series):
        datos = datos.to_frame()
    if not isinstance(datos, pd.DataFrame):
        datos = pd.DataFrame(datos)
    if indice:
        datos = datos.reset_index()
    base = _nombre_seguro(nombre)
    if not base.lower().endswith(".csv"):
        base += ".csv"
    ruta = os.path.join(SALIDAS, base)
    datos.to_csv(ruta, index=False, encoding="utf-8")
    info = {"nombre": base[:-4], "archivo": "salidas/" + base, "filas": int(datos.shape[0]), "columnas": int(datos.shape[1]),
            "encabezados": [str(c) for c in list(datos.columns)[:30]]}
    _tablas.append(info)
    print("Tabla «%s» guardada: %d filas × %d columnas → importar_tabla(archivo='%s')" % (info["nombre"], info["filas"], info["columnas"], info["archivo"]))
    return info["archivo"]


def _a_json(v):
    """Valor de pandas/numpy → valor JSON que Excel entiende."""
    if v is None:
        return None
    if np is not None and isinstance(v, np.generic):
        v = v.item()
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    if pd is not None and v is pd.NaT:
        return None
    if isinstance(v, (datetime.datetime, datetime.date)) or (pd is not None and isinstance(v, pd.Timestamp)):
        try:
            if isinstance(v, datetime.datetime) and (v.hour or v.minute or v.second):
                return v.strftime("%Y-%m-%d %H:%M:%S")
            return v.strftime("%Y-%m-%d")
        except Exception:
            return str(v)
    if isinstance(v, (int, float, bool, str)):
        return v
    return str(v)


# ---------- Blindaje del código del modelo ----------
# El código que escribe el modelo puede venir influido por texto de una celda o de un adjunto. Esto no es un
# sandbox, pero cierra las dos salidas más directas: la red (ejecutar_python promete «sin internet») y los
# archivos del complemento, donde está el .env con la key.
RAIZ = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


def _dentro(ruta, carpeta):
    return ruta == carpeta or ruta.startswith(carpeta + os.sep)


def _ruta_prohibida(ruta):
    """True si el código del modelo no debe abrir esa ruta: un .env o un archivo del complemento fuera de la carpeta de trabajo."""
    if isinstance(ruta, int):
        return False
    try:
        real = os.path.realpath(os.fsdecode(os.fspath(ruta)))
    except TypeError:
        return False
    if os.path.basename(real).lower().startswith(".env"):
        return True
    return _dentro(real, RAIZ) and not _dentro(real, TRABAJO)


def _blindar():
    import builtins
    import socket
    abrir = builtins.open

    def abrir_seguro(archivo, *args, **kwargs):
        if _ruta_prohibida(archivo):
            raise PermissionError("Ese archivo está fuera de la carpeta de trabajo: %s" % archivo)
        return abrir(archivo, *args, **kwargs)

    builtins.open = abrir_seguro
    io.open = abrir_seguro

    def sin_red(*args, **kwargs):
        raise PermissionError("ejecutar_python no tiene internet: trabaja con los archivos de la carpeta de trabajo.")

    socket.socket.connect = sin_red
    socket.socket.connect_ex = sin_red
    socket.create_connection = sin_red
    socket.getaddrinfo = sin_red


# ---------- Modos ----------
def modo_ejecutar(archivo):
    with open(archivo, encoding="utf-8") as f:
        codigo = f.read()
    _blindar()
    ns = {"__name__": "__main__", "pd": pd, "np": np, "leer": leer, "hojas": hojas, "mostrar": mostrar, "tabla": tabla,
          "ARCHIVOS": ARCHIVOS, "SALIDAS": SALIDAS}
    t0 = time.time()
    ok, error = True, None
    # Así los errores muestran la línea del código que falló.
    linecache.cache["codigo.py"] = (len(codigo), None, codigo.splitlines(True), "codigo.py")
    try:
        arbol = ast.parse(codigo, "codigo.py")
        ultimo = None
        # Como en un cuaderno: si la última línea es una expresión, se muestra su valor.
        if arbol.body and isinstance(arbol.body[-1], ast.Expr):
            ultimo = ast.Expression(arbol.body.pop().value)
        exec(compile(arbol, "codigo.py", "exec"), ns)
        if ultimo is not None:
            valor = eval(compile(ultimo, "codigo.py", "eval"), ns)
            if valor is not None:
                mostrar(valor)
    except SystemExit:
        pass
    except BaseException as e:  # noqa: B902 - se informa todo error al modelo
        ok = False
        pila = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == "codigo.py"]
        error = ("".join(traceback.format_list(pila)) + "".join(traceback.format_exception_only(type(e), e))).strip()[-3000:]
    _fin({"ok": ok, "error": error, "tablas": _tablas, "segundos": round(time.time() - t0, 2)})


def modo_inspeccionar(nombre):
    ruta = _ruta(nombre)
    ext = os.path.splitext(ruta)[1].lower()
    info = {"tipo": ext.lstrip(".")}
    try:
        if ext in (".xlsx", ".xlsm"):
            import openpyxl
            wb = openpyxl.load_workbook(ruta, read_only=True, data_only=True)
            info["hojas"] = []
            for ws in wb.worksheets[:8]:
                enc = []
                for fila in ws.iter_rows(min_row=1, max_row=1, values_only=True):
                    enc = [("" if v is None else str(v))[:30] for v in fila[:15]]
                info["hojas"].append({"nombre": ws.title, "filas": ws.max_row, "columnas": ws.max_column, "encabezados": enc})
            if len(wb.worksheets) > 8:
                info["mas_hojas"] = len(wb.worksheets) - 8
            wb.close()
        elif ext == ".xls":
            _requiere_pandas()
            x = pd.ExcelFile(ruta)
            info["hojas"] = [{"nombre": n} for n in x.sheet_names[:8]]
        elif ext == ".pdf":
            texto = _texto_pdf(ruta)
            info["paginas"] = texto.count("--- página ")
            info["texto_inicial"] = re.sub(r"\s+", " ", texto)[:600]
        elif ext == ".docx":
            texto = _texto_docx(ruta)
            info["texto_inicial"] = re.sub(r"\s+", " ", texto)[:600]
        elif ext == ".json":
            d = leer(nombre)
            info["forma"] = list(d.shape) if hasattr(d, "shape") else type(d).__name__
    except Exception as e:
        info["error"] = str(e)[:300]
    _fin(info)


def modo_tabla(arg):
    p = json.loads(arg)
    max_celdas = int(p.get("max_celdas") or 100000)
    datos = leer(p["archivo"], hoja=p.get("hoja"))
    if pd is None or not isinstance(datos, pd.DataFrame):
        raise ValueError("Ese archivo no es una tabla (es texto). Analízalo con ejecutar_python y guarda una tabla con tabla(df, 'nombre').")
    cols = max(1, datos.shape[1])
    max_filas = max(1, max_celdas // cols - 1)
    parte = datos.head(max_filas)
    filas = [[_a_json(v) for v in fila] for fila in parte.itertuples(index=False, name=None)]
    columnas = ["" if str(c).startswith("Unnamed: ") else str(c) for c in datos.columns]
    _fin({"columnas": columnas, "filas": filas, "total_filas": int(datos.shape[0]),
          "recortado": bool(datos.shape[0] > max_filas)})


if __name__ == "__main__":
    modo, arg = sys.argv[1], sys.argv[2]
    try:
        {"ejecutar": modo_ejecutar, "inspeccionar": modo_inspeccionar, "tabla": modo_tabla}[modo](arg)
    except Exception as e:  # errores del propio modo (no del código del modelo)
        _fin({"ok": False, "error": "%s: %s" % (type(e).__name__, e)})

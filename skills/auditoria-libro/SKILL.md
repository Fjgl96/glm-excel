---
name: auditoria-libro
description: Revisar un libro existente en busca de errores: fórmulas rotas, números fijos en fórmulas, inconsistencias por fila, referencias externas y riesgos.
---
# Auditoría de un libro

1. Empieza por el RESUMEN DEL LIBRO y lee cada hoja relevante con leer_rango (por bloques).
2. Busca y reporta con dirección exacta:
   - Errores: #REF!, #DIV/0!, #N/A, #NAME?, #VALUE! (usa buscar con cada uno).
   - Constantes dentro de fórmulas (p. ej. =B5*1.18) que deberían ser supuestos.
   - Fórmulas inconsistentes en una fila (una celda distinta al patrón de sus vecinas).
   - Valores fijos donde el resto de la fila son fórmulas.
   - Referencias a otros libros ([Libro.xlsx]) y rangos que no cubren todos los datos (SUM que se queda corto).
   - Totales que no cuadran con la suma de sus partes.
3. NO modifiques nada salvo que el usuario lo pida. Entrega una tabla: Hoja!Celda | Problema | Severidad (alta/media/baja) | Sugerencia.
4. Si el usuario lo pide, crea una hoja "Auditoría" con esa tabla.

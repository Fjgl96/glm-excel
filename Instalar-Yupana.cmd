@echo off
rem Instala Yupana para Excel, Word y PowerPoint en tu usuario: copia los archivos (Node.js incluido),
rem crea el certificado de localhost, registra los complementos en Office, crea los accesos directos y
rem abre Excel. El proveedor y la key se eligen despues en el panel.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\instalar.ps1"
if errorlevel 1 pause

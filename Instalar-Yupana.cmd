@echo off
rem Instala Yupana para Excel: revisa Node.js, crea el .env, instala el certificado local,
rem crea los accesos directos y abre Excel. El proveedor y la key se eligen despues en el panel.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\instalar.ps1"
if errorlevel 1 pause

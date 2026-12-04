@echo off
rem Abre Excel con el panel del Asistente GLM (arranca el servidor si no esta corriendo).
cd /d "%~dp0"
netstat -ano | findstr /R /C:":3000 .*LISTENING" >nul
if errorlevel 1 (
  start "Asistente GLM" cmd /k npm start
  timeout /t 3 /nobreak >nul
)
rem Cache propia: la cache normal de npm da "Lock compromised" en esta maquina.
set "npm_config_cache=%LOCALAPPDATA%\npm-cache-glm"
call npx --yes office-addin-dev-settings sideload manifest.xml desktop

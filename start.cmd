@echo off
rem Arranca StackQuest y abre el navegador.
cd /d "%~dp0"
if "%STACKQUEST_PORT%"=="" set STACKQUEST_PORT=17300
docker compose up --build --detach --wait
if errorlevel 1 (
  echo.
  echo No se ha podido arrancar. Comprueba que Docker esta en marcha.
  pause
  exit /b 1
)
start "" "http://localhost:%STACKQUEST_PORT%"
echo StackQuest: http://localhost:%STACKQUEST_PORT%   (para cerrarlo: docker compose down)

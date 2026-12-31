@echo off
rem Starts StackQuest and opens the browser.
cd /d "%~dp0"
if "%STACKQUEST_PORT%"=="" set STACKQUEST_PORT=17300
docker compose up --build --detach --wait
if errorlevel 1 (
  echo.
  echo StackQuest could not start. Check that Docker is running.
  pause
  exit /b 1
)
start "" "http://localhost:%STACKQUEST_PORT%"
echo StackQuest: http://localhost:%STACKQUEST_PORT%   (to stop it: docker compose down)

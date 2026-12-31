@echo off
rem For contributors: builds StackQuest from this folder and opens the browser. To play, use StackQuest.cmd.
cd /d "%~dp0"
if "%STACKQUEST_PORT%"=="" set STACKQUEST_PORT=17300
docker info >nul 2>&1
if errorlevel 1 (
  echo Docker is not running. Open Docker Desktop, wait until it is ready and try again.
  pause
  exit /b 1
)
docker compose up --build --detach --wait
if errorlevel 1 (
  echo.
  echo StackQuest could not start. If the port is taken, run: set STACKQUEST_PORT=17301
  echo and then start.cmd again.
  pause
  exit /b 1
)
start "" "http://localhost:%STACKQUEST_PORT%"
echo StackQuest: http://localhost:%STACKQUEST_PORT%   (to stop it: docker compose down)

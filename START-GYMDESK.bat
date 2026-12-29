@echo off
title GymDesk
cd /d "%~dp0"
if not exist "dist\index.html" (
  echo.
  echo  Please extract the zip first: right-click gymdesk.zip, then "Extract All".
  echo  Then open the extracted folder and run START-GYMDESK again.
  echo.
  pause
  exit /b 1
)
set "NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto run
set "NODE=%ProgramFiles%\nodejs\node.exe"
if exist "%NODE%" goto run
echo.
echo  Node.js is needed once. Installing it now. Press Yes if Windows asks.
echo.
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
if exist "%NODE%" goto run
echo.
echo  Node.js could not be installed automatically.
echo  Install the LTS version from https://nodejs.org and run this file again.
echo.
start "" https://nodejs.org
pause
exit /b 1
:run
"%NODE%" scripts\serve.mjs
pause

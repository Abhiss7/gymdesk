@echo off
title GymDesk edit mode
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo  Run START-GYMDESK once first. It installs Node.js. Then open this file again.
  pause
  exit /b 1
)
if not exist node_modules call npm install
if errorlevel 1 (
  echo  npm install failed. Send a photo of this window.
  pause
  exit /b 1
)
call npm run dev -- --open
pause

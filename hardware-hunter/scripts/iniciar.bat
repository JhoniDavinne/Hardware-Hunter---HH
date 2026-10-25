@echo off
title Hardware Hunter
cd /d "%~dp0.."
set "HH_DATABASE_PATH=%~dp0..\data\hardware-hunter.sqlite"
node -p process.ppid > "%TEMP%\hh-launcher-pid.txt"
set /p HH_LAUNCHER_PID=<"%TEMP%\hh-launcher-pid.txt"
node scripts\abrir-navegador.mjs --if-up
if not errorlevel 1 exit /b 0
start /b node scripts\abrir-navegador.mjs
npm run app

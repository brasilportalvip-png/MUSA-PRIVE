@echo off
title Musa Prive - Producao local
cd /d "%~dp0"
if not exist "dist\server.cjs" (
  echo Rode primeiro o INSTALAR.cmd
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 4 >nul & start http://localhost:3000"
call npm start
pause

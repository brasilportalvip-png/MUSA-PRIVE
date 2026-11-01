@echo off
if /i not "%~1"=="--run" (
  cmd /k ""%~f0" --run"
  exit /b
)
title Musa Prive - Producao local
cd /d "%~dp0"
if not exist "dist\server.cjs" goto semdist
start "" cmd /c "timeout /t 5 >nul & start http://localhost:3000"
call npm start
pause
exit

:semdist
echo  Rode primeiro o INSTALAR.cmd
pause
exit

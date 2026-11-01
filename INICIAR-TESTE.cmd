@echo off
if /i not "%~1"=="--run" (
  cmd /k ""%~f0" --run"
  exit /b
)
title Musa Prive - Servidor de testes
cd /d "%~dp0"
if not exist "node_modules" goto semdeps
echo.
echo  Iniciando a Musa Prive em http://localhost:3000
echo  Para parar: feche esta janela ou aperte Ctrl+C
echo.
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
call npm run dev
pause
exit

:semdeps
echo  Rode primeiro o INSTALAR.cmd
pause
exit

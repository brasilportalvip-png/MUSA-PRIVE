@echo off
title Musa Prive - Servidor de testes
cd /d "%~dp0"
if not exist "node_modules" (
  echo Rode primeiro o INSTALAR.cmd
  pause
  exit /b 1
)
echo.
echo  Iniciando a Musa Prive em http://localhost:3000
echo  (para parar, feche esta janela ou aperte Ctrl+C)
echo.
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
call npm run dev
pause

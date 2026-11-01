@echo off
setlocal
title Musa Prive - Instalador
cd /d "%~dp0"
echo.
echo  ==========================================================
echo     MUSA PRIVE v2 - INSTALADOR DE TESTES
echo  ==========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo  [ERRO] Node.js nao encontrado.
  echo  Baixe e instale a versao LTS em https://nodejs.org e rode este instalador de novo.
  start "" https://nodejs.org/pt-br/download
  pause
  exit /b 1
)
for /f "tokens=1 delims=." %%a in ('node -v') do set NODEV=%%a
set NODEV=%NODEV:v=%
if %NODEV% LSS 20 (
  echo  [ERRO] Node.js muito antigo. Instale a versao 20 ou mais nova em https://nodejs.org
  pause
  exit /b 1
)
echo  [OK] Node.js encontrado:
node -v

if not exist ".env" (
  copy /y ".env.example" ".env" >nul
  echo  [OK] Arquivo .env criado a partir do .env.example
  echo       Abra o .env no Bloco de Notas e preencha as chaves (Firebase, Cloudinary, Mercado Pago).
)

echo.
echo  [1/3] Instalando dependencias (pode levar alguns minutos)...
call npm install --no-audit --no-fund
if errorlevel 1 goto erro

echo.
echo  [2/3] Rodando testes automaticos...
call npm test
if errorlevel 1 goto erro

echo.
echo  [3/3] Compilando o site...
call npm run build
if errorlevel 1 goto erro

echo.
echo  ==========================================================
echo     TUDO PRONTO! Testes aprovados e site compilado.
echo     Para abrir o site: clique duas vezes em INICIAR-TESTE.cmd
echo  ==========================================================
echo.
pause
exit /b 0

:erro
echo.
echo  [ERRO] Algo deu errado. Copie as mensagens acima e envie ao suporte tecnico.
pause
exit /b 1

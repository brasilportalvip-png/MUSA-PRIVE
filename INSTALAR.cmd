@echo off
REM ==== Mantem a janela SEMPRE aberta, mesmo se algo der errado ====
if /i not "%~1"=="--run" (
  cmd /k ""%~f0" --run"
  exit /b
)
setlocal EnableExtensions
title Musa Prive - Instalador
cd /d "%~dp0"
set "LOG=%~dp0instalar-log.txt"
echo Log da instalacao > "%LOG%"

echo.
echo  ==========================================================
echo     MUSA PRIVE v2 - INSTALADOR DE TESTES
echo  ==========================================================
echo.

REM ==== Verifica se o ZIP foi extraido ====
if not exist "%~dp0package.json" goto naoextraido

REM ==== Verifica o Node.js ====
where node >nul 2>nul
if errorlevel 1 goto semnode
for /f "tokens=1 delims=." %%a in ('node -v') do set "NODEV=%%a"
set "NODEV=%NODEV:v=%"
if %NODEV% LSS 20 goto nodeantigo
echo  [OK] Node.js encontrado:
node -v

REM ==== Cria o .env ====
if exist ".env" goto envok
copy /y ".env.example" ".env" >nul
echo  [OK] Arquivo .env criado a partir do .env.example
echo       Depois abra o .env no Bloco de Notas e preencha as chaves.
:envok

echo.
echo  [1/3] Instalando dependencias - pode levar alguns minutos...
call npm install --no-audit --no-fund >> "%LOG%" 2>&1
if errorlevel 1 goto erro
echo  [OK] Dependencias instaladas.

echo.
echo  [2/3] Rodando testes automaticos...
call npm test >> "%LOG%" 2>&1
if errorlevel 1 goto erro
echo  [OK] Testes aprovados.

echo.
echo  [3/3] Compilando o site...
call npm run build >> "%LOG%" 2>&1
if errorlevel 1 goto erro
echo  [OK] Site compilado.

echo.
echo  ==========================================================
echo     TUDO PRONTO! Testes aprovados e site compilado.
echo     Para abrir o site: clique duas vezes em INICIAR-TESTE.cmd
echo  ==========================================================
echo.
pause
exit

:naoextraido
echo  [ERRO] Voce abriu o instalador DE DENTRO do ZIP.
echo  Clique com o botao direito no ZIP, escolha "Extrair tudo",
echo  abra a pasta extraida MUSA-PRIVE e clique no INSTALAR.cmd de la.
echo.
pause
exit

:semnode
echo  [ERRO] Node.js nao encontrado neste computador.
echo  Vou abrir a pagina de download. Instale a versao LTS,
echo  FECHE esta janela e rode o INSTALAR.cmd de novo.
start "" "https://nodejs.org/pt-br/download"
echo.
pause
exit

:nodeantigo
echo  [ERRO] Seu Node.js e muito antigo. Instale a versao 20 ou mais nova:
echo  https://nodejs.org/pt-br/download
start "" "https://nodejs.org/pt-br/download"
echo.
pause
exit

:erro
echo.
echo  [ERRO] Algo deu errado. As ultimas linhas do log:
echo  ----------------------------------------------------------
powershell -NoProfile -Command "Get-Content -Path '%LOG%' -Tail 25"
echo  ----------------------------------------------------------
echo  O log completo esta em: instalar-log.txt
echo  Envie esse arquivo para o suporte tecnico.
echo.
pause
exit

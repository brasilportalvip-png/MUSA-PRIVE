@echo off
REM ============================================================
REM  MUSA PRIVE - UM UNICO ARQUIVO:
REM  instala, testa, compila, faz o TESTE DE USUARIO REAL no
REM  navegador, envia para o GitHub, abre o PR e abre o site.
REM ============================================================
if /i not "%~1"=="--run" (
  cmd /k ""%~f0" --run"
  exit /b
)
setlocal EnableExtensions
title Musa Prive
cd /d "%~dp0"
set "BRANCH=musa-prive-v2-2"
set "LOG=%~dp0log.txt"
echo Log > "%LOG%"
echo.
echo  ===================== MUSA PRIVE v2 =====================
echo.

if not exist "%~dp0package.json" goto naoextraido
where node >nul 2>nul
if errorlevel 1 goto semnode
if not exist ".env" copy /y ".env.example" ".env" >nul

echo  [1/6] Instalando...
call npm install --no-audit --no-fund >> "%LOG%" 2>&1
if errorlevel 1 goto erro
echo  [2/6] Testes automaticos...
call npm test >> "%LOG%" 2>&1
if errorlevel 1 goto erro
echo  [3/6] Compilando...
call npm run build >> "%LOG%" 2>&1
if errorlevel 1 goto erro

echo  [4/6] Teste de usuario real no navegador - computador e celular...
call npx playwright install chromium >> "%LOG%" 2>&1
call npm run e2e
if errorlevel 1 goto e2efalhou
echo  [OK] Teste de usuario real APROVADO.
start "" cmd /c "npx playwright show-report relatorio-testes"
goto enviar

:e2efalhou
echo.
echo  [ATENCAO] Algum teste de usuario falhou. Abrindo o relatorio com fotos do erro...
start "" cmd /c "npx playwright show-report relatorio-testes"
choice /c SN /m "  Mesmo assim enviar para o GitHub e abrir o PR"
if errorlevel 2 goto abrirsite

:enviar
echo  [5/6] Enviando para o GitHub e abrindo o PR...
where git >nul 2>nul
if errorlevel 1 goto pularpr
if not exist ".git" goto pularpr
git push -u origin %BRANCH% >> "%LOG%" 2>&1
where gh >nul 2>nul
if errorlevel 1 goto prnavegador
gh pr create --repo brasilportalvip-png/MUSA-PRIVE --base main --head %BRANCH% --title "Musa Prive v2.2 - corrige API na Vercel" --body "Corrige o carregamento da API na Vercel (ES Modules) e mensagens do painel admin." >> "%LOG%" 2>&1
gh pr view %BRANCH% --repo brasilportalvip-png/MUSA-PRIVE --web >> "%LOG%" 2>&1
goto abrirsite
:prnavegador
start "" "https://github.com/brasilportalvip-png/MUSA-PRIVE/compare/main...%BRANCH%?expand=1"
goto abrirsite
:pularpr
echo       Git nao instalado - pulando o PR.

:abrirsite
echo  [6/6] Abrindo o site em http://localhost:3000 ...
echo.
echo  PRONTO. Deixe esta janela aberta enquanto usa o site.
echo  Na aba do GitHub: "Create pull request" e depois "Merge pull request".
echo.
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
call npm run dev
exit

:naoextraido
echo  Extraia o ZIP primeiro: botao direito no ZIP, "Extrair tudo".
pause
exit

:semnode
echo  Instale o Node.js LTS e rode de novo.
start "" "https://nodejs.org/pt-br/download"
pause
exit

:erro
echo.
echo  [ERRO] Ultimas linhas do log:
powershell -NoProfile -Command "Get-Content -Path '%LOG%' -Tail 25"
echo  Me envie o arquivo log.txt
pause
exit

@echo off
title Musa Prive - Enviar para o GitHub e abrir o PR
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 (
  echo Git nao encontrado. Instale em https://git-scm.com/download/win e rode de novo.
  start "" https://git-scm.com/download/win
  pause
  exit /b 1
)
echo.
echo  Enviando a branch musa-prive-v2 para o GitHub...
echo  (se pedir login, entre com a sua conta do GitHub)
echo.
git push -u origin musa-prive-v2
if errorlevel 1 (
  echo.
  echo  [ERRO] Nao foi possivel enviar. Verifique seu login no GitHub.
  pause
  exit /b 1
)
echo.
echo  Abrindo a pagina do Pull Request. Clique em "Create pull request" e depois em "Merge".
start "" "https://github.com/brasilportalvip-png/MUSA-PRIVE/compare/main...musa-prive-v2?expand=1"
pause

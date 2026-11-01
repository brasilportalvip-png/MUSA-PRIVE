@echo off
if /i not "%~1"=="--run" (
  cmd /k ""%~f0" --run"
  exit /b
)
title Musa Prive - Enviar para o GitHub e abrir o PR
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 goto semgit
if not exist ".git" goto semrepo
echo.
echo  Enviando a branch musa-prive-v2 para o GitHub...
echo  Se pedir login, entre com a sua conta do GitHub.
echo.
git push -u origin musa-prive-v2
if errorlevel 1 goto erro
echo.
echo  Abrindo a pagina do Pull Request.
echo  Clique em "Create pull request" e depois em "Merge pull request".
start "" "https://github.com/brasilportalvip-png/MUSA-PRIVE/compare/main...musa-prive-v2?expand=1"
pause
exit

:semgit
echo  Git nao encontrado. Instale em https://git-scm.com/download/win
echo  Depois FECHE esta janela e rode de novo.
start "" "https://git-scm.com/download/win"
pause
exit

:semrepo
echo  [ERRO] Pasta .git nao encontrada. Extraia o ZIP inteiro e rode de dentro da pasta MUSA-PRIVE.
pause
exit

:erro
echo  [ERRO] Nao foi possivel enviar. Verifique seu login no GitHub.
pause
exit

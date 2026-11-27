@echo off
rem Abre o painel de links no navegador. Feche esta janela (ou aperte Ctrl+C) para encerrar.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao foi encontrado. Instale a versao LTS em https://nodejs.org e abra este arquivo de novo.
  pause
  exit /b 1
)
node src\servir.mjs --abrir
pause

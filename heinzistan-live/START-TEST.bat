@echo off
chcp 65001 >nul
title Heinzistan TEST (Simulator)
cd /d "%~dp0"

rem --- 1) Wurde die ZIP richtig entpackt? ---
if not exist "%~dp0server.js" goto :nichtentpackt
echo "%~dp0" | find /I ".zip" >nul && goto :nichtentpackt

rem --- 2) Node.js da und neu genug? ---
where node >nul 2>nul || goto :keinnode
node -e "process.exit(+process.versions.node.split('.')[0] >= 20 ? 0 : 1)" || goto :altnode

rem --- 3) Pakete vollständig? (sonst installieren) ---
set FEHLT=
if not exist "node_modules\express\package.json" set FEHLT=1
if not exist "node_modules\ws\package.json" set FEHLT=1
if not exist "node_modules\tiktok-live-connector\package.json" set FEHLT=1
if defined FEHLT (
  echo Pakete fehlen - installiere jetzt ^(1-2 Minuten, Internet noetig^) ...
  call npm install --no-audit --no-fund
  if errorlevel 1 goto :npmfehler
)

rem --- 4) altes Programm auf Port 3000 beenden ---
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /C:":3000 " ^| findstr "LISTENING"') do taskkill /F /PID %%p >nul 2>nul

node server.js --sim --open --debug
echo.
echo Programm beendet.
pause
exit /b

:nichtentpackt
echo.
echo  FEHLER: Die ZIP-Datei wurde nicht entpackt.
echo  Bitte: Rechtsklick auf die ZIP ^> "Alle extrahieren..." ^> z.B. nach C:\Heinzistan
echo  und dann die .bat IM ENTPACKTEN ORDNER starten.
echo.
pause
exit /b

:keinnode
echo.
echo  FEHLER: Node.js ist nicht installiert ^(oder der PC wurde nach der Installation nicht neu gestartet^).
echo  Bitte von https://nodejs.org die Version "LTS" installieren, danach PC neu starten.
echo.
pause
exit /b

:altnode
echo.
echo  FEHLER: Node.js ist zu alt. Gebraucht wird Version 20 oder neuer. Installiert ist:
node -v
echo  Bitte von https://nodejs.org die aktuelle Version "LTS" installieren.
echo.
pause
exit /b

:npmfehler
echo.
echo  FEHLER: Die Pakete konnten nicht installiert werden ^(Internet? Virenscanner?^).
echo  Bitte ein Foto von diesem Fenster schicken.
echo.
pause
exit /b

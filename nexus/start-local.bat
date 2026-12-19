@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Nexus lokal starten

echo.
echo  === Nexus lokal starten ===
echo.

where docker >nul 2>nul
if errorlevel 1 (
  echo  Docker wurde nicht gefunden.
  echo  Bitte Docker Desktop installieren: https://www.docker.com/products/docker-desktop/
  echo  Vorher in einer Administrator-PowerShell "wsl --install" ausfuehren und neu starten.
  echo  Danach den PC neu starten, Docker Desktop oeffnen und dieses Skript erneut starten.
  echo.
  pause
  exit /b 1
)

docker info >nul 2>nul
if errorlevel 1 (
  echo  Docker laeuft noch nicht. Bitte Docker Desktop oeffnen,
  echo  warten bis unten links "Engine running" steht, dann dieses Skript erneut starten.
  echo.
  pause
  exit /b 1
)

if not exist ".env.local" (
  > ".env.local" echo # Optional: eigenen Anthropic-API-Key fuer Claude eintragen, dann stop-local.bat und start-local.bat
  >> ".env.local" echo ANTHROPIC_API_KEY=
)

echo  Baue und starte Nexus. Beim ersten Mal dauert das 5 bis 10 Minuten ...
echo.
docker compose -f docker-compose.local.yml up -d --build
if errorlevel 1 (
  echo.
  echo  Start fehlgeschlagen. Details oben. Hilfe: LOKAL-TESTEN.md, Abschnitt "Probleme".
  pause
  exit /b 1
)

echo.
echo  Warte, bis Nexus bereit ist ...
set /a tries=0
:wait
set /a tries+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:3000/api/health; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto ready
if %tries% geq 90 (
  echo  Nexus antwortet nicht. Logs ansehen mit:
  echo    docker compose -f docker-compose.local.yml logs nexus
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto wait

:ready
echo.
echo  Nexus laeuft:  http://localhost:3000
echo  Der erste Account, den du registrierst, ist Admin.
echo  Beenden mit stop-local.bat (deine Daten bleiben erhalten).
echo.
start "" http://localhost:3000
pause

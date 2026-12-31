@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js fehlt. Bitte von https://nodejs.org installieren ^(LTS^) und noch mal starten. & pause & exit /b)
if not exist node_modules (echo Erster Start: installiere... & call npm install)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3002 " ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>nul
echo.
echo Max LIVE TEST ^(Simulation, kein TikTok^). OBS: Browser-Quelle http://localhost:3002/overlay.html  1080x1920
echo Fenster offen lassen. Beenden mit STRG+C.
start "" http://localhost:3002/overlay.html
node server.js --sim
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Streamer oder Obdachlos LIVE
where node >nul 2>nul || (echo Node.js fehlt. Bitte LTS von https://nodejs.org installieren und neu starten. & pause & exit /b 1)
if not exist node_modules (echo Erster Start: installiere Pakete... & call npm install --omit=dev || (echo npm install fehlgeschlagen & pause & exit /b 1))
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":3003 " ^| findstr LISTENING') do taskkill /F /PID %%p >nul 2>nul
echo Overlay fuer OBS: http://localhost:3003/overlay.html  (1080x1920)
node server.js
echo.
echo Programm wurde beendet. Fehlermeldung oben lesen.
pause

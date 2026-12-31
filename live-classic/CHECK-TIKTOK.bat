@echo off
cd /d "%~dp0"
if not exist node_modules (call npm install)
echo Pruefe Verbindung zu TikTok. Dein Live muss laufen. Schreibe jetzt im Chat etwas...
node tools/check.js
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Streamer LIVE - TESTMODUS
if not exist node_modules (call npm install --omit=dev)
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":3004 " ^| findstr LISTENING') do taskkill /F /PID %%p >nul 2>nul
start "" http://localhost:3004/overlay.html?debug
node server.js --test --fresh --fast
pause

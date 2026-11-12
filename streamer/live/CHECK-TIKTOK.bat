@echo off
chcp 65001 >nul
cd /d "%~dp0"
title TikTok Verbindung pruefen
if not exist node_modules (call npm install --omit=dev)
node check-tiktok.js
pause

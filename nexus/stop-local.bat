@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo  Stoppe Nexus (Daten bleiben erhalten) ...
docker compose -f docker-compose.local.yml down
echo  Fertig.
pause

@echo off
cd /d "%~dp0local-db"
if not exist node_modules call npm install --no-audit --no-fund
node start.mjs
pause

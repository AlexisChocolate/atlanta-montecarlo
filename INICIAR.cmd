@echo off
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
 echo Se necesita Node.js 18 o posterior. https://nodejs.org/
 pause
 exit /b 1
)
node backend\server.mjs --open
if errorlevel 1 pause


@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing build dependencies...
  call npm install
  if errorlevel 1 exit /b 1
)

echo Building bin\server.mjs and bin\app.html...
call npm run build
if errorlevel 1 exit /b 1

echo Done!
endlocal

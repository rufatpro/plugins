@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

if not exist "bin\server.mjs" (
  echo bin\server.mjs not found. Running build.bat first...
  call build.bat
  if errorlevel 1 exit /b 1
)

set "TARGET=%USERPROFILE%\.gemini\config\plugins\chats-browser"
if not "%~1"=="" set "TARGET=%~1\chats-browser"

echo Installing Chats Browser plugin to: %TARGET%
if exist "%TARGET%" (
  rmdir /s /q "%TARGET%"
)
mkdir "%TARGET%"
mkdir "%TARGET%\bin"
mkdir "%TARGET%\assets"
mkdir "%TARGET%\skills\chats"

copy /y "plugin.json" "%TARGET%\plugin.json" >nul
copy /y "mcp_config.json" "%TARGET%\mcp_config.json" >nul
copy /y "bin\server.mjs" "%TARGET%\bin\server.mjs" >nul
copy /y "bin\app.html" "%TARGET%\bin\app.html" >nul
copy /y "assets\logo.svg" "%TARGET%\assets\logo.svg" >nul
copy /y "skills\chats\SKILL.md" "%TARGET%\skills\chats\SKILL.md" >nul

echo.
echo Installed successfully! Antigravity discovers plugins in "%TARGET%" automatically.
endlocal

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

for /f %%v in ('node -p "require('./plugin.json').version"') do set "VER=%%v"
if "%VER%"=="" (
  echo BUILD FAILED - cannot read version from plugin.json
  exit /b 1
)

set "ZIP=build\antigravity-chats-browser-mcp-%VER%.zip"
set "PKG=build\pkg\chats-browser"
echo Packing %ZIP%...
if exist "build\pkg" rmdir /s /q "build\pkg"
mkdir "%PKG%\bin" "%PKG%\assets" "%PKG%\skills\chats"
for %%f in (plugin.json mcp_config.json readme.md readme_ru.md CHANGELOG.md) do copy /y "%%f" "%PKG%\" >nul
copy /y "bin\server.mjs" "%PKG%\bin\" >nul
copy /y "bin\app.html" "%PKG%\bin\" >nul
copy /y "assets\logo.svg" "%PKG%\assets\" >nul
copy /y "skills\chats\SKILL.md" "%PKG%\skills\chats\" >nul
if exist "%ZIP%" del /q "%ZIP%"
rem tar (built into Windows 10+) writes forward-slash paths, unlike Compress-Archive in PowerShell 5.1
tar -a -c -f "%ZIP%" -C "build\pkg" chats-browser
if errorlevel 1 (
  echo BUILD FAILED - cannot create %ZIP%
  exit /b 1
)
rmdir /s /q "build\pkg"

echo Done! %ZIP%
endlocal

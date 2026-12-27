@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "OUT=dist-build"
echo ============================================
echo   Zuzo build - installer + portable EXE
echo ============================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Install Node.js and run this file again.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found. Install Node.js and run this file again.
  pause
  exit /b 1
)
if not exist "node_modules\electron-builder" (
  echo [1/3] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)
echo [2/3] Preparing preset backgrounds...
if exist "copy-backgrounds.bat" call copy-backgrounds.bat --from-build
echo [2/3] Closing running Zuzo instances...
taskkill /F /IM Zuzo.exe >nul 2>nul
taskkill /F /IM electron.exe >nul 2>nul
taskkill /F /IM deskdive.exe >nul 2>nul
timeout /t 2 /nobreak >nul
echo [3/3] Building Zuzo (NSIS installer + portable) into %OUT%...
call npm run dist -- -c.directories.output=%OUT%
if errorlevel 1 (
  echo.
  echo [ERROR] Build failed. Read the messages above.
  pause
  exit /b 1
)
echo.
echo Copying EXE files next to the previous versions in dist...
copy /Y "%OUT%\Zuzo-Setup-1.3.2.exe" "dist\" >nul
if errorlevel 1 (
  echo [ERROR] Could not copy Zuzo-Setup-1.3.2.exe to dist.
  pause
  exit /b 1
)
copy /Y "%OUT%\Zuzo-Portable-1.3.2.exe" "dist\" >nul
if errorlevel 1 (
  echo [ERROR] Could not copy Zuzo-Portable-1.3.2.exe to dist.
  pause
  exit /b 1
)
echo.
echo ============================================
echo   Build finished. New files in dist:
echo ============================================
dir /b "dist\Zuzo-*-1.3.2.exe"
echo.
echo Opening dist folder...
start "" explorer "%~dp0dist"
pause

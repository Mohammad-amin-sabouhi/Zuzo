@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
if not exist "assets\backgrounds" mkdir "assets\backgrounds"
set "SRC=%USERPROFILE%\.capy\files"
set "WALL=wallpaper"
set "DST=assets\backgrounds"
set "N=0"

call :one file_01MATR1SQBKTBY03Q37Q1J5V2H "image (1).png" bg-01.png
call :one file_01MATR3XK2453VW6C6A0TXDTN9 "image.png" bg-02.png
call :one file_01MATR6AQNGQMAQ5C7XWDRE9G8 "image (2).png" bg-03.png
call :one file_01MATR8MC1N25S4PXMVGXJYJP2 "image (4).png" bg-04.png
call :one file_01MATRAVKV4NJF84381X39DT89 "image (3).png" bg-05.png
call :one file_01MATRDXWQXY0HCZBP4VACS0C3 "image (5).png" bg-06.png
call :one file_01MATRJZMTXGKDA7QXBGTSVKDJ "image (6).png" bg-07.png
call :one file_01MATRMZJWHW0WQ0YPBFD9PZHY "image (7).png" bg-08.png
call :one file_01MATRQ0QPJR7BS1P5QXXN42S2 "image (8).png" bg-09.png

echo.
echo %N% background image(s) are ready in %DST%.
if "%~1"=="" pause
exit /b 0

:one
if exist "%SRC%\%~1\image.png" (
  copy /Y "%SRC%\%~1\image.png" "%DST%\%~3" >nul
  set /a N+=1
  exit /b 0
)
if exist "%WALL%\%~2" (
  copy /Y "%WALL%\%~2" "%DST%\%~3" >nul
  set /a N+=1
  exit /b 0
)
echo [skip] %~3 not found in %SRC%\%~1 or %WALL%\%~2
exit /b 0

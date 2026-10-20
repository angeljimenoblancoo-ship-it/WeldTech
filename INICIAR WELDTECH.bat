@echo off
cd /d "%~dp0"
call "C:\Program Files\nodejs\npm.cmd" install
if errorlevel 1 (
  echo.
  echo No se pudieron instalar las dependencias. Revisa la conexion a internet y vuelve a intentarlo.
  pause
  exit /b 1
)
call "C:\Program Files\nodejs\npm.cmd" run dev
pause

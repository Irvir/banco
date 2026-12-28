@echo off
cd /d %~dp0
py -m pip install -q -r requirements.txt
if errorlevel 1 (
  echo No se pudieron instalar las dependencias.
  pause
  exit /b 1
)
py app.py
pause

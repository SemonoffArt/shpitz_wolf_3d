@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Shpitz WOLF - forest clearing viewer

set "PY="
where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if not defined PY (
  where python >nul 2>nul
  if not errorlevel 1 set "PY=python"
)
if not defined PY (
  if exist "C:\Users\7Arrt\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" (
    set "PY=C:\Users\7Arrt\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
  )
)
if not defined PY (
  echo Python 3 not found. Install Python 3 or run any static server in this folder.
  pause
  exit /b 1
)
echo Starting local server and opening the browser...
%PY% serve.py
if errorlevel 1 pause
endlocal

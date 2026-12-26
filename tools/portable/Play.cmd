@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node >nul 2>nul || (
  echo Install Node.js 24 or later, then open this shortcut again.
  pause
  popd
  exit /b 1
)
node play.mjs
if errorlevel 1 pause
popd
endlocal

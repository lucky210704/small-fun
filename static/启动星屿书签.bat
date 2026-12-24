@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未找到 Node.js，无法启动星屿书签助手。
  pause
  exit /b 1
)
start "星屿书签助手" cmd /k node bookmark-helper.js --open

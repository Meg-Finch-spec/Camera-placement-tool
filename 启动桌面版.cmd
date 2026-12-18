@echo off
setlocal
chcp 65001 >nul
set "SHIYU_APP=%~dp0release\1.1.1\视域-win32-x64\视域.exe"
if not exist "%SHIYU_APP%" (
  echo 未找到视域 1.1.1 桌面应用，请检查 release\1.1.1 文件夹是否完整。
  pause
  exit /b 1
)
start "" "%SHIYU_APP%" %*
if errorlevel 1 (
  echo 启动失败，请直接运行 release\1.1.1\视域-win32-x64\视域.exe 查看错误。
  pause
  exit /b 1
)
endlocal

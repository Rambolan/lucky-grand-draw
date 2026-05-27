@echo off
chcp 65001 > nul
setlocal enabledelayedexpansion

REM Lucky Draw System - 一键启动脚本（Windows）
REM 双击运行，自动启动签到服务并打开首页

set "SCRIPT_DIR=%~dp0"
set "SERVER_DIR=%SCRIPT_DIR%server"
set "FRONTEND_URL=http://localhost:8080/index.html"

echo ========================================
echo    🎉 抽奖系统启动脚本
echo ========================================
echo.

REM 检查 Node.js 是否安装
where node >nul 2>&1
if errorlevel 1 (
    echo ❌ 未检测到 Node.js，请先安装：
    echo    https://nodejs.org
    echo.
    pause
    exit /b 1
)

for /f "tokens=1" %%i in ('node -v') do set NODE_VERSION=%%i
echo ✅ Node.js 已安装：%NODE_VERSION%
echo.

REM 检查 8080 端口是否已被占用
netstat -ano 2>nul | find "8080" >nul 2>&1
if not errorlevel 1 (
    echo ⚠️  端口 8080 已被占用，尝试停止旧进程...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080 ^| findstr LISTENING') do (
        taskkill /f /pid %%a >nul 2>&1
    )
    timeout /t 1 >nul
)

REM 进入 server 目录
cd /d "%SERVER_DIR%"

REM 检查依赖是否已安装，没有则自动安装
if not exist "node_modules\" (
    echo 📦 首次运行，正在安装依赖（可能需要 1-2 分钟）...
    call npm install
    echo.
)

REM 启动服务器（start 命令让它在新窗口运行，独立于当前窗口）
echo 🚀 正在启动签到服务...
start "Lucky Draw 签到服务" /min cmd /c "node server.js ^> server.log 2^>^&1"
set SERVER_PID=

echo    服务地址: http://localhost:8080
echo    日志文件: %SERVER_DIR%\server.log
echo.

REM 等待服务启动
timeout /t 2 >nul

REM 检查服务是否成功启动
netstat -ano 2>nul | find "8080" >nul 2>&1
if errorlevel 1 (
    echo ❌ 服务启动失败，请查看日志：
    echo    %SERVER_DIR%\server.log
    echo.
    pause
    exit /b 1
) else (
    echo ✅ 签到服务启动成功！
)

REM 打开首页
echo 🌐 正在打开首页...
start "" "%FRONTEND_URL%"

echo.
echo ========================================
echo    ✅ 启动完成！
echo ========================================
echo.
echo    首页已打开，签到服务正在后台运行
echo    关闭此窗口不会影响服务
echo.
echo    如需停止服务，请运行 stop.bat
echo    或直接关闭 "Lucky Draw 签到服务" 窗口
echo.
pause

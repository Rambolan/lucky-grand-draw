@echo off
chcp 65001 > nul

REM 停止签到服务（释放 8080 端口）

echo.
echo 🛑 正在停止签到服务...
echo.

REM 方法1：查找占用 8080 端口的进程并结束
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080 ^| findstr LISTENING') do (
    echo    找到进程 PID: %%a，正在结束...
    taskkill /f /pid %%a >nul 2>&1
)

REM 方法2：结束名为 node 且监听 8080 的进程（备用）
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080') do (
    taskkill /f /pid %%a >nul 2>&1
)

timeout /t 1 >nul

netstat -ano 2>nul | find ":8080" >nul 2>&1
if errorlevel 1 (
    echo ✅ 签到服务已停止
) else (
    echo ⚠️  服务可能仍在运行，请手动检查任务管理器
)

echo.
pause

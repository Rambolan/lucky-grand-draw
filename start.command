#!/bin/bash

# Lucky Draw System - 一键启动脚本
# 双击运行，自动启动签到服务并打开首页

# 获取脚本所在目录（无论脚本被放在哪里都能正确定位）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SERVER_DIR="$SCRIPT_DIR/server"
FRONTEND_URL="http://localhost:8080/index.html"

echo "========================================"
echo "   🎉 抽奖系统启动脚本"
echo "========================================"
echo ""

# 检查 Node.js 是否安装
if ! command -v node &> /dev/null; then
    echo "❌ 未检测到 Node.js，请先安装："
    echo "   https://nodejs.org"
    echo ""
    read -p "按回车键退出..."
    exit 1
fi

NODE_VERSION=$(node -v)
echo "✅ Node.js 已安装：$NODE_VERSION"
echo ""

# 检查 8080 端口是否已被占用
if lsof -ti:8080 &> /dev/null; then
    echo "⚠️  端口 8080 已被占用，尝试停止旧进程..."
    kill $(lsof -ti:8080) 2>/dev/null || true
    sleep 1
fi

# 进入 server 目录
cd "$SERVER_DIR"

# 检查依赖是否已安装，没有则自动安装
if [ ! -d "node_modules" ]; then
    echo "📦 首次运行，正在安装依赖（可能需要 1-2 分钟）..."
    npm install
    echo ""
fi

# 启动服务器（nohup 后台运行，不受终端关闭影响）
echo "🚀 正在启动签到服务..."
nohup node server.js > server.log 2>&1 &
SERVER_PID=$!

# 断开进程与终端的关联，关闭终端后服务继续运行
disown $SERVER_PID 2>/dev/null || true

echo "   服务进程 PID: $SERVER_PID"
echo "   服务地址: http://localhost:8080"
echo "   日志文件: $SERVER_DIR/server.log"
echo ""

# 等待服务启动
sleep 2

# 检查服务是否成功启动
if lsof -ti:8080 &> /dev/null; then
    echo "✅ 签到服务启动成功！"
else
    echo "❌ 服务启动失败，请查看日志："
    echo "   $SERVER_DIR/server.log"
    echo ""
    read -p "按回车键退出..."
    exit 1
fi

# 打开首页
echo "🌐 正在打开首页..."
open "$FRONTEND_URL"

echo ""
echo "========================================"
echo "   ✅ 启动完成！"
echo "========================================"
echo ""
echo "   首页已打开，签到服务正在后台运行"
echo "   关闭此窗口不会影响服务"
echo ""
echo "   如需停止服务，请运行："
echo "   lsof -ti:8080 | xargs kill"
echo ""
read -p "按回车键关闭此窗口..."

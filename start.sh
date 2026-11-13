#!/usr/bin/env bash
# FlowForge 本地启动脚本
set -e
cd "$(dirname "$0")"
PORT="${1:-8080}"
URL="http://127.0.0.1:${PORT}/"
echo "FlowForge · 流程图工作室"
echo "服务地址: ${URL}"
echo "按 Ctrl+C 停止服务"
if command -v xdg-open >/dev/null 2>&1; then
  (sleep 0.8 && xdg-open "$URL" >/dev/null 2>&1) &
fi
exec python3 -m http.server "$PORT"

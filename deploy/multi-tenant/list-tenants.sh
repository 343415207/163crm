#!/bin/bash
# 查看所有团队状态: ./list-tenants.sh
set -uo pipefail
BASE_DIR=${TENANTS_DIR:-/opt/163crm-tenants}

printf "%-16s %-8s %-10s %s\n" "团队" "端口" "健康" "地址"
for d in "$BASE_DIR"/tenants/*/; do
  name=$(basename "$d")
  port=$(grep -m1 '^APP_PORT=' "$d/.env" 2>/dev/null | cut -d= -f2)
  if curl -sf -m 3 "http://127.0.0.1:$port/api/health" | grep -q '"ok"'; then
    health="✓"
  else
    health="✗"
  fi
  printf "%-16s %-8s %-10s https://%s.163.songguoren.site\n" "$name" "$port" "$health" "$name"
done

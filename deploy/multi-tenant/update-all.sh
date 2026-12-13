#!/bin/bash
# 升级所有团队到最新版本: ./update-all.sh
# 定制租户（目录下存在 .tenant-branch 文件）走合并升级：merge origin/main 到定制分支
set -uo pipefail
BASE_DIR=${TENANTS_DIR:-/opt/163crm-tenants}

for d in "$BASE_DIR"/tenants/*/; do
  name=$(basename "$d")
  echo "==> 升级 $name"
  cd "$d"
  ok=1
  if [ -f .tenant-branch ]; then
    # 定制租户：拉主干并合并进定制分支（冲突时人工处理，跳过不影响他人）
    branch=$(cat .tenant-branch)
    git fetch -q origin main \
      && git checkout -q "$branch" \
      && git merge -q origin/main -m "merge main $(date +%F)" || ok=0
    [ $ok -eq 0 ] && echo "⚠ $name 合并冲突/失败，请人工处理: cd $d && git status"
  else
    git pull -q || ok=0
  fi
  if [ $ok -eq 1 ] && docker compose up -d --build; then
    echo "✓ $name 完成"
  else
    echo "✗ $name 部署失败，请人工检查（不影响其他团队）"
  fi
done
echo "==> 全部处理完毕"

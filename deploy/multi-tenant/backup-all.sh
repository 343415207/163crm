#!/bin/bash
# 备份所有团队数据库: ./backup-all.sh（建议加入 crontab 每日执行）
set -uo pipefail
BASE_DIR=${TENANTS_DIR:-/opt/163crm-tenants}
BACKUP_ROOT=${BACKUP_DIR:-$BASE_DIR/backups}
DATE=$(date +%Y%m%d-%H%M%S)

for d in "$BASE_DIR"/tenants/*/; do
  name=$(basename "$d")
  cd "$d"
  mkdir -p "$BACKUP_ROOT/$name"
  if PW=$(grep -m1 '^MYSQL_PASSWORD=' .env | cut -d= -f2); then
    docker compose exec -T db mysqldump -u163crm -p"$PW" --single-transaction 163crm \
      | gzip > "$BACKUP_ROOT/$name/163crm-$DATE.sql.gz" \
      && echo "✓ $name -> 163crm-$DATE.sql.gz"
  else
    echo "✗ $name 未找到数据库密码，跳过"
  fi
done

# 只保留最近 14 天
find "$BACKUP_ROOT" -name '*.sql.gz' -mtime +14 -delete
echo "==> 备份完成（$BACKUP_ROOT，保留 14 天）"

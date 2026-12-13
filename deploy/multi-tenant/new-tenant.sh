#!/bin/bash
# 开通一个新团队实例：./new-tenant.sh <团队名>
# 团队名仅小写字母/数字/中划线，将作为子域名前缀：<团队名>.163.songguoren.site
set -euo pipefail

NAME=${1:?用法: ./new-tenant.sh <团队名>}
[[ "$NAME" =~ ^[a-z0-9-]+$ ]] || { echo "✗ 团队名仅允许小写字母/数字/中划线"; exit 1; }

BASE_DIR=${TENANTS_DIR:-/opt/163crm-tenants}
TENANT_DIR=$BASE_DIR/tenants/$NAME
PORTS_FILE=$BASE_DIR/ports.state
DOMAIN=$NAME.163.songguoren.site
REPO=${REPO:-git@github.com:343415207/163crm.git}
NGINX_CONF=/etc/nginx/conf.d/163crm-$NAME.conf

[ -d "$TENANT_DIR" ] && { echo "✗ 团队已存在: $TENANT_DIR"; exit 1; }

# —— 分配独占回环端口（从 16400 递增）——
PORT=$(cat "$PORTS_FILE" 2>/dev/null || echo 16400)
echo $((PORT + 1)) > "$PORTS_FILE"

echo "==> 开通团队 $NAME（域名 $DOMAIN，端口 $PORT）"

# —— 拉代码 ——
git clone -q "$REPO" "$TENANT_DIR"

# —— 生成独立 .env（随机密码）——
MP=$(openssl rand -hex 12)
cat > "$TENANT_DIR/.env" <<EOF
COMPOSE_PROJECT_NAME=163crm-$NAME
DATABASE_URL=mysql://163crm:${MP}@localhost:13306/163crm
MYSQL_ROOT_PASSWORD=$(openssl rand -hex 12)
MYSQL_PASSWORD=${MP}
SESSION_SECRET=$(openssl rand -hex 24)
COOKIE_SECURE=true
APP_PORT=$PORT
COS_SECRET_ID=${COS_SECRET_ID:?请先 export COS_SECRET_ID}
COS_SECRET_KEY=${COS_SECRET_KEY:?请先 export COS_SECRET_KEY}
COS_REGION=ap-beijing
COS_BUCKET_NAME=mengu-1251481375
COS_BUCKET_URL=https://mengu-1251481375.cos.ap-beijing.myqcloud.com
COS_BASE_PATH=163crm/$NAME/
MAX_UPLOAD_BYTES=10485760
INITIAL_ADMIN_USERNAME=admin
INITIAL_ADMIN_PASSWORD=$(openssl rand -base64 12 | tr -d '/+=' | head -c 14)
EOF
chmod 600 "$TENANT_DIR/.env"

# —— 注意：COS_BASE_PATH 按团队隔离，上面 sed 一行保证唯一 ——
echo "==> .env 已生成（管理员密码: $(grep INITIAL_ADMIN_PASSWORD $TENANT_DIR/.env | cut -d= -f2)，请抄录后告知团队）"

# —— 启动容器 ——
cd "$TENANT_DIR"
docker compose up -d --build

# —— Nginx 站点 ——
sudo tee "$NGINX_CONF" >/dev/null <<EOF
server {
    listen 80;
    server_name $DOMAIN;
    client_max_body_size 12m;

    location / {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
EOF
sudo nginx -t && sudo systemctl reload nginx

# —— HTTPS ——
if sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m songguoren@163.com; then
  echo "✓ HTTPS 已启用"
else
  echo "⚠ certbot 失败（查看 /var/log/letsencrypt/letsencrypt.log），可稍后手动: sudo certbot --nginx -d $DOMAIN"
fi

# —— 健康检查 ——
sleep 15
if curl -sf "https://$DOMAIN/api/health" | grep -q '"ok"'; then
  echo "✓ 团队开通成功: https://$DOMAIN"
else
  echo "⚠ 健康检查未通过，排查: cd $TENANT_DIR && docker compose ps && docker compose logs app --tail 50"
fi

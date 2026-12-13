# 梦号坊 生产部署手册（共用服务器 + 域名反代）

适用场景：多人共用一台服务器，通过 Nginx 反向代理 + 域名对外（示例域名 `163.songguoren.site`）。

核心原则：
- 应用与数据库端口**只绑 127.0.0.1**，不与他人端口冲突、不对公网暴露
- **回环端口也要独占**：3000 是最容易被同机他人占用的端口，且存在「串台」风险——若别人的 Nginx 也反代 127.0.0.1:3000，先部署一方的域名会把对方的应用展示给自己的访客。务必用 `APP_PORT` 选一个专属冷门端口（如 16300）
- 对外唯一入口是反向代理（Nginx + HTTPS）
- 容器/卷名带 `163crm-` 前缀（compose 项目名），不干扰他人服务

## 1. DNS

在域名服务商处为 `163.songguoren.site` 添加 A 记录 → 服务器公网 IP（若已有泛解析 `*.songguoren.site` 可跳过）。

验证：`ping 163.songguoren.site` 解析到服务器 IP。

## 2. 服务器准备

```bash
# Docker（共用服务器通常已装；未装则）
curl -fsSL https://get.docker.com | sh

# 建议用自己独立的 Linux 账号操作，不用 root 共用
```

## 3. 拉代码 + 配置生产环境变量

```bash
git clone git@github.com:343415207/163crm.git   # 私库需先加 deploy key
cd 163crm
cp .env.example .env
vim .env
```

生产 `.env` 必改项：

```bash
# 数据库密码（与本地开发不同，生成强密码）
MYSQL_ROOT_PASSWORD=$(openssl rand -hex 16)
MYSQL_PASSWORD=$(openssl rand -hex 16)
DATABASE_URL=mysql://163crm:<上面的MYSQL_PASSWORD>@db:3306/163crm

# 会话密钥（必须重新生成）
SESSION_SECRET=$(openssl rand -hex 32)

# 首启管理员（部署后立即登录并改密）
INITIAL_ADMIN_USERNAME=admin
INITIAL_ADMIN_PASSWORD=<强密码>

# HTTPS 之后 Cookie 加 Secure 标记
COOKIE_SECURE=true

# COS 凭证（沿用）
COS_SECRET_ID=...
COS_SECRET_KEY=...

# 独占回环端口（先查占用：lsof -i :16300 应无输出）
APP_PORT=16300
# DB_HOST_PORT=127.0.0.1:13307   # 或整段删掉 db 的 ports 映射更干净
```

注意：改 `MYSQL_ROOT_PASSWORD/MYSQL_PASSWORD` 只在**数据卷首次初始化**时生效；换密码需重建卷。

## 4. 启动

```bash
docker compose up -d --build
docker compose ps          # app/db 均 healthy
curl -s http://127.0.0.1:16300/api/health   # 与 APP_PORT 一致
```

## 5. Nginx 反向代理 + HTTPS

若服务器已有共用 Nginx（其他域名也走它），新增站点：

```bash
sudo vim /etc/nginx/conf.d/163crm.conf
```

```nginx
server {
    listen 80;
    server_name 163.songguoren.site;

    location / {
        proxy_pass http://127.0.0.1:16300;  # 与 .env 的 APP_PORT 一致，独占端口防串台
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        # 图片直传 COS 不经过应用，普通请求体很小；留点余量
        client_max_body_size 12m;
    }
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
# 签发 HTTPS（certbot 自动改写配置）
sudo certbot --nginx -d 163.songguoren.site
```

若服务器没有统一 Nginx：推荐装 Caddy（自动 HTTPS，两行配置），或与协作者约定统一用一台 Nginx。

## 6. 腾讯云 COS CORS

浏览器从 `https://163.songguoren.site` 直传，需在桶 `mengu-1251481375` 的 CORS 规则中加入：

- 来源：`https://163.songguoren.site`（开发期一并加 `http://localhost:3000`）
- 方法：PUT, GET
- 允许 Headers：`Content-Type`

## 7. 验收清单

- [ ] `https://163.songguoren.site/api/health` 返回 `{"status":"ok","db":"ok"}`
- [ ] 域名打开的是梦号坊登录页（若出现别人的应用 → 端口串台，换 APP_PORT 重部署）
- [ ] 登录页国风视觉正常、登录成功
- [ ] 工作台三行统计有数
- [ ] 商品录入 → 选图上传 → COS 直传成功（若失败查 CORS）
- [ ] 登出后 Cookie 清除；HTTPS 下浏览器地址栏无混合内容告警

## 8. 日常运维

```bash
# 更新版本
git pull && docker compose up -d --build

# 每日备份（crontab -e）
0 3 * * * cd /path/to/163crm && docker compose exec -T db mysqldump -u163crm -p<密码> --single-transaction 163crm | gzip > backups/163crm-$(date +\%Y\%m\%d).sql.gz

# 看日志
docker compose logs -f app --tail 100

# 数据库后台（phpMyAdmin，只绑回环，经 SSH 隧道访问）
ssh -L 16301:127.0.0.1:16301 <服务器>
# 然后本机打开 http://localhost:16301（中文界面，utf8mb4 全链路）
```

## 安全要点

- `.env` 权限收紧：`chmod 600 .env`，绝不提交
- 首启后立即改 admin 密码；为同事创建 OPERATOR 账号而非共用 admin
- 防火墙只放行 80/443（云厂商安全组 + `ufw`），3306/3000 无需对公网开放
- erp 泄露过的 COS 密钥尽快轮换

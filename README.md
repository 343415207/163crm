# 梦号坊（163CRM）

面向梦幻西游游戏账号商的轻量 CRM：客户、线索（购买/售卖）、跟进记录、商品（游戏账号）与图片管理。页面展示名为「梦号坊」，仓库名 163crm 保持不变。

- 需求文档：[docs/requirements/mvp/prd.md](docs/requirements/mvp/prd.md)
- 技术设计：[docs/requirements/mvp/design.md](docs/requirements/mvp/design.md)
- 任务清单：[docs/requirements/mvp/task-list.md](docs/requirements/mvp/task-list.md)
- 生产部署（共用服务器/域名/Nginx/HTTPS）：[docs/deploy.md](docs/deploy.md)

## 技术栈

Next.js 15（App Router 单体，页面 + 同源 `/api/v1`）· TypeScript · Ant Design 5（梦幻西游国风主题）· Prisma ORM · MySQL 8 · 腾讯云 COS（图片预签名直传）· Docker Compose

## 本地开发

```bash
# 1. 准备环境变量（首次）
cp .env.example .env
# 按需填写 SESSION_SECRET、COS_SECRET_ID/KEY、INITIAL_ADMIN_PASSWORD

# 2. 只起 MySQL（宿主机端口 13306）
docker compose up -d db

# 3. 安装依赖并启动开发服务
npm install
npm run dev
```

- 应用：http://localhost:3000
- 健康检查：http://localhost:3000/api/health

## 完整部署（应用 + MySQL）

```bash
docker compose up -d --build
docker compose ps   # app 与 db 均为 healthy 即成功
```

业务数据存于命名卷 `mysql_data`，容器重建不丢失；商品图片存腾讯云 COS，不依赖本地容器。

## 常用命令

| 命令 | 说明 |
|---|---|
| `npm run dev` | 本地开发服务 |
| `npm run build` | 生产构建（standalone） |
| `npm run test` | 单元测试（状态机/时区工具等纯逻辑） |
| `npm run lint` / `npm run format` | 代码检查 / 格式化 |
| `docker compose config` | 校验编排文件 |
| `docker compose exec db mysqladmin ping` | 数据库连通性 |
| phpMyAdmin | `http://localhost:16301`（仅本机回环；服务器上经 SSH 隧道访问） |

### phpMyAdmin 说明

- 已随 Compose 启动（`docker/phpmyadmin/config.user.inc.php` 定制）：界面默认简体中文、连接字符集 utf8mb4、会话 4 小时
- 中文不乱码的三层保障：MySQL 服务端 utf8mb4（compose 启动参数）+ 建库显式 utf8mb4（含每个空间库）+ phpMyAdmin 连接 utf8mb4
- 凭据自动取 `.env` 的 `MYSQL_PASSWORD`；导入大备份时 `UPLOAD_LIMIT=512M` 已放宽
- 服务器访问（不对公网暴露）：`ssh -L 16301:127.0.0.1:16301 <server>` 后打开 `http://localhost:16301`

## 数据备份与恢复

```bash
# 备份（写入 backups/，目录不入库）
docker compose exec -T db mysqldump -u163crm -p163crm_dev \
  --single-transaction --routines --triggers 163crm > backups/163crm-$(date +%Y%m%d-%H%M%S).sql

# 恢复（谨慎：会覆盖现有数据）
docker compose exec -T db mysql -u163crm -p163crm_dev 163crm < backups/<备份文件>.sql

# 恢复演练：先恢复到校验库比对，确认无误再动业务库
docker compose exec -T db mysql -uroot -p<root密码> -e "CREATE DATABASE 163crm_restore_test"
docker compose exec -T db mysql -uroot -p<root密码> 163crm_restore_test < backups/<备份文件>.sql
```

升级应用版本前先执行一次备份。商品图片持久化由腾讯云 COS 保障，无需本地备份。

## 运维提醒

- **COS 凭证**：`COS_SECRET_ID/KEY` 仅存于服务端 `.env`（不入库）。若密钥曾泄露，立即到腾讯云控制台轮换。
- **COS CORS**：浏览器预签名直传要求桶 `mengu-1251481375` 配置 CORS 规则——允许来源（含 `http://localhost:3000`）、方法 PUT/GET、头 `Content-Type`。未配置时前端上传会失败。
- **健康检查**：`/api/health` 返回 200（含数据库 readiness）；容器重建后 MySQL 命名卷数据保留。

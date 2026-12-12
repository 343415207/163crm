# 163CRM

面向梦幻西游游戏账号商的轻量 CRM：客户、线索（购买/售卖）、跟进记录、商品（游戏账号）与图片管理。

- 需求文档：[docs/requirements/mvp/prd.md](docs/requirements/mvp/prd.md)
- 技术设计：[docs/requirements/mvp/design.md](docs/requirements/mvp/design.md)
- 任务清单：[docs/requirements/mvp/task-list.md](docs/requirements/mvp/task-list.md)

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
| `npm run lint` / `npm run format` | 代码检查 / 格式化 |
| `docker compose config` | 校验编排文件 |
| `docker compose exec db mysqladmin ping` | 数据库连通性 |

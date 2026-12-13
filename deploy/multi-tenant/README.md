# 多团队（多实例）运营手册

商业模式：**基础版免费开放给同行使用；定制开发/专属功能按项目收费。**
每个团队一套独立部署（独立代码目录 + 独立数据库 + 独立子域名），物理隔离。

## 一次性服务器准备

```bash
# 1. DNS：为 songguoren.site 添加泛解析 A 记录
#    *.163.songguoren.site -> 服务器公网 IP（在域名服务商处配置，一次即可）

# 2. 服务器建运营目录，拉取本仓库（脚本所在）
mkdir -p /opt/163crm-tenants && cd /opt/163crm-tenants
git clone git@github.com:343415207/163crm.git repo
cp repo/deploy/multi-tenant/*.sh .
chmod +x *.sh

# 3. 准备 COS 凭证（开号脚本用，写入当前 shell 或 ~/.bashrc）
export COS_SECRET_ID=xxx
export COS_SECRET_KEY=xxx
```

## 日常运营

```bash
# 开一个新团队（5 分钟）：自动 clone、随机密码、独立端口、nginx、HTTPS
./new-tenant.sh zhangsan          # → https://zhangsan.163.songguoren.site

# 巡检所有团队健康状态
./list-tenants.sh

# 全员升级到最新版（免费功能进 main 后执行）
./update-all.sh

# 全员数据库备份（建议 crontab 每日 03:17）
17 3 * * * cd /opt/163crm-tenants && ./backup-all.sh >> backups/backup.log 2>&1
```

开号后把 `https://<团队名>.163.songguoren.site` + 初始管理员密码发给对方，
提醒对方：首启后改密码、为自己的运营建 OPERATOR 账号。

## 定制开发（收费项目）工作流

定制 = 给某个租户开专属分支，主线免费功能持续向它合并：

```bash
# 1. 本地开发：从 main 拉出定制分支并推送
git checkout main && git pull
git checkout -b custom/zhangsan        # 按租户命名
# ...开发定制功能，提交...
git push -u origin custom/zhangsan

# 2. 服务器：该租户切换到定制分支
cd /opt/163crm-tenants/tenants/zhangsan
git fetch origin
git checkout -b custom/zhangsan origin/custom/zhangsan
echo "custom/zhangsan" > .tenant-branch     # 标记为定制租户
docker compose up -d --build

# 3. 之后 ./update-all.sh 会自动把 main 的免费新功能合并进定制分支
#    （合并冲突时会跳过并提示人工处理，不影响其他租户）
```

原则：
- **所有人都想要的改进 → 进 main**（免费，全员受益，也是产品力）
- **单一客户专属 → 定制分支**（收费，改动只影响该客户）
- 定制分支尽量以「新增文件/配置开关」实现，减少与 main 的合并冲突面

## 容量与运维提醒

- 每个团队一套栈约占 600~700MB 内存；**开号前 `free -m` 看余量**
- 4G 内存的机器大约能承载 3~4 个团队；团队多了换一台独立 VPS（2C4G 约 ¥40~60/月可承载更多），脚本逻辑不变，改 `TENANTS_DIR` 指向即可
- 磁盘关注 `docker system df`，定期 `docker image prune -f` 清理旧镜像
- COS 存储按量计费（每团队图片都在共用桶的 `163crm/<团队名>/` 前缀下，账单可按前缀归因）

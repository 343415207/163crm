-- 应用用户补充授权：
-- 1. Prisma Migrate dev 模式需要创建/销毁影子数据库
-- 2. 「空间」功能需要按 space_<slug> 模式建库建表（页面开空间时执行）
GRANT ALL PRIVILEGES ON `prisma_migrate_shadow\_%`.* TO '163crm'@'%';
GRANT ALL PRIVILEGES ON `space\_%`.* TO '163crm'@'%';
FLUSH PRIVILEGES;

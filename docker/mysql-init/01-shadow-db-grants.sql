-- Prisma Migrate dev 模式需要创建/销毁影子数据库（shadow database）。
-- 授予应用用户在影子库命名模式上的权限（仅匹配 prisma_migrate_shadow_ 前缀的库）。
GRANT ALL PRIVILEGES ON `prisma_migrate_shadow\_%`.* TO '163crm'@'%';
FLUSH PRIVILEGES;

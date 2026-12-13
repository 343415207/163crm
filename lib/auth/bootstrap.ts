import { master } from "@/lib/db";
import { hashPassword } from "./password";
import { SPACE_SCHEMA_STATEMENTS } from "@/lib/space-schema.sql";

/**
 * 首启引导：用户表为空时创建超管 + 默认空间「梦号坊」。
 * 新空间库初始化：CREATE DATABASE + 逐条执行业务建表 SQL（与 schema 同源生成）。
 */

let bootstrapped = false;

export async function ensureBootstrap(): Promise<void> {
  if (bootstrapped) return;

  const count = await master.user.count();
  if (count > 0) {
    bootstrapped = true;
    return;
  }

  const username = process.env.INITIAL_ADMIN_USERNAME || "admin";
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  if (!password) {
    console.warn("[bootstrap] 用户表为空但未设置 INITIAL_ADMIN_PASSWORD，无法创建管理员");
    return;
  }

  const passwordHash = await hashPassword(password);
  const admin = await master.user.create({
    data: {
      username,
      passwordHash,
      displayName: "管理员",
      isSuperAdmin: true,
      status: "ACTIVE",
    },
    select: { id: true },
  });

  const space = await master.space.create({
    data: { slug: "default", name: "梦号坊" },
    select: { id: true, slug: true, name: true },
  });
  await master.spaceMember.create({
    data: { spaceId: space.id, userId: admin.id, role: "OWNER" },
  });

  await initSpaceDatabase(space.slug);

  bootstrapped = true;
  console.info(`[bootstrap] 已创建超管 ${username} 与默认空间 ${space.name}(${space.slug})`);
}

/** 建空间数据库并初始化业务表（幂等）。表名显式带库名前缀，避免依赖连接的当前库 */
export async function initSpaceDatabase(slug: string): Promise<void> {
  const db = `space_${slug}`;
  await master.$executeRawUnsafe(
    `CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  for (const raw of SPACE_SCHEMA_STATEMENTS) {
    // 注意：模式含表名起始反引号，替换串需把它补回来（`db`.`table`）
    const stmt = raw
      .replace(/CREATE TABLE `/g, `CREATE TABLE \`${db}\`.\``)
      .replace(/ALTER TABLE `/g, `ALTER TABLE \`${db}\`.\``)
      .replace(/ ON `/g, ` ON \`${db}\`.\``)
      .replace(/REFERENCES `/g, `REFERENCES \`${db}\`.\``);
    try {
      await master.$executeRawUnsafe(stmt);
    } catch (e) {
      // 幂等：已存在（表 1050 / 索引 1061 / 列 1060 / 约束 1022）视为通过
      const code = (e as { code?: number }).code ??
        Number((e as { message?: string }).message?.match(/code:\s*'P(\d+)/)?.[1]);
      const msg = (e as { message?: string }).message ?? "";
      const ignorable =
        code === 1050 || code === 1061 || code === 1060 || code === 1022 ||
        msg.includes("already exists");
      if (!ignorable) throw e;
    }
  }
}

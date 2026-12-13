import { PrismaClient } from "@prisma/client";
import { PrismaClient as MasterPrismaClient } from "@/prisma/generated/master-client";

/**
 * 双库访问层：
 * - master：全局账号 / 空间 / 成员（DATABASE_URL 指向主库）
 * - 空间库：每个空间一个独立数据库 space_<slug>，连接串由主库连接串换库名派生
 */

const MASTER_URL = process.env.DATABASE_URL ?? "";

function spaceUrl(slug: string): string {
  const url = MASTER_URL.replace(/\/[^/?]+(\?|$)/, `/space_${slug}$1`);
  // 每空间 2 连接（常规 + 事务），几十个空间也在 MySQL 默认连接上限内
  return url.includes("connection_limit") ? url : `${url}?connection_limit=2`;
}

// —— 主库单例 ——
const globalForDb = globalThis as unknown as { master?: MasterPrismaClient };
export const master = globalForDb.master ?? new MasterPrismaClient();
if (process.env.NODE_ENV !== "production") globalForDb.master = master;

// —— 空间库工厂（按空间缓存连接）——
const spaceClients = new Map<string, PrismaClient>();

export function getSpacePrisma(slug: string): PrismaClient {
  let c = spaceClients.get(slug);
  if (!c) {
    c = new PrismaClient({ datasources: { db: { url: spaceUrl(slug) } } });
    spaceClients.set(slug, c);
  }
  return c;
}

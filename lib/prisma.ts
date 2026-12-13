import { PrismaClient } from "@prisma/client";

// 开发热重载下复用全局实例，避免连接数膨胀
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

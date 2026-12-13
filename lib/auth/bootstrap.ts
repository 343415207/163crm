import { prisma } from "@/lib/prisma";
import { hashPassword } from "./password";

/**
 * 首启管理员：用户表为空且 INITIAL_ADMIN_USERNAME/INITIAL_ADMIN_PASSWORD 已设置时，
 * 幂等地创建唯一的管理员账号。密码哈希落库后不保留明文。
 */

let bootstrapped = false;

export async function ensureInitialAdmin(): Promise<void> {
  if (bootstrapped) return;

  const count = await prisma.user.count();
  if (count > 0) {
    bootstrapped = true;
    return;
  }

  const username = process.env.INITIAL_ADMIN_USERNAME || "admin";
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  if (!password) {
    // 不中断服务，登录时给出明确错误；避免在无凭据环境里创建空账号
    console.warn("[bootstrap] 用户表为空但未设置 INITIAL_ADMIN_PASSWORD，无法创建管理员");
    return;
  }

  const passwordHash = await hashPassword(password);
  const admin = await prisma.user.create({
    data: {
      username,
      passwordHash,
      displayName: "管理员",
      role: "ADMIN",
      status: "ACTIVE",
    },
    select: { id: true, username: true },
  });
  bootstrapped = true;
  console.info(`[bootstrap] 已创建初始管理员: ${admin.username} (${admin.id})`);
}

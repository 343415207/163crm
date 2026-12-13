import { cookies } from "next/headers";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifySessionToken } from "./session";

/**
 * API 守卫：从会话 Cookie 解析当前用户，校验启用状态。
 */

export type SessionUser = Pick<User, "id" | "username" | "displayName" | "role">;

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const userId = await verifySessionToken(token);
  if (!userId) return null;

  const user = await prisma.user.findFirst({
    where: { id: userId, status: "ACTIVE" },
    select: { id: true, username: true, displayName: true, role: true },
  });
  return user;
}

/** 要求已登录，返回用户或在 NextResponse 中返回 401 */
export type Guarded = { user: SessionUser; error: null } | { user: null; error: Response };

export async function requireUser(): Promise<Guarded> {
  const user = await getCurrentUser();
  if (!user) {
    const { fail, BizErrorCode } = await import("@/lib/api/http");
    return { user: null, error: fail(BizErrorCode.Unauthorized, "未登录或会话已过期") };
  }
  return { user, error: null };
}

/** 要求 ADMIN 角色 */
export async function requireAdmin(): Promise<Guarded> {
  const { user, error } = await requireUser();
  if (error) return { user: null, error };
  if (user.role !== "ADMIN") {
    const { fail, BizErrorCode } = await import("@/lib/api/http");
    return { user: null, error: fail(BizErrorCode.Forbidden, "需要管理员权限") };
  }
  return { user, error: null };
}

import { cookies } from "next/headers";
import type { PrismaClient } from "@prisma/client";
import { master } from "@/lib/db";
import { getSpacePrisma } from "@/lib/db";
import { SESSION_COOKIE, verifySessionToken } from "./session";

/**
 * 守卫：
 * - requireUser：全局会话（空间选择页/空间管理等无空间上下文场景）
 * - requireSpace：业务守卫——解析会话中的空间，校验成员资格（超管直通），
 *   返回该空间的 Prisma 客户端。业务代码从此只拿这个 prisma 查询。
 */

export interface GlobalUser {
  id: string;
  username: string;
  displayName: string;
  isSuperAdmin: boolean;
}

export interface SpaceContext {
  id: string;
  slug: string;
  name: string;
}

export type GuardedUser = { user: GlobalUser; error: null } | { user: null; error: Response };

export type SpaceGuarded =
  | { user: GlobalUser; space: SpaceContext; role: string; prisma: PrismaClient; error: null }
  | { user: null; space: null; role: null; prisma: null; error: Response };

function fail(code: number, message: string, status: number): Response {
  return new Response(JSON.stringify({ code, message, data: null }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const UNAUTHORIZED = () => fail(40101, "未登录或会话已过期", 401);
const SPACE_REQUIRED = () => fail(40103, "请先选择空间", 401);
const FORBIDDEN = () => fail(40301, "无该空间访问权限", 403);

async function readSession(): Promise<{ userId: string; spaceId: string | null } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** 全局用户（含是否超管） */
export async function requireUser(): Promise<GuardedUser> {
  const session = await readSession();
  if (!session) return { user: null, error: UNAUTHORIZED() };

  const user = await master.user.findFirst({
    where: { id: session.userId, status: "ACTIVE" },
    select: { id: true, username: true, displayName: true, isSuperAdmin: true },
  });
  if (!user) return { user: null, error: UNAUTHORIZED() };
  return { user, error: null };
}

/** 空间业务守卫：成员（或超管）可进，返回空间上下文 + 该空间数据库连接 */
export async function requireSpace(): Promise<SpaceGuarded> {
  const { user, error } = await requireUser();
  if (error) return { user: null, space: null, role: null, prisma: null, error };

  const session = await readSession();
  if (!session?.spaceId) {
    return { user: null, space: null, role: null, prisma: null, error: SPACE_REQUIRED() };
  }

  const space = await master.space.findUnique({
    where: { id: session.spaceId },
    select: { id: true, slug: true, name: true },
  });
  if (!space) {
    return { user: null, space: null, role: null, prisma: null, error: SPACE_REQUIRED() };
  }

  let role: string | null = null;
  if (user.isSuperAdmin) {
    role = "OWNER";
  } else {
    const member = await master.spaceMember.findFirst({
      where: { spaceId: space.id, userId: user.id },
      select: { role: true },
    });
    if (!member) {
      return { user: null, space: null, role: null, prisma: null, error: FORBIDDEN() };
    }
    role = member.role;
  }

  return {
    user,
    space,
    role,
    prisma: getSpacePrisma(space.slug),
    error: null,
  };
}

/** 空间管理员（OWNER/ADMIN 或超管） */
export async function requireSpaceAdmin(): Promise<SpaceGuarded> {
  const g = await requireSpace();
  if (g.error) return g;
  if (g.role !== "OWNER" && g.role !== "ADMIN") {
    return { user: null, space: null, role: null, prisma: null, error: FORBIDDEN() };
  }
  return g;
}

/** 用户的全部空间（登录/切换用；超管返回全部空间） */
export async function mySpaces(userId: string, isSuperAdmin: boolean) {
  if (isSuperAdmin) {
    const all = await master.space.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, slug: true, name: true },
    });
    return all.map((s) => ({ ...s, role: "OWNER" as const }));
  }
  return master.spaceMember.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      role: true,
      space: { select: { id: true, slug: true, name: true } },
    },
  }).then((rows) => rows.map((r) => ({ ...r.space, role: r.role })));
}

/** 控制台布局上下文（Server Component 用）：用户 + 当前空间 + 角色 + 可选空间 */
export async function getConsoleContext() {
  const { user, error } = await requireUser();
  if (error || !user) return { user: null, space: null, role: null, spaces: [] };

  const spaces = await mySpaces(user.id, user.isSuperAdmin);
  const session = await readSession2();
  const space = spaces.find((s) => s.id === session?.spaceId) ?? null;
  return { user, space, role: space?.role ?? null, spaces };
}

async function readSession2() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

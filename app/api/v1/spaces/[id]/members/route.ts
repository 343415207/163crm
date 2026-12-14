import { z } from "zod";
import { master } from "@/lib/db";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { hashPassword } from "@/lib/auth/password";
import { isPrismaError } from "@/lib/prisma-errors";

export const dynamic = "force-dynamic";

/** 校验请求者是该空间的管理员（或超管）；返回 null 表示放行 */
async function guardSpaceAdmin(userId: string, isSuperAdmin: boolean, spaceId: string) {
  if (isSuperAdmin) return null;
  const m = await master.spaceMember.findFirst({
    where: { spaceId, userId, role: { in: ["OWNER", "ADMIN"] } },
    select: { id: true },
  });
  return m ? null : fail(BizErrorCode.Forbidden, "需要该空间管理员权限");
}

/**
 * GET /api/v1/spaces/{id}/members —— 成员列表（空间管理员或超管）
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await ctx.params;

  const denied = await guardSpaceAdmin(user.id, user.isSuperAdmin, id);
  if (denied) return denied;

  const rows = await master.spaceMember.findMany({
    // 平台超管不属于团队日常视野，列表不展示（其访问权限由超管身份保证）
    where: { spaceId: id, user: { isSuperAdmin: false } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      role: true,
      user: { select: { id: true, username: true, displayName: true, status: true } },
    },
  });
  return ok({
    items: rows.map((r) => ({
      memberId: r.id,
      role: r.role,
      userId: r.user.id,
      username: r.user.username,
      displayName: r.user.displayName,
      status: r.user.status,
    })),
  });
}

const AddMemberBody = z.object({
  username: z
    .string()
    .min(3, "用户名至少 3 个字符")
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/, "用户名仅限字母、数字和下划线"),
  password: z.string().min(8, "密码至少 8 位").max(128),
  displayName: z.string().min(1).max(100),
  role: z.enum(["OWNER", "ADMIN", "OPERATOR"]).optional(),
});

/**
 * POST /api/v1/spaces/{id}/members —— 添加成员（空间管理员/超管）
 * 用户名已存在（全局）时直接把该用户加进空间；空间 ADMIN 只能添加 OPERATOR。
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await ctx.params;

  const denied = await guardSpaceAdmin(user.id, user.isSuperAdmin, id);
  if (denied) return denied;

  const parsed = AddMemberBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;
  const role = user.isSuperAdmin ? (b.role ?? "OPERATOR") : "OPERATOR";

  const space = await master.space.findUnique({ where: { id }, select: { id: true } });
  if (!space) return fail(BizErrorCode.NotFound, "空间不存在");

  const existing = await master.user.findUnique({ where: { username: b.username }, select: { id: true } });
  if (existing) {
    const dup = await master.spaceMember.findFirst({
      where: { spaceId: id, userId: existing.id },
      select: { id: true },
    });
    if (dup) return fail(BizErrorCode.Conflict, "该用户已是空间成员");
    const member = await master.spaceMember.create({
      data: { spaceId: id, userId: existing.id, role },
      select: { id: true, role: true },
    });
    return ok({ memberId: member.id, userId: existing.id, username: b.username, role }, "已加入空间（现有账号）");
  }

  const passwordHash = await hashPassword(b.password);
  try {
    const created = await master.user.create({
      data: { username: b.username, passwordHash, displayName: b.displayName, status: "ACTIVE" },
      select: { id: true },
    });
    const member = await master.spaceMember.create({
      data: { spaceId: id, userId: created.id, role },
      select: { id: true, role: true },
    });
    return ok(
      { memberId: member.id, userId: created.id, username: b.username, displayName: b.displayName, role },
      "成员已创建",
    );
  } catch (e) {
    if (isPrismaError(e, "P2002")) return fail(BizErrorCode.Conflict, "用户名已存在");
    throw e;
  }
}

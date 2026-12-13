import { z } from "zod";
import { master } from "@/lib/db";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { hashPassword } from "@/lib/auth/password";

export const dynamic = "force-dynamic";

const UpdateMemberBody = z
  .object({
    displayName: z.string().min(1).max(100).optional(),
    role: z.enum(["OWNER", "ADMIN", "OPERATOR"]).optional(),
    status: z.enum(["ACTIVE", "DISABLED"]).optional(),
    password: z.string().min(8, "密码至少 8 位").max(128).optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: "至少提供一个修改字段" });

/**
 * PATCH /api/v1/spaces/{id}/members/{userId}
 * 超管：全量（显示名/角色/启停/重置密码）；空间管理员：显示名/角色(仅 OPERATOR↔ADMIN)/重置密码
 * 保护：不能停用自己；不能动 OWNER；系统至少保留一个可用管理员（超管除外）
 */
export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string; userId: string }> },
) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id, userId } = await ctx.params;

  const isSpaceAdmin = user.isSuperAdmin;
  if (!isSpaceAdmin) {
    const m = await master.spaceMember.findFirst({
      where: { spaceId: id, userId: user.id, role: { in: ["OWNER", "ADMIN"] } },
      select: { id: true },
    });
    if (!m) return fail(BizErrorCode.Forbidden, "需要该空间管理员权限");
  }

  const target = await master.spaceMember.findFirst({
    where: { spaceId: id, userId },
    select: { id: true, role: true, user: { select: { id: true, status: true, isSuperAdmin: true } } },
  });
  if (!target) return fail(BizErrorCode.NotFound, "成员不存在");

  const parsed = UpdateMemberBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;

  if (userId === user.id && b.status === "DISABLED") {
    return fail(BizErrorCode.Forbidden, "不能停用自己");
  }
  if (!isSpaceAdmin && target.role === "OWNER") {
    return fail(BizErrorCode.Forbidden, "空间管理员不能修改空间所有者");
  }
  if (!isSpaceAdmin && b.role === "OWNER") {
    return fail(BizErrorCode.Forbidden, "仅平台管理员可设置所有者");
  }
  if (!isSpaceAdmin && b.status !== undefined) {
    return fail(BizErrorCode.Forbidden, "仅平台管理员可启停账号");
  }
  // 最后一个可用管理员保护（非超管账号降级/停用时）
  const demotes = target.role !== "OPERATOR" && (b.role === "OPERATOR" || b.status === "DISABLED");
  if (demotes && !target.user.isSuperAdmin) {
    const admins = await master.spaceMember.count({
      where: {
        spaceId: id,
        role: { in: ["OWNER", "ADMIN"] },
        user: { status: "ACTIVE" },
      },
    });
    if (admins <= 1) return fail(BizErrorCode.Forbidden, "空间至少保留一个启用的管理员");
  }

  const userData: Record<string, unknown> = {};
  if (b.displayName !== undefined) userData.displayName = b.displayName;
  if (b.status !== undefined) userData.status = b.status;
  if (b.password !== undefined) userData.passwordHash = await hashPassword(b.password);
  if (Object.keys(userData).length > 0) {
    await master.user.update({ where: { id: userId }, data: userData });
  }
  if (b.role !== undefined) {
    await master.spaceMember.update({ where: { id: target.id }, data: { role: b.role } });
  }

  return ok(null, "成员已更新");
}

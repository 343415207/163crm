import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireAdmin } from "@/lib/auth/server";
import { hashPassword } from "@/lib/auth/password";

export const dynamic = "force-dynamic";

const UpdateUserBody = z
  .object({
    displayName: z.string().min(1).max(100).optional(),
    role: z.enum(["ADMIN", "OPERATOR"]).optional(),
    status: z.enum(["ACTIVE", "DISABLED"]).optional(),
    password: z.string().min(8, "密码至少 8 位").max(128).optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: "至少提供一个修改字段" });

/**
 * PATCH /api/v1/users/{id} —— 仅 ADMIN
 * 保护规则：不能停用自己、不能修改自己的角色、不能动最后一个启用的管理员。
 */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user: admin, error } = await requireAdmin();
  if (error) return error;

  const { id } = await ctx.params;
  const parsed = UpdateUserBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const body = parsed.data;

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return fail(BizErrorCode.NotFound, "用户不存在");
  }

  const selfLock =
    target.id === admin.id && (body.status === "DISABLED" || (body.role && body.role !== "ADMIN"));
  if (selfLock) {
    return fail(BizErrorCode.Forbidden, "不能停用自己或撤销自己的管理员角色");
  }

  // 最后一个启用的管理员不可被停用/降级
  const demotes =
    target.role === "ADMIN" && (body.status === "DISABLED" || body.role === "OPERATOR");
  if (demotes) {
    const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", status: "ACTIVE" } });
    if (activeAdmins <= 1) {
      return fail(BizErrorCode.Forbidden, "系统至少保留一个启用的管理员");
    }
  }

  const data: Record<string, unknown> = {};
  if (body.displayName !== undefined) data.displayName = body.displayName;
  if (body.role !== undefined) data.role = body.role;
  if (body.status !== undefined) data.status = body.status;
  if (body.password !== undefined) data.passwordHash = await hashPassword(body.password);

  const updated = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, username: true, displayName: true, role: true, status: true },
  });
  return ok(updated, "更新成功");
}

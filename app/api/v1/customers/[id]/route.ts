import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { CustomerBody } from "@/lib/schemas/customer";

export const dynamic = "force-dynamic";

/** PATCH 语义：空串表示清空该字段，未出现的字段保持不变 */
function patchValue(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  return value === "" ? null : value;
}

/**
 * GET /api/v1/customers/{id} —— 详情 + 关联线索摘要
 */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const customer = await prisma.customer.findFirst({
    where: { id, deletedAt: null },
    include: {
      leads: {
        where: { deletedAt: null },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          type: true,
          title: true,
          status: true,
          ownerId: true,
          nextFollowUpAt: true,
          updatedAt: true,
        },
      },
      createdBy: { select: { id: true, displayName: true } },
      updatedBy: { select: { id: true, displayName: true } },
    },
  });
  if (!customer) {
    return fail(BizErrorCode.NotFound, "客户不存在");
  }

  return ok({
    ...customer,
    tags: customer.tags,
  });
}

/**
 * PATCH /api/v1/customers/{id} —— 更新客户
 */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const parsed = CustomerBody.partial().safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;

  const exists = await prisma.customer.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!exists) {
    return fail(BizErrorCode.NotFound, "客户不存在");
  }

  const data: Record<string, unknown> = { updatedById: user.id };
  if (b.name !== undefined) data.name = b.name;
  if (b.phone !== undefined) data.phone = patchValue(b.phone);
  if (b.wechat !== undefined) data.wechat = patchValue(b.wechat);
  if (b.source !== undefined) data.source = patchValue(b.source);
  if (b.tags !== undefined) data.tags = b.tags;
  if (b.remark !== undefined) data.remark = patchValue(b.remark);

  const updated = await prisma.customer.update({
    where: { id },
    data,
    select: { id: true, name: true, phone: true, wechat: true, source: true, tags: true, remark: true },
  });
  return ok(updated, "更新成功");
}

/**
 * DELETE /api/v1/customers/{id} —— 软删除
 */
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const exists = await prisma.customer.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!exists) {
    return fail(BizErrorCode.NotFound, "客户不存在");
  }

  await prisma.customer.update({
    where: { id },
    data: { deletedAt: new Date(), updatedById: user.id },
  });
  return ok(null, "已删除");
}

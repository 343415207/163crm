import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { UpdateRecommendationBody } from "@/lib/schemas/lead-product";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/v1/leads/{id}/products/{productId} —— 更新推荐状态/反馈
 */
export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string; productId: string }> },
) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id, productId } = await ctx.params;
  const row = await prisma.leadProduct.findFirst({
    where: { leadId: id, productId },
    select: { id: true },
  });
  if (!row) return fail(BizErrorCode.NotFound, "推荐记录不存在");

  const parsed = UpdateRecommendationBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;

  const data: Record<string, unknown> = {};
  if (b.status !== undefined) data.status = b.status;
  if (b.feedback !== undefined) data.feedback = b.feedback;

  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.leadProduct.update({ where: { id: row.id }, data });
    await tx.lead.update({ where: { id }, data: { updatedById: user.id } });
    return r;
  });
  return ok(
    { id: updated.id, productId: updated.productId, status: updated.status, feedback: updated.feedback },
    "更新成功",
  );
}

/**
 * DELETE /api/v1/leads/{id}/products/{productId} —— 移除推荐
 */
export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ id: string; productId: string }> },
) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id, productId } = await ctx.params;
  const row = await prisma.leadProduct.findFirst({
    where: { leadId: id, productId },
    select: { id: true },
  });
  if (!row) return fail(BizErrorCode.NotFound, "推荐记录不存在");

  await prisma.$transaction(async (tx) => {
    await tx.leadProduct.delete({ where: { id: row.id } });
    await tx.lead.update({ where: { id }, data: { updatedById: user.id } });
  });
  return ok(null, "已移除推荐");
}

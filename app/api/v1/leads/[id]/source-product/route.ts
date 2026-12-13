import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { SourceProductBody } from "@/lib/schemas/lead-product";

export const dynamic = "force-dynamic";

/**
 * PUT /api/v1/leads/{id}/source-product —— 售卖线索设置来源商品（0..1 唯一关联）
 * 重复设置为同一商品幂等成功；换绑会解除旧商品关联。
 */
export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const lead = await prisma.lead.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, type: true },
  });
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");
  if (lead.type !== "SALE") {
    return fail(BizErrorCode.ParamError, "仅售卖线索可设置来源商品");
  }

  const parsed = SourceProductBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const { productId } = parsed.data;

  const product = await prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
    select: { id: true, sourceLeadId: true },
  });
  if (!product) return fail(BizErrorCode.NotFound, "商品不存在");

  // 商品已作为其他线索的来源 → 唯一约束拒绝
  if (product.sourceLeadId && product.sourceLeadId !== id) {
    return fail(BizErrorCode.Conflict, "该商品已是其他售卖线索的来源商品");
  }

  await prisma.$transaction(async (tx) => {
    // 解除该线索旧来源商品
    await tx.product.updateMany({
      where: { sourceLeadId: id, id: { not: productId } },
      data: { sourceLeadId: null },
    });
    await tx.product.update({
      where: { id: productId },
      data: { sourceLeadId: id, updatedById: user.id },
    });
    await tx.lead.update({ where: { id }, data: { updatedById: user.id } });
  });

  return ok({ leadId: id, productId }, "来源商品已关联");
}

/**
 * DELETE /api/v1/leads/{id}/source-product —— 解除来源商品关联
 */
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const lead = await prisma.lead.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, type: true },
  });
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");
  if (lead.type !== "SALE") {
    return fail(BizErrorCode.ParamError, "仅售卖线索可解除来源商品");
  }

  await prisma.$transaction(async (tx) => {
    await tx.product.updateMany({
      where: { sourceLeadId: id },
      data: { sourceLeadId: null, updatedById: user.id },
    });
    await tx.lead.update({ where: { id }, data: { updatedById: user.id } });
  });
  return ok(null, "已解除关联");
}

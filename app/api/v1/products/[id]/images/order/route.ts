import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { ImageOrderBody } from "@/lib/schemas/product";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/v1/products/{id}/images/order —— 按传入顺序重排
 * imageIds 必须与商品现有图片完全一致（防止并发遗漏）。
 */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!product) return fail(BizErrorCode.NotFound, "商品不存在");

  const parsed = ImageOrderBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const { imageIds } = parsed.data;

  const existing = await prisma.productImage.findMany({
    where: { productId: id },
    select: { id: true },
  });
  const existingIds = new Set(existing.map((e) => e.id));
  if (imageIds.length !== existingIds.size || imageIds.some((x) => !existingIds.has(x))) {
    return fail(BizErrorCode.ParamError, "排序列表与商品图片不一致");
  }
  if (new Set(imageIds).size !== imageIds.length) {
    return fail(BizErrorCode.ParamError, "排序列表存在重复");
  }

  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < imageIds.length; i++) {
      await tx.productImage.update({ where: { id: imageIds[i] }, data: { sortOrder: i } });
    }
    await tx.product.update({ where: { id }, data: { updatedById: user.id } });
  });
  return ok({ imageIds }, "排序已更新");
}

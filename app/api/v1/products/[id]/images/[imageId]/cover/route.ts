import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/products/{id}/images/{imageId}/cover —— 设为封面
 * 事务内先清空同商品其他封面再设置，保证唯一。
 */
export async function POST(
  _request: Request,
  ctx: { params: Promise<{ id: string; imageId: string }> },
) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id, imageId } = await ctx.params;
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!product) return fail(BizErrorCode.NotFound, "商品不存在");

  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId: id },
    select: { id: true },
  });
  if (!image) return fail(BizErrorCode.NotFound, "图片不存在");

  await prisma.$transaction(async (tx) => {
    await tx.productImage.updateMany({
      where: { productId: id, isCover: true },
      data: { isCover: false },
    });
    await tx.productImage.update({ where: { id: imageId }, data: { isCover: true } });
    await tx.product.update({ where: { id }, data: { updatedById: user.id } });
  });
  return ok({ imageId, isCover: true }, "封面已更新");
}

import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { deleteObject, CosNotConfiguredError } from "@/lib/cos";

export const dynamic = "force-dynamic";

/**
 * DELETE /api/v1/products/{id}/images/{imageId}
 * 先删 COS 对象再删元数据；COS 删除失败保留记录允许重试。
 * 删除封面时自动将排序最靠前的剩余图片提升为封面。
 */
export async function DELETE(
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
    select: { id: true, objectKey: true, isCover: true },
  });
  if (!image) return fail(BizErrorCode.NotFound, "图片不存在");

  try {
    await deleteObject(image.objectKey);
  } catch (e) {
    if (e instanceof CosNotConfiguredError) return fail(BizErrorCode.Internal, e.message);
    // 对象删除失败：保留元数据记录，允许稍后重试
    throw e;
  }

  await prisma.$transaction(async (tx) => {
    await tx.productImage.delete({ where: { id: imageId } });
    if (image.isCover) {
      const next = await tx.productImage.findFirst({
        where: { productId: id },
        orderBy: { sortOrder: "asc" },
        select: { id: true },
      });
      if (next) {
        await tx.productImage.update({ where: { id: next.id }, data: { isCover: true } });
      }
    }
    await tx.product.update({ where: { id }, data: { updatedById: user.id } });
  });
  return ok(null, "图片已删除");
}

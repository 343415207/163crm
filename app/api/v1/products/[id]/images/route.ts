import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireSpace } from "@/lib/auth/server";
import { SaveImageBody, ACCESS_URL_TTL } from "@/lib/schemas/product";
import { IMAGE_CONTENT_TYPES } from "@/lib/products/status";
import { spaceKeyPrefix } from "@/lib/cos";
import { headObject, presignGetUrl, CosNotConfiguredError } from "@/lib/cos";

export const dynamic = "force-dynamic";

/** 图片列表随商品详情返回；此处仅提供直传成功后的元数据保存。 */

/**
 * POST /api/v1/products/{id}/images —— 保存图片记录
 * 服务端 HEAD 对象核对存在性、大小与类型后入库；首张自动设为封面。
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, space, prisma, error } = await requireSpace();
  if (error) return error;

  const { id } = await ctx.params;
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!product) return fail(BizErrorCode.NotFound, "商品不存在");

  const parsed = SaveImageBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const { objectKey, sortOrder } = parsed.data;

  // 防御：对象键必须以「配置前缀+空间名」开头且不含路径穿越
  const base = spaceKeyPrefix(space.slug);
  if (!objectKey.startsWith(base) || objectKey.includes("..")) {
    return fail(BizErrorCode.ParamError, "对象键不合法");
  }

  const maxBytes = Number(process.env.MAX_UPLOAD_BYTES) || 10485760;
  let head: Awaited<ReturnType<typeof headObject>>;
  try {
    head = await headObject(objectKey);
  } catch (e) {
    if (e instanceof CosNotConfiguredError) return fail(BizErrorCode.Internal, e.message);
    throw e;
  }
  if (!head) {
    return fail(BizErrorCode.ParamError, "对象不存在，请先完成直传");
  }
  if (head.size <= 0 || head.size > maxBytes) {
    return fail(
      BizErrorCode.ParamError,
      `图片大小须在 1B ~ ${Math.round(maxBytes / 1024 / 1024)} MiB 之间（实际 ${head.size} 字节）`,
    );
  }
  if (head.contentType && !(IMAGE_CONTENT_TYPES as readonly string[]).includes(head.contentType)) {
    return fail(BizErrorCode.ParamError, `对象类型不合法：${head.contentType}`);
  }

  const image = await prisma.$transaction(async (tx) => {
    const count = await tx.productImage.count({ where: { productId: id } });
    const created = await tx.productImage.create({
      data: {
        productId: id,
        objectKey,
        originalName: null,
        mimeType: head!.contentType,
        sizeBytes: head!.size,
        sortOrder: sortOrder ?? count,
        isCover: count === 0,
      },
    });
    // 触碰商品活跃度
    await tx.product.update({ where: { id }, data: { updatedById: user!.id } });
    return created;
  });

  let url: string | null = null;
  try {
    url = await presignGetUrl(image.objectKey, ACCESS_URL_TTL);
  } catch (e) {
    if (!(e instanceof CosNotConfiguredError)) throw e;
  }

  return ok(
    {
      id: image.id,
      productId: image.productId,
      url,
      sortOrder: image.sortOrder,
      isCover: image.isCover,
    },
    "保存成功",
  );
}

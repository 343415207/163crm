import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { UploadUrlBody, UPLOAD_URL_TTL } from "@/lib/schemas/product";
import { IMAGE_CONTENT_TYPES, IMAGE_EXT_MAP } from "@/lib/products/status";
import { generateObjectKey, presignPutUrl, CosNotConfiguredError } from "@/lib/cos";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/products/{id}/images/upload-url
 * 签发 COS 预签名上传 URL；前端用 PUT 直传，文件不经过应用服务器。
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!product) return fail(BizErrorCode.NotFound, "商品不存在");

  const parsed = UploadUrlBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const { fileName, contentType } = parsed.data;

  const dot = fileName.lastIndexOf(".");
  const ext = dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : "";
  if (!IMAGE_EXT_MAP[ext]) {
    return fail(BizErrorCode.ParamError, "仅支持 JPEG、PNG 或 WebP 图片");
  }
  if (!(IMAGE_CONTENT_TYPES as readonly string[]).includes(contentType)) {
    return fail(BizErrorCode.ParamError, "Content-Type 须为 image/jpeg、image/png 或 image/webp");
  }

  try {
    const objectKey = generateObjectKey(fileName);
    const uploadUrl = await presignPutUrl(objectKey, contentType, UPLOAD_URL_TTL);
    return ok({
      objectKey,
      uploadUrl,
      expireAt: new Date(Date.now() + UPLOAD_URL_TTL * 1000).toISOString(),
    });
  } catch (e) {
    if (e instanceof CosNotConfiguredError) return fail(BizErrorCode.Internal, e.message);
    throw e;
  }
}

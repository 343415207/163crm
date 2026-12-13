import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { ProductStatusBody } from "@/lib/schemas/product";
import {
  canTransitionProduct,
  isValidProductStatus,
  PRODUCT_STATUS_LABELS,
} from "@/lib/products/status";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/products/{id}/status —— 状态变更（集中校验 + 触碰 updated_at）
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, status: true },
  });
  if (!product) return fail(BizErrorCode.NotFound, "商品不存在");

  const parsed = ProductStatusBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const next = parsed.data.status;
  if (!isValidProductStatus(next)) {
    return fail(BizErrorCode.ParamError, "商品状态不合法");
  }
  if (!canTransitionProduct(product.status as never, next)) {
    return fail(
      BizErrorCode.ParamError,
      `不允许从 ${PRODUCT_STATUS_LABELS[product.status as never]} 变更为 ${
        PRODUCT_STATUS_LABELS[next]
      }`,
    );
  }

  const updated = await prisma.product.update({
    where: { id },
    data: { status: next, updatedById: user.id },
    select: { id: true, status: true, updatedAt: true },
  });
  return ok(updated, "状态已更新");
}

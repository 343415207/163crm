import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { RecommendProductBody } from "@/lib/schemas/lead-product";
import { isPrismaError } from "@/lib/prisma-errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/leads/{id}/products —— 购买线索的推荐商品列表
 */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const lead = await prisma.lead.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");

  const rows = await prisma.leadProduct.findMany({
    where: { leadId: id },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          status: true,
          server: true,
          school: true,
          level: true,
          characterName: true,
          sellingPrice: true,
          deletedAt: true,
        },
      },
    },
  });

  return ok({
    items: rows.map((r) => ({
      id: r.id,
      productId: r.productId,
      status: r.status,
      feedback: r.feedback,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      product: r.product,
    })),
  });
}

/**
 * POST /api/v1/leads/{id}/products —— 添加推荐商品（仅购买线索）
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const lead = await prisma.lead.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, type: true },
  });
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");
  if (lead.type !== "PURCHASE") {
    return fail(BizErrorCode.ParamError, "仅购买线索可添加推荐商品");
  }

  const parsed = RecommendProductBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const { productId, feedback } = parsed.data;

  const product = await prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
    select: { id: true },
  });
  if (!product) return fail(BizErrorCode.NotFound, "商品不存在");

  try {
    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.leadProduct.create({
        data: {
          leadId: id,
          productId,
          status: "RECOMMENDED",
          feedback: feedback || null,
          createdById: user.id,
        },
      });
      await tx.lead.update({ where: { id }, data: { updatedById: user.id } });
      return row;
    });
    return ok(
      {
        id: created.id,
        leadId: created.leadId,
        productId: created.productId,
        status: created.status,
      },
      "已添加推荐",
    );
  } catch (e) {
    if (isPrismaError(e, "P2002")) {
      return fail(BizErrorCode.Conflict, "该商品已在本线索的推荐列表中");
    }
    throw e;
  }
}

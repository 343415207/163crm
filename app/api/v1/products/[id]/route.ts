import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireSpace } from "@/lib/auth/server";
import { ProductBody, toMoney } from "@/lib/schemas/product";
import { presignGetUrl, CosNotConfiguredError } from "@/lib/cos";

export const dynamic = "force-dynamic";

async function findProduct(prisma: import("@prisma/client").PrismaClient, id: string) {
  return prisma.product.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
}

/**
 * GET /api/v1/products/{id} —— 详情（图片按排序返回，URL 为预签名）
 */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { prisma, error } = await requireSpace();
  if (error) return error;

  const { id } = await ctx.params;
  if (!(await findProduct(prisma, id))) return fail(BizErrorCode.NotFound, "商品不存在");

  const p = await prisma.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
      sellerCustomer: { select: { id: true, name: true, phone: true, wechat: true } },
      sourceLead: { select: { id: true, title: true, type: true, status: true } },
    },
  });
  if (!p) return fail(BizErrorCode.NotFound, "商品不存在");

  const images = await Promise.all(
    p.images.map(async (img) => {
      let url: string | null = null;
      try {
        url = await presignGetUrl(img.objectKey);
      } catch (e) {
        if (!(e instanceof CosNotConfiguredError)) throw e;
      }
      return {
        id: img.id,
        objectKey: img.objectKey,
        originalName: img.originalName,
        mimeType: img.mimeType,
        sizeBytes: img.sizeBytes,
        sortOrder: img.sortOrder,
        isCover: img.isCover,
        url,
      };
    }),
  );

  return ok({
    id: p.id,
    type: p.type,
    name: p.name,
    game: p.game,
    server: p.server,
    school: p.school,
    level: p.level,
    characterName: p.characterName,
    accountNo: p.accountNo,
    status: p.status,
    sellingPrice: p.sellingPrice,
    dealPrice: p.dealPrice,
    remark: p.remark,
    sellerCustomer: p.sellerCustomer,
    sourceLead: p.sourceLead,
    images,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  });
}

/**
 * PATCH /api/v1/products/{id}
 */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, prisma, error } = await requireSpace();
  if (error) return error;

  const { id } = await ctx.params;
  if (!(await findProduct(prisma, id))) return fail(BizErrorCode.NotFound, "商品不存在");

  const parsed = ProductBody.partial().safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;

  if (b.sellerCustomerId) {
    const seller = await prisma.customer.findFirst({
      where: { id: b.sellerCustomerId, deletedAt: null },
      select: { id: true },
    });
    if (!seller) return fail(BizErrorCode.ParamError, "卖家客户不存在");
  }

  const data: Record<string, unknown> = { updatedById: user.id };
  if (b.name !== undefined) data.name = b.name;
  if (b.game !== undefined) data.game = b.game || "梦幻西游";
  if (b.server !== undefined) data.server = b.server || null;
  if (b.school !== undefined) data.school = b.school || null;
  if (b.level !== undefined) data.level = b.level;
  if (b.characterName !== undefined) data.characterName = b.characterName || null;
  if (b.accountNo !== undefined) data.accountNo = b.accountNo || null;
  if (b.sellingPrice !== undefined) data.sellingPrice = toMoney(b.sellingPrice);
  if (b.dealPrice !== undefined) data.dealPrice = toMoney(b.dealPrice);
  if (b.remark !== undefined) data.remark = b.remark || null;
  if (b.sellerCustomerId !== undefined) data.sellerCustomerId = b.sellerCustomerId;

  const updated = await prisma.product.update({
    where: { id },
    data,
    select: { id: true, name: true, status: true, updatedAt: true },
  });
  return ok(updated, "更新成功");
}

/**
 * DELETE /api/v1/products/{id} —— 软删除
 */
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, prisma, error } = await requireSpace();
  if (error) return error;

  const { id } = await ctx.params;
  if (!(await findProduct(prisma, id))) return fail(BizErrorCode.NotFound, "商品不存在");

  await prisma.product.update({
    where: { id },
    data: { deletedAt: new Date(), updatedById: user.id },
  });
  return ok(null, "已删除");
}

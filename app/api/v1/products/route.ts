import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { ProductBody, toMoney } from "@/lib/schemas/product";
import { isValidProductStatus } from "@/lib/products/status";
import { presignGetUrl, CosNotConfiguredError } from "@/lib/cos";

export const dynamic = "force-dynamic";

function orNull(v: string | undefined | null): string | null | undefined {
  if (v === undefined) return undefined;
  return v === "" ? null : v;
}

/**
 * GET /api/v1/products —— 分页筛选（q=名称/角色名/账号编号，server/school/status）
 * 返回封面预签名 URL（1 小时有效，COS 未配置时为 null）。
 */
export async function GET(request: Request) {
  const { error } = await requireUser();
  if (error) return error;

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || "";
  const server = url.searchParams.get("server")?.trim() || "";
  const school = url.searchParams.get("school")?.trim() || "";
  const status = url.searchParams.get("status")?.trim() || "";
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 20));

  if (status && !isValidProductStatus(status)) {
    return fail(BizErrorCode.ParamError, "商品状态不合法");
  }

  const where = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(server ? { server: { contains: server } } : {}),
    ...(school ? { school: { contains: school } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { characterName: { contains: q } },
            { accountNo: { contains: q } },
          ],
        }
      : {}),
  };

  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        images: {
          where: { isCover: true },
          select: { objectKey: true },
          take: 1,
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  const cosReady = rows.some((r) => r.images.length > 0);
  const items = await Promise.all(
    rows.map(async (r) => {
      let coverImageUrl: string | null = null;
      const coverKey = r.images[0]?.objectKey;
      if (coverKey) {
        try {
          coverImageUrl = await presignGetUrl(coverKey);
        } catch (e) {
          if (!(e instanceof CosNotConfiguredError)) throw e;
        }
      }
      return {
        id: r.id,
        type: r.type,
        name: r.name,
        game: r.game,
        server: r.server,
        school: r.school,
        level: r.level,
        characterName: r.characterName,
        accountNo: r.accountNo,
        status: r.status,
        sellingPrice: r.sellingPrice,
        coverImageUrl,
        updatedAt: r.updatedAt,
      };
    }),
  );

  return ok({ items, page, pageSize, total, cosReady });
}

/**
 * POST /api/v1/products —— 创建商品（MVP 固定 GAME_ACCOUNT）
 */
export async function POST(request: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  const parsed = ProductBody.safeParse(await request.json().catch(() => null));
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

  const created = await prisma.product.create({
    data: {
      type: "GAME_ACCOUNT",
      name: b.name,
      game: orNull(b.game) ?? "梦幻西游",
      server: orNull(b.server) ?? null,
      school: orNull(b.school) ?? null,
      level: b.level ?? null,
      characterName: orNull(b.characterName) ?? null,
      accountNo: orNull(b.accountNo) ?? null,
      status: "PENDING",
      sellingPrice: toMoney(b.sellingPrice),
      dealPrice: toMoney(b.dealPrice),
      remark: orNull(b.remark) ?? null,
      sellerCustomerId: b.sellerCustomerId ?? null,
      createdById: user.id,
      updatedById: user.id,
    },
    select: { id: true, name: true, status: true, game: true, server: true, school: true, level: true },
  });
  return ok(created, "创建成功");
}

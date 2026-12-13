import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { CustomerBody } from "@/lib/schemas/customer";

export const dynamic = "force-dynamic";

/** 空串统一转 null（可选字段传空表示清空语义由 PATCH 处理，创建时空即无） */
function normalize(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  return value === "" ? null : value;
}

/**
 * GET /api/v1/customers —— 分页 + 姓名/手机号/微信号关键词
 */
export async function GET(request: Request) {
  const { error } = await requireUser();
  if (error) return error;

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() || "";
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 20));

  const where = {
    deletedAt: null,
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { phone: { contains: q } },
            { wechat: { contains: q } },
          ],
        }
      : {}),
  };

  const [rows, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: { select: { leads: { where: { deletedAt: null } } } },
      },
    }),
    prisma.customer.count({ where }),
  ]);

  return ok({
    items: rows.map(({ _count, ...c }) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      wechat: c.wechat,
      source: c.source,
      tags: c.tags,
      leadCount: _count.leads,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
    page,
    pageSize,
    total,
  });
}

/**
 * POST /api/v1/customers —— 创建客户
 */
export async function POST(request: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  const parsed = CustomerBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;

  const created = await prisma.customer.create({
    data: {
      name: b.name,
      phone: normalize(b.phone) ?? null,
      wechat: normalize(b.wechat) ?? null,
      source: normalize(b.source) ?? null,
      tags: b.tags ?? [],
      remark: normalize(b.remark) ?? null,
      createdById: user.id,
      updatedById: user.id,
    },
    select: { id: true, name: true, phone: true, wechat: true, source: true, tags: true },
  });
  return ok(created, "创建成功");
}

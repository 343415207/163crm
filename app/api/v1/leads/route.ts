import { master } from "@/lib/db";
import { userNamesByIds } from "@/lib/users-lookup";
import { Prisma } from "@prisma/client";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireSpace } from "@/lib/auth/server";
import { LeadCreateBody } from "@/lib/schemas/lead";
import {
  isValidStatus,
  isValidInitialStatus,
  ACTIVE_STATUSES,
  type LeadType,
} from "@/lib/leads/status";
import { localDayRangeUtc } from "@/lib/time";

export const dynamic = "force-dynamic";

function orNull(v: string | undefined | null): string | null | undefined {
  if (v === undefined) return undefined;
  return v === "" ? null : v;
}

/**
 * GET /api/v1/leads —— 分页筛选
 * type / status / ownerId / customerId / due(today|overdue) / q(标题或客户关键词)
 * tzOffsetMinutes 用于 due 的"本地今天"换算（默认 0=UTC）
 */
export async function GET(request: Request) {
  const { prisma, error } = await requireSpace();
  if (error) return error;

  const url = new URL(request.url);
  const type = url.searchParams.get("type") || undefined;
  const status = url.searchParams.get("status") || undefined;
  const ownerId = url.searchParams.get("ownerId") || undefined;
  const customerId = url.searchParams.get("customerId") || undefined;
  const due = url.searchParams.get("due") || undefined;
  const q = url.searchParams.get("q")?.trim() || "";
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 20));
  const tzOffsetMinutes = Number(url.searchParams.get("tzOffsetMinutes")) || 0;

  if (type && !["PURCHASE", "SALE"].includes(type)) {
    return fail(BizErrorCode.ParamError, "线索类型不合法");
  }
  if (type && status && !isValidStatus(type as LeadType, status)) {
    return fail(BizErrorCode.ParamError, "状态与线索类型不匹配");
  }
  if (due && !["today", "overdue"].includes(due)) {
    return fail(BizErrorCode.ParamError, "due 仅支持 today 或 overdue");
  }

  const where: Prisma.LeadWhereInput = {
    deletedAt: null,
    ...(type ? { type } : {}),
    ...(status ? { status } : {}),
    ...(ownerId ? { ownerId } : {}),
    ...(customerId ? { customerId } : {}),
    ...(q
      ? {
          OR: [{ title: { contains: q } }, { customer: { name: { contains: q } } }],
        }
      : {}),
  };

  if (due) {
    // 待跟进仅统计进行中的线索
    where.status = { in: [...ACTIVE_STATUSES.PURCHASE, ...ACTIVE_STATUSES.SALE] };
    where.nextFollowUpAt = { not: null };
    const { startUtcMs, endUtcMs } = localDayRangeUtc(
      url.searchParams.get("date") || undefined,
      tzOffsetMinutes,
    );
    if (due === "today") {
      where.nextFollowUpAt = { gte: new Date(startUtcMs), lt: new Date(endUtcMs) };
    } else {
      where.nextFollowUpAt = { lt: new Date(startUtcMs) };
    }
  }

  const [rows, total] = await prisma.$transaction([
    prisma.lead.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        customer: { select: { id: true, name: true, phone: true, wechat: true } },
      },
    }),
    prisma.lead.count({ where }),
  ]);

  const nameMap = await userNamesByIds(rows.map((l) => l.ownerId));

  return ok({
    items: rows.map((l) => ({
      id: l.id,
      type: l.type,
      title: l.title,
      status: l.status,
      customerId: l.customerId,
      customerName: l.customer.name,
      ownerId: l.ownerId,
      ownerName: l.ownerId ? (nameMap.get(l.ownerId) ?? null) : null,
      nextFollowUpAt: l.nextFollowUpAt,
      updatedAt: l.updatedAt,
      createdAt: l.createdAt,
    })),
    page,
    pageSize,
    total,
  });
}

/**
 * POST /api/v1/leads —— 创建线索
 */
export async function POST(request: Request) {
  const { user, space, prisma, error } = await requireSpace();
  if (error) return error;

  const parsed = LeadCreateBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;

  const customer = await prisma.customer.findFirst({
    where: { id: b.customerId, deletedAt: null },
    select: { id: true },
  });
  if (!customer) {
    return fail(BizErrorCode.NotFound, "客户不存在");
  }

  const status = b.status || "NEW";
  if (!isValidStatus(b.type, status)) {
    return fail(BizErrorCode.ParamError, "状态与线索类型不匹配");
  }
  if (!isValidInitialStatus(b.type, status)) {
    return fail(BizErrorCode.ParamError, "初始状态必须为进行中的状态");
  }

  if (b.ownerId) {
    const owner = await master.spaceMember.findFirst({
      where: { spaceId: space.id, userId: b.ownerId, user: { status: "ACTIVE" } },
      select: { id: true },
    });
    if (!owner) {
      return fail(BizErrorCode.ParamError, "负责人须为空间内启用成员");
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.create({
      data: {
        customerId: b.customerId,
        type: b.type,
        title: b.title,
        // 售卖线索忽略购买意向字段
        purchaseIntention: b.type === "PURCHASE" ? orNull(b.purchaseIntention) ?? null : null,
        status,
        ownerId: b.ownerId ?? null,
        remark: orNull(b.remark) ?? null,
        nextFollowUpAt: b.nextFollowUpAt ? new Date(b.nextFollowUpAt) : null,
        createdById: user.id,
        updatedById: user.id,
      },
      select: {
        id: true,
        customerId: true,
        type: true,
        title: true,
        purchaseIntention: true,
        status: true,
        ownerId: true,
        nextFollowUpAt: true,
      },
    });
    // 初始状态日志
    await tx.leadStatusLog.create({
      data: { leadId: lead.id, fromStatus: null, toStatus: status, createdById: user.id },
    });
    return lead;
  });
  return ok(created, "创建成功");
}

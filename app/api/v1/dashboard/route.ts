import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { ACTIVE_STATUSES } from "@/lib/leads/status";
import { localDayRangeUtc } from "@/lib/time";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/dashboard —— 工作台汇总
 * ?date=YYYY-MM-DD&tzOffsetMinutes=n（date 缺省为客户端本地今天）
 */
export async function GET(request: Request) {
  const { error } = await requireUser();
  if (error) return error;

  const url = new URL(request.url);
  const tzOffsetMinutes = Number(url.searchParams.get("tzOffsetMinutes")) || 0;
  const date = url.searchParams.get("date") || undefined;
  const { startUtcMs, endUtcMs } = localDayRangeUtc(date, tzOffsetMinutes);

  const activeStatuses = [...ACTIVE_STATUSES.PURCHASE, ...ACTIVE_STATUSES.SALE];
  const [today, overdue, activePurchase, activeSale, recentLeads, productCounts, leadGroups] = await Promise.all([
    prisma.lead.count({
      where: {
        deletedAt: null,
        status: { in: activeStatuses },
        nextFollowUpAt: { gte: new Date(startUtcMs), lt: new Date(endUtcMs) },
      },
    }),
    prisma.lead.count({
      where: {
        deletedAt: null,
        status: { in: activeStatuses },
        nextFollowUpAt: { lt: new Date(startUtcMs) },
      },
    }),
    prisma.lead.count({
      where: { deletedAt: null, type: "PURCHASE", status: { in: [...ACTIVE_STATUSES.PURCHASE] } },
    }),
    prisma.lead.count({
      where: { deletedAt: null, type: "SALE", status: { in: [...ACTIVE_STATUSES.SALE] } },
    }),
    prisma.lead.findMany({
      where: { deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        type: true,
        title: true,
        status: true,
        nextFollowUpAt: true,
        updatedAt: true,
        customer: { select: { name: true } },
      },
    }),
    prisma.product.groupBy({
      by: ["status"],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
    prisma.lead.groupBy({
      by: ["type", "status"],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
  ]);

  const productCountMap: Record<string, number> = {
    PENDING: 0,
    FOR_SALE: 0,
    RESERVED: 0,
    SOLD: 0,
    OFF_SHELF: 0,
  };
  for (const g of productCounts) {
    productCountMap[g.status] = g._count._all;
  }

  // 线索状态分布（按类型，未出现的状态补 0）
  const leadStatusCounts: Record<string, Record<string, number>> = { PURCHASE: {}, SALE: {} };
  for (const g of leadGroups) {
    leadStatusCounts[g.type][g.status] = g._count._all;
  }

  return ok({
    date: date ?? null,
    followUps: { today, overdue },
    activeLeads: { PURCHASE: activePurchase, SALE: activeSale },
    leadStatusCounts,
    recentLeads: recentLeads.map((l) => ({
      id: l.id,
      type: l.type,
      title: l.title,
      status: l.status,
      customerName: l.customer.name,
      nextFollowUpAt: l.nextFollowUpAt,
      updatedAt: l.updatedAt,
    })),
    productCounts: productCountMap,
  });
}

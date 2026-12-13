import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireSpace, type SpaceGuarded } from "@/lib/auth/server";
import { LeadUpdateBody } from "@/lib/schemas/lead";
import { master } from "@/lib/db";
import { userNamesByIds } from "@/lib/users-lookup";
import type { PrismaClient } from "@prisma/client";

export const dynamic = "force-dynamic";

async function findLead(prisma: PrismaClient, id: string) {
  return prisma.lead.findFirst({
    where: { id, deletedAt: null },
  });
}

/** 负责人须为该空间的启用成员（主库校验） */
async function assertOwnerMember(g: SpaceGuarded & { error: null }, ownerId: string) {
  const m = await master.spaceMember.findFirst({
    where: {
      spaceId: g.space.id,
      userId: ownerId,
      user: { status: "ACTIVE" },
    },
    select: { id: true },
  });
  return !!m;
}

/**
 * GET /api/v1/leads/{id} —— 详情（含客户、负责人、状态日志）
 */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSpace();
  if (g.error) return g.error;
  const { prisma } = g;

  const { id } = await ctx.params;
  const lead = await findLead(prisma, id);
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");

  const detail = await prisma.lead.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true, phone: true, wechat: true } },
      sourceProduct: { select: { id: true, name: true, status: true } },
      statusLogs: { orderBy: { createdAt: "desc" } },
      _count: { select: { followUps: true, leadProducts: true } },
    },
  });
  if (!detail) return fail(BizErrorCode.NotFound, "线索不存在");

  const nameMap = await userNamesByIds([
    detail.ownerId,
    ...detail.statusLogs.map((s) => s.createdById),
  ]);

  return ok({
    ...detail,
    owner: detail.ownerId
      ? { id: detail.ownerId, displayName: nameMap.get(detail.ownerId) ?? null }
      : null,
    statusLogs: detail.statusLogs.map((s) => ({
      id: s.id,
      fromStatus: s.fromStatus,
      toStatus: s.toStatus,
      createdAt: s.createdAt,
      createdBy: { displayName: s.createdById ? (nameMap.get(s.createdById) ?? null) : null },
    })),
  });
}

/**
 * PATCH /api/v1/leads/{id} —— 更新基础字段
 * 售卖线索忽略 purchaseIntention；状态流转请走 /status 子资源。
 */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSpace();
  if (g.error) return g.error;
  const { user, prisma } = g;

  const { id } = await ctx.params;
  const lead = await findLead(prisma, id);
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");

  const parsed = LeadUpdateBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;

  if (b.ownerId && !(await assertOwnerMember(g, b.ownerId))) {
    return fail(BizErrorCode.ParamError, "负责人须为空间内启用成员");
  }

  const data: Record<string, unknown> = { updatedById: user.id };
  if (b.title !== undefined) data.title = b.title;
  if (b.purchaseIntention !== undefined && lead.type === "PURCHASE") {
    data.purchaseIntention = b.purchaseIntention;
  }
  if (b.ownerId !== undefined) data.ownerId = b.ownerId;
  if (b.nextFollowUpAt !== undefined) {
    data.nextFollowUpAt = b.nextFollowUpAt === null ? null : new Date(b.nextFollowUpAt);
  }
  if (b.remark !== undefined) data.remark = b.remark;

  const updated = await prisma.lead.update({
    where: { id },
    data,
    select: {
      id: true,
      title: true,
      purchaseIntention: true,
      ownerId: true,
      nextFollowUpAt: true,
      remark: true,
      updatedAt: true,
    },
  });
  return ok(updated, "更新成功");
}

/**
 * DELETE /api/v1/leads/{id} —— 软删除
 */
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSpace();
  if (g.error) return g.error;
  const { user, prisma } = g;

  const { id } = await ctx.params;
  const lead = await findLead(prisma, id);
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");

  await prisma.lead.update({
    where: { id },
    data: { deletedAt: new Date(), updatedById: user.id },
  });
  return ok(null, "已删除");
}

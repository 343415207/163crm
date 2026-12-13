import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireSpace } from "@/lib/auth/server";
import { FollowUpCreateBody } from "@/lib/schemas/lead";
import { canTransition, STATUS_LABELS, type LeadType } from "@/lib/leads/status";
import { userNamesByIds } from "@/lib/users-lookup";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/leads/{id}/follow-ups —— 跟进时间线（按时间倒序）
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { prisma, error } = await requireSpace();
  if (error) return error;

  const { id } = await ctx.params;
  const lead = await prisma.lead.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");

  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 50));

  const [rows, total] = await prisma.$transaction([
    prisma.leadFollowUp.findMany({
      where: { leadId: id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.leadFollowUp.count({ where: { leadId: id } }),
  ]);

  // 记录人姓名经主库解析
  const nameMap = await userNamesByIds(rows.map((f) => f.createdById));

  return ok({
    items: rows.map((f) => ({
      id: f.id,
      leadId: f.leadId,
      contactType: f.contactType,
      content: f.content,
      customerFeedback: f.customerFeedback,
      nextFollowUpAt: f.nextFollowUpAt,
      createdByName: nameMap.get(f.createdById) ?? "—",
      createdAt: f.createdAt,
    })),
    page,
    pageSize,
    total,
  });
}

/**
 * POST /api/v1/leads/{id}/follow-ups —— 追加跟进
 * 跟进记录与线索 next_follow_up_at 更新在同一事务提交：
 * 传值=设置新时间；传 null=清空；缺省=保持不变。
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, prisma, error } = await requireSpace();
  if (error) return error;

  const { id } = await ctx.params;
  const lead = await prisma.lead.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, nextFollowUpAt: true, type: true, status: true },
  });
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");

  const parsed = FollowUpCreateBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const b = parsed.data;

  // 可选：同步流转线索状态（按状态机校验）
  let nextStatus: string | null = null;
  if (b.leadStatus) {
    if (b.leadStatus === lead.status) {
      return fail(BizErrorCode.ParamError, "线索已处于该状态");
    }
    if (!canTransition(lead.type as LeadType, lead.status, b.leadStatus)) {
      return fail(BizErrorCode.ParamError, `不允许流转为 ${STATUS_LABELS[b.leadStatus] ?? b.leadStatus}`);
    }
    nextStatus = b.leadStatus;
  }

  // 解析下次跟进时间语义
  let resolved: Date | null = lead.nextFollowUpAt;
  if ("nextFollowUpAt" in parsed.data) {
    resolved = b.nextFollowUpAt === null || b.nextFollowUpAt === undefined
      ? null
      : new Date(b.nextFollowUpAt);
  }

  const created = await prisma.$transaction(async (tx) => {
    const fu = await tx.leadFollowUp.create({
      data: {
        leadId: id,
        contactType: b.contactType,
        content: b.content,
        customerFeedback: b.customerFeedback || null,
        nextFollowUpAt: resolved,
        createdById: user.id,
      },
    });
    // 同事务更新线索计划时间与可选状态；写回同值以保证 updatedAt 活跃度刷新
    await tx.lead.update({
      where: { id },
      data: {
        nextFollowUpAt: resolved,
        ...(nextStatus ? { status: nextStatus } : {}),
        updatedById: user.id,
      },
    });
    if (nextStatus) {
      await tx.leadStatusLog.create({
        data: { leadId: id, fromStatus: lead.status, toStatus: nextStatus, createdById: user.id },
      });
    }
    return fu;
  });

  return ok(
    {
      id: created.id,
      leadId: created.leadId,
      contactType: created.contactType,
      nextFollowUpAt: created.nextFollowUpAt,
      createdAt: created.createdAt,
    },
    "跟进已记录",
  );
}

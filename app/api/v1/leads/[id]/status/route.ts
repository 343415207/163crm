import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { LeadStatusBody } from "@/lib/schemas/lead";
import { canTransition, isValidStatus, STATUS_LABELS, type LeadType } from "@/lib/leads/status";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/leads/{id}/status —— 状态变更（服务层状态机集中校验）
 */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await ctx.params;
  const lead = await prisma.lead.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, type: true, status: true },
  });
  if (!lead) return fail(BizErrorCode.NotFound, "线索不存在");

  const parsed = LeadStatusBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const { status: next } = parsed.data;
  const type = lead.type as LeadType;

  if (!isValidStatus(type, next)) {
    return fail(BizErrorCode.ParamError, "状态与线索类型不匹配");
  }
  if (next === lead.status) {
    return fail(BizErrorCode.ParamError, "线索已处于该状态");
  }
  if (!canTransition(type, lead.status, next)) {
    return fail(
      BizErrorCode.ParamError,
      `不允许从 ${STATUS_LABELS[lead.status] ?? lead.status} 变更为 ${
        STATUS_LABELS[next] ?? next
      }（关闭状态仅可重新打开为进行中状态）`,
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.lead.update({
      where: { id },
      data: { status: next, updatedById: user.id },
      select: { id: true, type: true, status: true, updatedAt: true },
    });
    // lead 为事务外查询的原始记录，fromStatus 取流转前状态
    await tx.leadStatusLog.create({
      data: {
        leadId: id,
        fromStatus: lead.status,
        toStatus: next,
        createdById: user.id,
      },
    });
    return row;
  });
  return ok(updated, "状态已更新");
}

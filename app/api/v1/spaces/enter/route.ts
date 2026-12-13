import { z } from "zod";
import { master } from "@/lib/db";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser } from "@/lib/auth/server";
import { setSessionCookie } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const EnterBody = z.object({ spaceId: z.string().uuid("空间 ID 格式错误") });

/**
 * POST /api/v1/spaces/enter —— 切换/进入空间（成员或超管），写入会话
 */
export async function POST(request: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  const parsed = EnterBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }

  if (!user.isSuperAdmin) {
    const member = await master.spaceMember.findFirst({
      where: { spaceId: parsed.data.spaceId, userId: user.id },
      select: { id: true },
    });
    if (!member) return fail(BizErrorCode.Forbidden, "无该空间访问权限");
  }

  const space = await master.space.findUnique({
    where: { id: parsed.data.spaceId },
    select: { id: true, slug: true, name: true },
  });
  if (!space) return fail(BizErrorCode.NotFound, "空间不存在");

  await setSessionCookie({ userId: user.id, spaceId: space.id });
  return ok({ space }, `已进入「${space.name}」`);
}

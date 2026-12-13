import { z } from "zod";
import { master } from "@/lib/db";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser, mySpaces } from "@/lib/auth/server";
import { initSpaceDatabase } from "@/lib/auth/bootstrap";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/spaces —— 我的空间列表（超管返回全部），带成员数
 */
export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const spaces = await mySpaces(user.id, user.isSuperAdmin);
  const ids = spaces.map((s) => s.id);
  const counts = ids.length
    ? await master.spaceMember.groupBy({
        by: ["spaceId"],
        where: { spaceId: { in: ids } },
        _count: { _all: true },
      })
    : [];
  const countMap = new Map(counts.map((c) => [c.spaceId, c._count._all]));

  return ok({
    items: spaces.map((s) => ({ ...s, memberCount: countMap.get(s.id) ?? 0 })),
  });
}

const CreateSpaceBody = z.object({
  name: z.string().trim().min(1, "空间名称不能为空").max(100),
  slug: z
    .string()
    .trim()
    .min(2, "标识至少 2 个字符")
    .max(32)
    .regex(/^[a-z0-9-]+$/, "标识仅限小写字母/数字/中划线（用作数据库名与图片前缀）"),
});

/**
 * POST /api/v1/spaces —— 创建空间（仅超管）：建库 + 建表 + 挂 OWNER
 */
export async function POST(request: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  if (!user.isSuperAdmin) {
    return fail(BizErrorCode.Forbidden, "仅平台管理员可创建空间");
  }

  const parsed = CreateSpaceBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const { name, slug } = parsed.data;

  const exists = await master.space.findUnique({ where: { slug }, select: { id: true } });
  if (exists) return fail(BizErrorCode.Conflict, "空间标识已存在");

  await initSpaceDatabase(slug);
  const space = await master.space.create({ data: { slug, name }, select: { id: true, slug: true, name: true } });
  await master.spaceMember.create({
    data: { spaceId: space.id, userId: user.id, role: "OWNER" },
  });
  return ok(space, "空间已创建");
}

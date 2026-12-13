import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isPrismaError } from "@/lib/prisma-errors";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { requireUser, requireAdmin } from "@/lib/auth/server";
import { hashPassword } from "@/lib/auth/password";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/users
 * ADMIN：分页用户列表；OPERATOR：仅返回自身简要资料（设计约定）。
 */
export async function GET(request: Request) {
  const { user, error } = await requireUser();
  if (error) return error;

  if (user.role !== "ADMIN") {
    return ok({ items: [user], page: 1, pageSize: 1, total: 1 });
  }

  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 20));

  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.user.count(),
  ]);

  return ok({ items, page, pageSize, total });
}

const CreateUserBody = z.object({
  username: z
    .string()
    .min(3, "用户名至少 3 个字符")
    .max(64)
    .regex(/^[a-zA-Z0-9_]+$/, "用户名仅限字母、数字和下划线"),
  password: z.string().min(8, "密码至少 8 位").max(128),
  displayName: z.string().min(1).max(100),
  role: z.enum(["ADMIN", "OPERATOR"]),
});

/**
 * POST /api/v1/users —— 仅 ADMIN
 */
export async function POST(request: Request) {
  const { error } = await requireAdmin();
  if (error) return error;

  const parsed = CreateUserBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, parsed.error.issues[0]?.message ?? "参数错误");
  }
  const { username, password, displayName, role } = parsed.data;

  const passwordHash = await hashPassword(password);
  try {
    const created = await prisma.user.create({
      data: { username, passwordHash, displayName, role, status: "ACTIVE" },
      select: { id: true, username: true, displayName: true, role: true, status: true },
    });
    return ok(created, "创建成功");
  } catch (e) {
    if (isPrismaError(e, "P2002")) {
      return fail(BizErrorCode.Conflict, "用户名已存在");
    }
    throw e;
  }
}

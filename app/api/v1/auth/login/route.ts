import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { verifyPassword, dummyVerify } from "@/lib/auth/password";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { ensureInitialAdmin } from "@/lib/auth/bootstrap";

export const dynamic = "force-dynamic";

const LoginBody = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const parsed = LoginBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(BizErrorCode.ParamError, "用户名和密码不能为空");
  }
  const { username, password } = parsed.data;

  // 首启管理员（幂等）
  await ensureInitialAdmin();

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    await dummyVerify();
    return fail(BizErrorCode.BadCredentials, "用户名或密码错误");
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    return fail(BizErrorCode.BadCredentials, "用户名或密码错误");
  }

  if (user.status !== "ACTIVE") {
    return fail(BizErrorCode.AccountDisabled, "账号已停用，请联系管理员");
  }

  const token = await createSessionToken(user.id);
  await setSessionCookie(token);

  return ok({
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    },
  });
}

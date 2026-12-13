import { z } from "zod";
import { master } from "@/lib/db";
import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { verifyPassword, dummyVerify } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { ensureBootstrap } from "@/lib/auth/bootstrap";
import { mySpaces } from "@/lib/auth/server";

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

  await ensureBootstrap();

  const user = await master.user.findUnique({ where: { username } });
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

  const spaces = await mySpaces(user.id, user.isSuperAdmin);
  if (spaces.length === 0) {
    return fail(BizErrorCode.AccountDisabled, "账号未加入任何空间，请联系管理员");
  }

  const summary = {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    isSuperAdmin: user.isSuperAdmin,
  };

  // 单空间直进；多空间先不带空间，前端引导 /spaces 选择
  const first = spaces[0];
  if (spaces.length === 1) {
    await setSessionCookie({ userId: user.id, spaceId: first.id });
    return ok({ user: summary, space: first, spaces });
  }
  await setSessionCookie({ userId: user.id, spaceId: null });
  return ok({ user: summary, space: null, spaces });
}

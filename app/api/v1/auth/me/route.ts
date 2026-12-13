import { ok, fail, BizErrorCode } from "@/lib/api/http";
import { getCurrentUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return fail(BizErrorCode.Unauthorized, "未登录或会话已过期");
  }
  return ok({ user });
}

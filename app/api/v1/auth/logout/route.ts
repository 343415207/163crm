import { ok } from "@/lib/api/http";
import { clearSessionCookie } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST() {
  await clearSessionCookie();
  return ok(null, "已退出登录");
}

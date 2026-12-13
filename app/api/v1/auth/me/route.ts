import { cookies } from "next/headers";
import { ok } from "@/lib/api/http";
import { requireUser, mySpaces } from "@/lib/auth/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const spaces = await mySpaces(user.id, user.isSuperAdmin);
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;
  const space = spaces.find((s) => s.id === session?.spaceId) ?? null;

  return ok({ user, space, spaces });
}

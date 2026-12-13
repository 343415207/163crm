import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

/**
 * 服务端会话：JWT（HS256，SESSION_SECRET 签名）置于 HttpOnly Cookie。
 * 载荷含 userId 与当前空间 spaceId（多空间用户经 /spaces 选择后写入）。
 */

export const SESSION_COOKIE = "163crm_session";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 天

export interface SessionPayload {
  userId: string;
  spaceId: string | null;
}

function sessionSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET 未设置或过短（至少 16 字符）");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ sub: payload.userId, space: payload.spaceId ?? undefined })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(sessionSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, sessionSecret());
    if (typeof payload.sub !== "string") return null;
    return { userId: payload.sub, spaceId: (payload.space as string | undefined) ?? null };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, cookieOptions(SESSION_TTL_SECONDS));
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", cookieOptions(0));
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    // 仅在显式要求 HTTPS 时开启（本地 http 部署会丢弃 Secure Cookie）
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge,
  };
}

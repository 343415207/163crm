import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * 应用健康检查：进程存活 + 数据库 readiness。
 * 数据库不可达时返回 503，供 Docker 健康检查与监控判定。
 */
export async function GET() {
  let db = "ok";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    db = "error";
  }

  const healthy = db === "ok";
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      db,
      time: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 },
  );
}

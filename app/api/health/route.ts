import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * 应用存活检查。
 * 数据库 readiness 在 T002 引入 Prisma 后并入本端点。
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    time: new Date().toISOString(),
  });
}

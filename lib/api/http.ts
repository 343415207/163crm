import { NextResponse } from "next/server";

/**
 * 统一响应封装：{ code, message, data }
 * code 为 0 表示成功；非 0 为稳定业务错误码（见 lib/api/errors.ts）。
 */

export interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T | null;
}

export function ok<T>(data: T, message = "success"): NextResponse<ApiEnvelope<T>> {
  return NextResponse.json({ code: 0, message, data });
}

/** 业务错误码（稳定值，前端据此提示，不返回堆栈） */
export const BizErrorCode = {
  ParamError: 40001,
  NotFound: 40002,
  Unauthorized: 40101,
  BadCredentials: 40102,
  AccountDisabled: 40302,
  Forbidden: 40301,
  Conflict: 40901,
  Internal: 50001,
} as const;

/** 业务错误码 → HTTP 状态码 */
function httpStatus(code: number): number {
  if (code === 0) return 200;
  const prefix = Math.floor(code / 100);
  if (prefix === 400 || prefix === 401 || prefix === 403 || prefix === 409) return prefix;
  return 500;
}

export function fail(code: number, message: string): NextResponse<ApiEnvelope<null>> {
  return NextResponse.json(
    { code, message, data: null },
    { status: httpStatus(code) },
  );
}

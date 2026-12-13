"use client";

/**
 * 前端 API 客户端：统一 envelope 解析与错误抛出
 */

export class ApiError extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: init?.body ? { "Content-Type": "application/json", ...init?.headers } : init?.headers,
    ...init,
  });
  if (res.status === 401 && !path.includes("/auth/") && !path.includes("/spaces/enter")) {
    // 会话过期 → 登录页；缺空间上下文 → 空间选择页
    const json0 = (await res.clone().json().catch(() => null)) as { code?: number } | null;
    if (typeof window !== "undefined") {
      window.location.href = json0?.code === 40103 ? "/spaces" : "/login";
    }
    throw new ApiError(json0?.code ?? 40101, json0?.code === 40103 ? "请先选择空间" : "未登录或会话已过期");
  }
  const json = (await res.json().catch(() => null)) as
    | { code: number; message: string; data: T | null }
    | null;
  if (!json) throw new ApiError(-1, "响应格式错误");
  if (json.code !== 0) throw new ApiError(json.code, json.message);
  return json.data as T;
}

export const apiGet = <T>(path: string) => request<T>(path);
export const apiPost = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
export const apiPut = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "PUT", body: body === undefined ? undefined : JSON.stringify(body) });
export const apiPatch = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "PATCH", body: body === undefined ? undefined : JSON.stringify(body) });
export const apiDelete = <T>(path: string) => request<T>(path, { method: "DELETE" });

/** 浏览器时区偏移（分钟），供 due/dashboard 的本地今天换算 */
export const tzOffset = () => -new Date().getTimezoneOffset();

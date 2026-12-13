/**
 * 时区工具：服务端统一 UTC 存储，按客户端时区计算"本地今天"的 UTC 区间。
 *
 * tzOffsetMinutes 语义与 JS Date.getTimezoneOffset() 一致：
 * UTC+8（北京）返回 -480。本地时间 = UTC 时间 - tzOffsetMinutes。
 */

const MINUTE = 60_000;
const DAY_MS = 86_400_000;

export interface DayRange {
  /** 本地当日 00:00 对应的 UTC 时间戳（毫秒） */
  startUtcMs: number;
  /** 本地次日 00:00 对应的 UTC 时间戳（毫秒） */
  endUtcMs: number;
}

export function localDayRangeUtc(
  /** 本地日期 YYYY-MM-DD；缺省为本地今天 */
  dateStr: string | undefined,
  tzOffsetMinutes: number,
  nowMs: number = Date.now(),
): DayRange {
  const offsetMs = tzOffsetMinutes * MINUTE;
  if (dateStr) {
    // 以本地零点为基准：把 YYYY-MM-DD 视作本地墙上时间，再换算回 UTC
    const [y, m, d] = dateStr.split("-").map(Number);
    // Date.UTC 得到把该墙上时间当 UTC 的毫秒数，再叠加时差偏移
    const wallAsUtc = Date.UTC(y, (m ?? 1) - 1, d ?? 1);
    const startUtcMs = wallAsUtc + offsetMs;
    return { startUtcMs, endUtcMs: startUtcMs + DAY_MS };
  }
  const localMs = nowMs - offsetMs;
  const localDayStart = Math.floor(localMs / DAY_MS) * DAY_MS;
  const startUtcMs = localDayStart + offsetMs;
  return { startUtcMs, endUtcMs: startUtcMs + DAY_MS };
}

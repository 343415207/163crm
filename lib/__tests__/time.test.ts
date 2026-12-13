import { describe, expect, it } from "vitest";
import { localDayRangeUtc } from "@/lib/time";

describe("localDayRangeUtc", () => {
  // 固定基准：2026-12-12T16:30:00Z（北京 2026-12-13 00:30）
  const NOW = Date.UTC(2026, 11, 12, 16, 30, 0);

  it("北京时区（tzOffset=-480）：本地今天", () => {
    const { startUtcMs, endUtcMs } = localDayRangeUtc(undefined, -480, NOW);
    // 北京 2026-12-13 00:00 = UTC 2026-12-12T16:00:00Z
    expect(startUtcMs).toBe(Date.UTC(2026, 11, 12, 16, 0, 0));
    expect(endUtcMs - startUtcMs).toBe(86400_000);
  });

  it("UTC（tzOffset=0）", () => {
    const { startUtcMs } = localDayRangeUtc(undefined, 0, NOW);
    expect(startUtcMs).toBe(Date.UTC(2026, 11, 12, 0, 0, 0));
  });

  it("纽约时区（tzOffset=300）", () => {
    const { startUtcMs } = localDayRangeUtc(undefined, 300, NOW);
    // 纽约 2026-12-12 00:00（EST, UTC-5）= UTC 05:00
    expect(startUtcMs).toBe(Date.UTC(2026, 11, 12, 5, 0, 0));
  });

  it("指定日期字符串（北京）", () => {
    const { startUtcMs } = localDayRangeUtc("2026-12-01", -480);
    expect(startUtcMs).toBe(Date.UTC(2026, 10, 30, 16, 0, 0));
  });

  it("今日到期与逾期的边界语义", () => {
    const { startUtcMs, endUtcMs } = localDayRangeUtc(undefined, -480, NOW);
    const today = Date.UTC(2026, 11, 12, 16, 0, 0);
    const overdue = Date.UTC(2026, 11, 12, 15, 59, 59);
    const tomorrow = endUtcMs;
    expect(today >= startUtcMs && today < endUtcMs).toBe(true); // 今天 → today
    expect(overdue < startUtcMs).toBe(true); // 昨天以前 → overdue
    expect(tomorrow >= endUtcMs).toBe(true); // 明天 → 都不算
  });
});

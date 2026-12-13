import { describe, expect, it } from "vitest";
import {
  canTransition,
  isValidInitialStatus,
  isValidStatus,
} from "@/lib/leads/status";
import {
  canTransitionProduct,
  INITIAL_STATUSES,
  isValidProductStatus,
} from "@/lib/products/status";

describe("线索状态机", () => {
  it("类型内合法状态", () => {
    expect(isValidStatus("PURCHASE", "RECOMMENDING")).toBe(true);
    expect(isValidStatus("SALE", "RECOMMENDING")).toBe(false);
    expect(isValidStatus("SALE", "COLLECTING_INFO")).toBe(true);
    expect(isValidStatus("PURCHASE", "ACQUIRED")).toBe(false);
  });

  it("初始状态仅限进行中", () => {
    expect(isValidInitialStatus("PURCHASE", "NEW")).toBe(true);
    expect(isValidInitialStatus("PURCHASE", "DISCUSSING")).toBe(true);
    expect(isValidInitialStatus("PURCHASE", "LOST")).toBe(false);
    expect(isValidInitialStatus("SALE", "ACQUIRED")).toBe(false);
  });

  it("进行中可互转", () => {
    expect(canTransition("PURCHASE", "NEW", "NEGOTIATING")).toBe(true);
    expect(canTransition("PURCHASE", "NEGOTIATING", "DISCUSSING")).toBe(true);
    expect(canTransition("SALE", "NEW", "ACQUIRED")).toBe(true);
  });

  it("关闭态仅可重开为进行中", () => {
    expect(canTransition("PURCHASE", "WON", "DISCUSSING")).toBe(true);
    expect(canTransition("PURCHASE", "WON", "PAUSED")).toBe(false);
    expect(canTransition("PURCHASE", "WON", "LOST")).toBe(false);
    expect(canTransition("SALE", "PAUSED", "COLLECTING_INFO")).toBe(true);
    expect(canTransition("SALE", "LOST", "ACQUIRED")).toBe(false);
  });

  it("跨类型状态不可流转", () => {
    expect(canTransition("PURCHASE", "NEW", "COLLECTING_INFO")).toBe(false);
    expect(canTransition("SALE", "NEW", "RECOMMENDING")).toBe(false);
  });
});

describe("商品状态机", () => {
  it("主链路", () => {
    expect(canTransitionProduct("PENDING", "FOR_SALE")).toBe(true);
    expect(canTransitionProduct("FOR_SALE", "RESERVED")).toBe(true);
    expect(canTransitionProduct("RESERVED", "SOLD")).toBe(true);
  });

  it("下架与重新上架", () => {
    expect(canTransitionProduct("FOR_SALE", "OFF_SHELF")).toBe(true);
    expect(canTransitionProduct("RESERVED", "OFF_SHELF")).toBe(true);
    expect(canTransitionProduct("OFF_SHELF", "FOR_SALE")).toBe(true);
  });

  it("终态与非法流转", () => {
    expect(canTransitionProduct("SOLD", "OFF_SHELF")).toBe(false);
    expect(canTransitionProduct("SOLD", "FOR_SALE")).toBe(false);
    expect(canTransitionProduct("PENDING", "SOLD")).toBe(false);
  });

  it("初始状态", () => {
    expect(INITIAL_STATUSES.includes("PENDING")).toBe(true);
    expect(INITIAL_STATUSES.includes("FOR_SALE")).toBe(true);
    expect(INITIAL_STATUSES.includes("SOLD" as never)).toBe(false);
    expect(isValidProductStatus("FAKE")).toBe(false);
  });
});

/**
 * 线索状态机（design §4.3）
 *
 * 购买：NEW → DISCUSSING → RECOMMENDING → NEGOTIATING → WON；未成交可转 PAUSED / LOST
 * 售卖：NEW → COLLECTING_INFO → DISCUSSING → ACQUIRED；可转 PAUSED / LOST
 * 关闭状态（WON/ACQUIRED/PAUSED/LOST）可重新打开为对应类型的业务阶段。
 *
 * 流转规则（服务层集中校验）：
 *  - 进行中 → 本类型任意状态
 *  - 已关闭 → 仅可重新打开为进行中状态（不允许关闭态之间互转）
 */

export const LEAD_TYPES = ["PURCHASE", "SALE"] as const;
export type LeadType = (typeof LEAD_TYPES)[number];

export const PURCHASE_STATUSES = [
  "NEW",
  "DISCUSSING",
  "RECOMMENDING",
  "NEGOTIATING",
  "WON",
  "PAUSED",
  "LOST",
] as const;

export const SALE_STATUSES = [
  "NEW",
  "COLLECTING_INFO",
  "DISCUSSING",
  "ACQUIRED",
  "PAUSED",
  "LOST",
] as const;

export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];
export type SaleStatus = (typeof SALE_STATUSES)[number];
export type LeadStatus = PurchaseStatus | SaleStatus;

/** 进行中（业务阶段）状态集合 */
export const ACTIVE_STATUSES: Record<LeadType, readonly string[]> = {
  PURCHASE: ["NEW", "DISCUSSING", "RECOMMENDING", "NEGOTIATING"],
  SALE: ["NEW", "COLLECTING_INFO", "DISCUSSING"],
};

/** 关闭状态集合（成交 / 暂停 / 流失） */
export const CLOSED_STATUSES = ["WON", "ACQUIRED", "PAUSED", "LOST"] as const;

export function statusesOfType(type: LeadType): readonly string[] {
  return type === "PURCHASE" ? PURCHASE_STATUSES : SALE_STATUSES;
}

/** status 是否属于该线索类型的合法状态 */
export function isValidStatus(type: LeadType, status: string): boolean {
  return statusesOfType(type).includes(status);
}

/** 是否允许作为新建线索的初始状态（仅进行中状态） */
export function isValidInitialStatus(type: LeadType, status: string): boolean {
  return ACTIVE_STATUSES[type].includes(status);
}

/** 状态流转校验：返回 true 表示允许 */
export function canTransition(type: LeadType, from: string, to: string): boolean {
  if (!isValidStatus(type, from) || !isValidStatus(type, to)) return false;
  const fromClosed = (CLOSED_STATUSES as readonly string[]).includes(from);
  if (fromClosed) {
    // 关闭状态只能重新打开为进行中状态
    return ACTIVE_STATUSES[type].includes(to);
  }
  return true;
}

/** 状态中文标签（API 返回与 UI 复用） */
export const STATUS_LABELS: Record<string, string> = {
  NEW: "新线索",
  DISCUSSING: "沟通中",
  RECOMMENDING: "推荐商品中",
  NEGOTIATING: "议价中",
  WON: "已成交",
  COLLECTING_INFO: "资料收集中",
  ACQUIRED: "已收购",
  PAUSED: "暂停跟进",
  LOST: "已流失",
};

export const CONTACT_TYPES = ["WECHAT", "PHONE", "PLATFORM", "OFFLINE", "OTHER"] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];

export const CONTACT_TYPE_LABELS: Record<ContactType, string> = {
  WECHAT: "微信",
  PHONE: "电话",
  PLATFORM: "平台",
  OFFLINE: "线下",
  OTHER: "其他",
};

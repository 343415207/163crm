/**
 * 商品状态机（design §4.3）
 *
 * PENDING → FOR_SALE → RESERVED → SOLD
 * FOR_SALE / RESERVED 可转 OFF_SHELF；OFF_SHELF 可重新上架（→ FOR_SALE）
 * SOLD 为终态；RESERVED 可回到 FOR_SALE（预订取消）。
 */

export const PRODUCT_STATUSES = [
  "PENDING",
  "FOR_SALE",
  "RESERVED",
  "SOLD",
  "OFF_SHELF",
] as const;

export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** 允许的初始状态（录入后可直接待售或上架） */
export const INITIAL_STATUSES: readonly ProductStatus[] = ["PENDING", "FOR_SALE"];

const TRANSITIONS: Record<ProductStatus, readonly ProductStatus[]> = {
  PENDING: ["FOR_SALE"],
  FOR_SALE: ["RESERVED", "SOLD", "OFF_SHELF"],
  RESERVED: ["SOLD", "FOR_SALE", "OFF_SHELF"],
  SOLD: [],
  OFF_SHELF: ["FOR_SALE"],
};

export function isValidProductStatus(s: string): s is ProductStatus {
  return (PRODUCT_STATUSES as readonly string[]).includes(s);
}

export function canTransitionProduct(from: ProductStatus, to: ProductStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  PENDING: "待处理",
  FOR_SALE: "出售中",
  RESERVED: "已预定",
  SOLD: "已售出",
  OFF_SHELF: "已下架",
};

/** 商品图片允许的类型（design：仅 JPEG/PNG/WebP，单图 ≤ 10 MiB） */
export const IMAGE_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const IMAGE_EXT_MAP: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

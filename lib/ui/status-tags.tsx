"use client";

import { Tag } from "antd";
import type { LeadType } from "@/lib/leads/status";

/**
 * 状态标签（国风配色语义）
 * 出售中=鎏金、已售出=朱红、已预定=黛蓝、已下架=墨灰 等
 */

const LEAD_TAG_COLORS: Record<string, string> = {
  NEW: "default",
  DISCUSSING: "processing",
  RECOMMENDING: "cyan",
  NEGOTIATING: "orange",
  WON: "red",
  COLLECTING_INFO: "processing",
  ACQUIRED: "red",
  PAUSED: "default",
  LOST: "default",
};

const PRODUCT_TAG_COLORS: Record<string, string> = {
  PENDING: "default",
  FOR_SALE: "gold",
  RESERVED: "blue",
  SOLD: "red",
  OFF_SHELF: "default",
};

const REC_TAG_COLORS: Record<string, string> = {
  RECOMMENDED: "default",
  INTERESTED: "cyan",
  NOT_INTERESTED: "default",
  NEGOTIATING: "orange",
  DEALT: "red",
};

export function LeadTypeTag({ type }: { type: string }) {
  return type === "PURCHASE" ? (
    <Tag color="volcano">购买</Tag>
  ) : (
    <Tag color="green">售卖</Tag>
  );
}

export function LeadStatusTag({ status, labels }: { status: string; labels: Record<string, string> }) {
  return <Tag color={LEAD_TAG_COLORS[status] ?? "default"}>{labels[status] ?? status}</Tag>;
}

export function ProductStatusTag({ status, labels }: { status: string; labels: Record<string, string> }) {
  return <Tag color={PRODUCT_TAG_COLORS[status] ?? "default"}>{labels[status] ?? status}</Tag>;
}

export function RecommendationStatusTag({
  status,
  labels,
}: {
  status: string;
  labels: Record<string, string>;
}) {
  return <Tag color={REC_TAG_COLORS[status] ?? "default"}>{labels[status] ?? status}</Tag>;
}

export function leadTypeLabel(type: string) {
  return type === "PURCHASE" ? "购买" : "售卖";
}

export type { LeadType };

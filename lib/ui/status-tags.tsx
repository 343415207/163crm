"use client";

import { Tag } from "antd";
import type { CSSProperties } from "react";

/**
 * 状态标签：描线胶囊风（细边框 + 极淡底），弃用默认大色块
 * 配色为传统色语义：朱砂=成交、鎏金=在售/议价、黛蓝=预定/沟通、青碧=意向、墨灰=闲置
 */

const LEAD_COLORS: Record<string, string> = {
  NEW: "#7A7166",
  DISCUSSING: "#4A6B8A",
  RECOMMENDING: "#2E6E5E",
  NEGOTIATING: "#8C6A1D",
  WON: "#A93226",
  COLLECTING_INFO: "#4A6B8A",
  ACQUIRED: "#A93226",
  PAUSED: "#A69C8D",
  LOST: "#A69C8D",
};

const PRODUCT_COLORS: Record<string, string> = {
  PENDING: "#7A7166",
  FOR_SALE: "#8C6A1D",
  RESERVED: "#4A6B8A",
  SOLD: "#A93226",
  OFF_SHELF: "#A69C8D",
};

const REC_COLORS: Record<string, string> = {
  RECOMMENDED: "#7A7166",
  INTERESTED: "#2E6E5E",
  NOT_INTERESTED: "#A69C8D",
  NEGOTIATING: "#8C6A1D",
  DEALT: "#A93226",
};

function pill(color: string | undefined): CSSProperties {
  if (!color) return {};
  return {
    color,
    borderColor: `${color}66`,
    background: `${color}12`,
    borderRadius: 999,
    fontSize: 12,
    paddingInline: 9,
    marginInlineEnd: 0,
  };
}

export function LeadTypeTag({ type }: { type: string }) {
  return type === "PURCHASE" ? (
    <Tag style={pill("#A93226")}>购买</Tag>
  ) : (
    <Tag style={pill("#2E6E5E")}>售卖</Tag>
  );
}

export function LeadStatusTag({
  status,
  labels,
}: {
  status: string;
  labels: Record<string, string>;
}) {
  return <Tag style={pill(LEAD_COLORS[status])}>{labels[status] ?? status}</Tag>;
}

export function ProductStatusTag({
  status,
  labels,
}: {
  status: string;
  labels: Record<string, string>;
}) {
  return <Tag style={pill(PRODUCT_COLORS[status])}>{labels[status] ?? status}</Tag>;
}

export function RecommendationStatusTag({
  status,
  labels,
}: {
  status: string;
  labels: Record<string, string>;
}) {
  return <Tag style={pill(REC_COLORS[status])}>{labels[status] ?? status}</Tag>;
}

export function leadTypeLabel(type: string) {
  return type === "PURCHASE" ? "购买" : "售卖";
}

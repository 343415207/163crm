"use client";

import { Tag } from "antd";
import type { CSSProperties } from "react";
import { palette as c } from "@/lib/ui/tokens";

/**
 * 状态标签：描线胶囊风（细边框 + 极淡底）
 * 语义色来自 lib/ui/tokens.ts：朱砂=成交、鎏金=在售/议价、黛蓝=预定/沟通、青碧=意向、墨灰=闲置
 */

const LEAD_COLORS: Record<string, string> = {
  NEW: c.ink2,
  DISCUSSING: c.blueDye,
  RECOMMENDING: c.jade,
  NEGOTIATING: c.goldDeep,
  WON: c.cinnabar,
  COLLECTING_INFO: c.blueDye,
  ACQUIRED: c.cinnabar,
  PAUSED: c.idle,
  LOST: c.idle,
};

const PRODUCT_COLORS: Record<string, string> = {
  PENDING: c.ink2,
  FOR_SALE: c.goldDeep,
  RESERVED: c.blueDye,
  SOLD: c.cinnabar,
  OFF_SHELF: c.idle,
};

const REC_COLORS: Record<string, string> = {
  RECOMMENDED: c.ink2,
  INTERESTED: c.jade,
  NOT_INTERESTED: c.idle,
  NEGOTIATING: c.goldDeep,
  DEALT: c.cinnabar,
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
    <Tag style={pill(c.cinnabar)}>购买</Tag>
  ) : (
    <Tag style={pill(c.jade)}>售卖</Tag>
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

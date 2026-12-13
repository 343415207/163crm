"use client";

import type { ReactNode } from "react";
import { palette as c } from "@/lib/ui/tokens";

/**
 * 统计卡（纯展示）：图标淡色圆底 + 大号等宽数字 + 金色发丝顶边。
 * 无 hover 上浮——上浮仅用于可点击表面（clickable-lift）。
 */
export function StatCard({
  label,
  value,
  icon,
  color,
  alarm = false,
}: {
  label: string;
  value: number | string;
  icon: ReactNode;
  color: string;
  /** 告警态：数值转朱砂 */
  alarm?: boolean;
}) {
  return (
    <div
      className="premium-card soft-shadow"
      style={{
        background: c.card,
        borderRadius: 6,
        border: `1px solid ${c.line2}`,
        borderTop: `2px solid ${c.gold}`,
        padding: "18px 20px 16px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <span
          style={{
            width: 32,
            height: 32,
            borderRadius: 999,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 15,
            color,
            background: `${color}14`,
          }}
        >
          {icon}
        </span>
        <span style={{ fontSize: 13, color: c.ink2 }}>{label}</span>
      </div>
      <div
        className="stat-value num"
        style={{ color: alarm && Number(value) > 0 ? c.cinnabar : c.ink }}
      >
        {value}
      </div>
    </div>
  );
}

"use client";

import { Typography } from "antd";
import type { ReactNode } from "react";

/**
 * 统一页头：操作面标题用黑体（审计建议：楷体收敛至品牌位），
 * brand 属性用于工作台等品牌位切楷体。
 */
export function PageHeader({
  title,
  subtitle,
  extra,
  brand = false,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  extra?: ReactNode;
  /** 品牌位标题使用楷体 */
  brand?: boolean;
  /** 可选返回区（通常是返回按钮） */
  back?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        marginBottom: 18,
        flexWrap: "wrap",
      }}
    >
      {back}
      <Typography.Title
        level={4}
        style={{ margin: 0, fontWeight: 650 }}
        className={brand ? "font-display" : undefined}
      >
        {title}
      </Typography.Title>
      {subtitle && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {subtitle}
        </Typography.Text>
      )}
      <span style={{ flex: 1 }} />
      {extra}
    </div>
  );
}

/** 列表筛选条：统一底边距 */
export function FilterBar({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>{children}</div>;
}

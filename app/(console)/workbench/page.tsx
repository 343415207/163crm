"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Col, Row, Skeleton, Typography } from "antd";
import {
  ClockCircleOutlined,
  WarningOutlined,
  ShopOutlined,
  DollarOutlined,
} from "@ant-design/icons";
import { apiGet, tzOffset } from "@/lib/api-client";
import { STATUS_LABELS } from "@/lib/leads/status";
import { PRODUCT_STATUS_LABELS } from "@/lib/products/status";
import { LeadTypeTag, LeadStatusTag, ProductStatusTag } from "@/lib/ui/status-tags";
import { CloudEmpty } from "@/lib/ui/empty";

interface DashboardData {
  followUps: { today: number; overdue: number };
  recentLeads: Array<{
    id: string;
    type: string;
    title: string;
    status: string;
    customerName: string;
    nextFollowUpAt: string | null;
    updatedAt: string;
  }>;
  productCounts: Record<string, number>;
}

const fmtTime = (s: string | null) =>
  s ? new Date(s).toLocaleString("zh-CN", { hour12: false }) : "—";

const STAT_DEFS = [
  {
    key: "today" as const,
    label: "今日待跟进",
    icon: <ClockCircleOutlined />,
    color: "#8C6A1D",
    get: (d: DashboardData) => d.followUps.today,
  },
  {
    key: "overdue" as const,
    label: "逾期待跟进",
    icon: <WarningOutlined />,
    color: "#A93226",
    get: (d: DashboardData) => d.followUps.overdue,
  },
  {
    key: "forSale" as const,
    label: "出售中商品",
    icon: <ShopOutlined />,
    color: "#2E6E5E",
    get: (d: DashboardData) => d.productCounts.FOR_SALE,
  },
  {
    key: "sold" as const,
    label: "已售出商品",
    icon: <DollarOutlined />,
    color: "#4A6B8A",
    get: (d: DashboardData) => d.productCounts.SOLD,
  },
];

function StatCard({ def, value }: { def: (typeof STAT_DEFS)[number]; value: number }) {
  return (
    <div
      className="premium-card soft-shadow"
      style={{
        background: "#FFFDF8",
        borderRadius: 6,
        border: "1px solid #EDE5D2",
        borderTop: "2px solid #C9A227",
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
            color: def.color,
            background: `${def.color}14`,
          }}
        >
          {def.icon}
        </span>
        <span style={{ fontSize: 13, color: "#7A7166", letterSpacing: 1 }}>{def.label}</span>
      </div>
      <div className="stat-value num" style={{ color: def.key === "overdue" && value > 0 ? "#A93226" : "#3B3630" }}>
        {value}
      </div>
    </div>
  );
}

export default function WorkbenchPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    apiGet<DashboardData>(`/api/v1/dashboard?tzOffsetMinutes=${tzOffset()}`).then(setData);
  }, []);

  if (!data) {
    return (
      <Row gutter={[16, 16]}>
        {[0, 1, 2, 3].map((i) => (
          <Col key={i} xs={12} md={6}>
            <Card styles={{ body: { padding: 20 } }}>
              <Skeleton active paragraph={{ rows: 1 }} title={{ width: "40%" }} />
            </Card>
          </Col>
        ))}
      </Row>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 18 }}>
        <Typography.Title level={4} style={{ margin: 0 }} className="font-display">
          坊市总览
        </Typography.Title>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric" })}
        </Typography.Text>
      </div>
      <Row gutter={[16, 16]}>
        {STAT_DEFS.map((def) => (
          <Col key={def.key} xs={12} md={6}>
            <StatCard def={def} value={def.get(data)} />
          </Col>
        ))}

        <Col xs={24} md={14}>
          <Card title="近期线索" styles={{ body: { paddingTop: 4, paddingBottom: 8 } }}>
            {data.recentLeads.length === 0 ? (
              <CloudEmpty text="暂无线索，去「线索」录第一单生意" />
            ) : (
              data.recentLeads.map((l) => (
                <div
                  key={l.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                    padding: "10px 2px",
                    borderBottom: "1px solid #F0EADC",
                  }}
                >
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <LeadTypeTag type={l.type} />
                    <Link href={`/leads/${l.id}`} style={{ fontWeight: 500, color: "#3B3630" }}>
                      {l.title}
                    </Link>
                    <span style={{ color: "#A69C8D", fontSize: 12 }}>{l.customerName}</span>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <LeadStatusTag status={l.status} labels={STATUS_LABELS} />
                    <Typography.Text type="secondary" style={{ fontSize: 12 }} className="num">
                      {fmtTime(l.updatedAt)}
                    </Typography.Text>
                  </div>
                </div>
              ))
            )}
          </Card>
        </Col>
        <Col xs={24} md={10}>
          <Card title="商品台账" styles={{ body: { paddingTop: 12 } }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              {Object.entries(PRODUCT_STATUS_LABELS).map(([k]) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 4px",
                    borderBottom: "1px solid #F0EADC",
                  }}
                >
                  <ProductStatusTag status={k} labels={PRODUCT_STATUS_LABELS} />
                  <span className="num" style={{ fontWeight: 620, fontSize: 17 }}>
                    {data.productCounts[k] ?? 0}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 14, color: "#A69C8D", fontSize: 12, letterSpacing: 2 }}>
              藏品五库 · 一览无余
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

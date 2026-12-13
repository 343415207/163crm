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
import { PageHeader } from "@/lib/ui/page-header";
import { StatCard } from "@/lib/ui/stat-card";
import { palette as c } from "@/lib/ui/tokens";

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

  const today = new Date().toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div>
      <PageHeader brand title="坊市总览" subtitle={today} />
      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <StatCard
            label="今日待跟进"
            value={data.followUps.today}
            icon={<ClockCircleOutlined />}
            color={c.goldDeep}
          />
        </Col>
        <Col xs={12} md={6}>
          <StatCard
            label="逾期待跟进"
            value={data.followUps.overdue}
            icon={<WarningOutlined />}
            color={c.cinnabar}
            alarm
          />
        </Col>
        <Col xs={12} md={6}>
          <StatCard
            label="出售中商品"
            value={data.productCounts.FOR_SALE}
            icon={<ShopOutlined />}
            color={c.jade}
          />
        </Col>
        <Col xs={12} md={6}>
          <StatCard
            label="已售出商品"
            value={data.productCounts.SOLD}
            icon={<DollarOutlined />}
            color={c.blueDye}
          />
        </Col>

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
                    borderBottom: `1px solid ${c.rowLine}`,
                  }}
                >
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <LeadTypeTag type={l.type} />
                    <Link href={`/leads/${l.id}`} style={{ fontWeight: 500, color: c.ink }}>
                      {l.title}
                    </Link>
                    <span style={{ color: c.ink3, fontSize: 12 }}>{l.customerName}</span>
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
                    borderBottom: `1px solid ${c.rowLine}`,
                  }}
                >
                  <ProductStatusTag status={k} labels={PRODUCT_STATUS_LABELS} />
                  <span className="num" style={{ fontWeight: 620, fontSize: 17 }}>
                    {data.productCounts[k] ?? 0}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 14, color: c.ink3, fontSize: 12, letterSpacing: 2 }}>
              藏品五库 · 一览无余
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

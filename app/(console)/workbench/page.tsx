"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Col, List, Row, Statistic, Tag, Typography } from "antd";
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

  if (!data) return null;
  const pc = data.productCounts;

  return (
    <div>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        坊市总览
      </Typography.Title>
      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="今日待跟进"
              value={data.followUps.today}
              prefix={<ClockCircleOutlined style={{ color: "#C9A227" }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="逾期待跟进"
              value={data.followUps.overdue}
              prefix={<WarningOutlined style={{ color: data.followUps.overdue > 0 ? "#B03A2E" : "#3B3A36" }} />}
              valueStyle={data.followUps.overdue > 0 ? { color: "#B03A2E" } : undefined}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="出售中商品"
              value={pc.FOR_SALE}
              prefix={<ShopOutlined style={{ color: "#5A7247" }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="已售出商品"
              value={pc.SOLD}
              prefix={<DollarOutlined style={{ color: "#B03A2E" }} />}
            />
          </Card>
        </Col>

        <Col xs={24} md={14}>
          <Card title="近期线索" styles={{ body: { paddingTop: 8 } }}>
            <List
              size="small"
              dataSource={data.recentLeads}
              locale={{ emptyText: "暂无线索" }}
              renderItem={(l) => (
                <List.Item style={{ padding: "9px 0" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <LeadTypeTag type={l.type} />
                    <Link href={`/leads/${l.id}`} style={{ fontWeight: 500 }}>
                      {l.title}
                    </Link>
                    <span style={{ color: "#8c8378" }}>{l.customerName}</span>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <LeadStatusTag status={l.status} labels={STATUS_LABELS} />
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {fmtTime(l.updatedAt)}
                    </Typography.Text>
                  </div>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} md={10}>
          <Card title="商品台账" styles={{ body: { paddingTop: 12 } }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {Object.entries(PRODUCT_STATUS_LABELS).map(([k]) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "6px 4px",
                  }}
                >
                  <ProductStatusTag status={k} labels={PRODUCT_STATUS_LABELS} />
                  <Typography.Text strong style={{ fontSize: 18 }}>
                    {pc[k] ?? 0}
                  </Typography.Text>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12 }}>
              <Tag color="gold" style={{ letterSpacing: 2 }}>
                藏品五库 · 一览无余
              </Tag>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

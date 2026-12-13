"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Col, Row, Skeleton, Typography } from "antd";
import { ShoppingCartOutlined, AimOutlined, ShopOutlined } from "@ant-design/icons";
import { apiGet, tzOffset } from "@/lib/api-client";
import { STATUS_LABELS } from "@/lib/leads/status";
import { LeadTypeTag, LeadStatusTag } from "@/lib/ui/status-tags";
import { CloudEmpty } from "@/lib/ui/empty";
import { PageHeader } from "@/lib/ui/page-header";
import { StatCard } from "@/lib/ui/stat-card";
import { palette as c } from "@/lib/ui/tokens";

interface DashboardData {
  followUps: { today: number; overdue: number };
  activeLeads: { PURCHASE: number; SALE: number };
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
        {[0, 1, 2].map((i) => (
          <Col key={i} xs={12} md={8}>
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
      <PageHeader
        brand
        title="坊市总览"
        subtitle={today}
        extra={
          <span style={{ fontSize: 12, display: "inline-flex", gap: 12 }}>
            <Link href="/leads?due=today" style={{ color: c.ink2 }}>
              今日待跟进 <span className="num">{data.followUps.today}</span>
            </Link>
            {data.followUps.overdue > 0 && (
              <Link href="/leads?due=overdue" style={{ color: c.cinnabar }}>
                逾期 <span className="num">{data.followUps.overdue}</span>
              </Link>
            )}
          </span>
        }
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <StatCard
            label="进行中购买线索"
            value={data.activeLeads.PURCHASE}
            icon={<ShoppingCartOutlined />}
            color={c.jade}
          />
        </Col>
        <Col xs={24} md={8}>
          <StatCard
            label="进行中售卖线索"
            value={data.activeLeads.SALE}
            icon={<AimOutlined />}
            color={c.blueDye}
          />
        </Col>
        <Col xs={24} md={8}>
          <StatCard
            label="售卖中商品"
            value={data.productCounts.FOR_SALE}
            icon={<ShopOutlined />}
            color={c.goldDeep}
          />
        </Col>

        <Col span={24}>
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
      </Row>
    </div>
  );
}

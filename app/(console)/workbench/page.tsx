"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Col, Row, Skeleton, Steps } from "antd";
import { ShoppingCartOutlined, AimOutlined, ShopOutlined } from "@ant-design/icons";
import { apiGet, tzOffset } from "@/lib/api-client";
import {
  PURCHASE_STATUSES,
  SALE_STATUSES,
  STATUS_LABELS,
} from "@/lib/leads/status";
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABELS } from "@/lib/products/status";
import { LeadStatusTag, ProductStatusTag } from "@/lib/ui/status-tags";
import { PageHeader } from "@/lib/ui/page-header";
import { StatCard } from "@/lib/ui/stat-card";
import { palette as c } from "@/lib/ui/tokens";

interface DashboardData {
  followUps: { today: number; overdue: number };
  activeLeads: { PURCHASE: number; SALE: number };
  leadStatusCounts: Record<string, Record<string, number>>;
  productCounts: Record<string, number>;
}

/** 状态分布行：胶囊 + 计数（可点击跳转预筛列表） */
function StatusRow({
  tag,
  count,
  href,
}: {
  tag: React.ReactNode;
  count: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="status-row"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "8px 4px",
        borderBottom: `1px solid ${c.rowLine}`,
        color: "inherit",
      }}
    >
      {tag}
      <span className="num" style={{ fontWeight: 620, fontSize: 16, color: c.ink }}>
        {count}
      </span>
    </Link>
  );
}

const FLOWS = [
  {
    title: "卖号收录",
    steps: ["创建或选择客户", "创建售卖线索", "录入商品并上传图片", "跟进沟通", "商品出售中或线索结束"],
  },
  {
    title: "买号跟进",
    steps: ["创建或选择客户", "创建购买线索并填写意向", "关联并推荐商品", "记录反馈与后续跟进", "更新线索与商品状态"],
  },
  {
    title: "日常跟进",
    steps: ["从工作台或线索列表进入线索", "查看跟进时间线", "记录本次沟通", "设置下次跟进时间", "工作台到期提醒"],
  },
];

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
            label="购买中线索"
            value={data.activeLeads.PURCHASE}
            icon={<ShoppingCartOutlined />}
            color={c.jade}
          />
        </Col>
        <Col xs={24} md={8}>
          <StatCard
            label="售卖中线索"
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

        <Col xs={24} md={8}>
          <Card title="购买线索 · 状态分布" styles={{ body: { paddingTop: 8, paddingBottom: 4 } }}>
            {PURCHASE_STATUSES.map((s) => (
              <StatusRow
                key={s}
                tag={<LeadStatusTag status={s} labels={STATUS_LABELS} />}
                count={data.leadStatusCounts.PURCHASE?.[s] ?? 0}
                href={`/leads?type=PURCHASE&status=${s}`}
              />
            ))}
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card title="售卖线索 · 状态分布" styles={{ body: { paddingTop: 8, paddingBottom: 4 } }}>
            {SALE_STATUSES.map((s) => (
              <StatusRow
                key={s}
                tag={<LeadStatusTag status={s} labels={STATUS_LABELS} />}
                count={data.leadStatusCounts.SALE?.[s] ?? 0}
                href={`/leads?type=SALE&status=${s}`}
              />
            ))}
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card title="商品 · 状态分布" styles={{ body: { paddingTop: 8, paddingBottom: 4 } }}>
            {PRODUCT_STATUSES.map((s) => (
              <StatusRow
                key={s}
                tag={<ProductStatusTag status={s} labels={PRODUCT_STATUS_LABELS} />}
                count={data.productCounts[s] ?? 0}
                href={`/products?status=${s}`}
              />
            ))}
          </Card>
        </Col>

        <Col span={24}>
          <Card title="工作流程" styles={{ body: { paddingTop: 4 } }}>
            <Row gutter={[24, 24]}>
              {FLOWS.map((f) => (
                <Col key={f.title} xs={24} md={8}>
                  <div
                    style={{
                      fontWeight: 650,
                      marginBottom: 14,
                      color: c.ink,
                      letterSpacing: 1,
                    }}
                  >
                    {f.title}
                  </div>
                  <Steps
                    size="small"
                    direction="vertical"
                    items={f.steps.map((t, i) => ({ title: <span style={{ fontSize: 13 }}>{t}</span>, status: "wait", key: i }))}
                  />
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

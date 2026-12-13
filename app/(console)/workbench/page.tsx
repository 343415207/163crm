"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Row, Col, Skeleton, Steps } from "antd";
import { ShoppingCartOutlined, AimOutlined, ShopOutlined } from "@ant-design/icons";
import { apiGet, tzOffset } from "@/lib/api-client";
import { PURCHASE_STATUSES, SALE_STATUSES, STATUS_LABELS } from "@/lib/leads/status";
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABELS } from "@/lib/products/status";
import { LeadStatusTag, ProductStatusTag } from "@/lib/ui/status-tags";
import { PageHeader } from "@/lib/ui/page-header";
import { palette as c } from "@/lib/ui/tokens";

interface DashboardData {
  followUps: { today: number; overdue: number };
  activeLeads: { PURCHASE: number; SALE: number };
  leadStatusCounts: Record<string, Record<string, number>>;
  productCounts: Record<string, number>;
}

interface StatusItem {
  key: string;
  tag: React.ReactNode;
  count: number;
  href: string;
}

/** 业务域统计行：左侧汇总大数字 + 右侧状态横向分布（均可点击深链） */
function DomainRow({
  icon,
  label,
  value,
  color,
  items,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  items: StatusItem[];
}) {
  return (
    <Card styles={{ body: { padding: "18px 22px" } }} className="soft-shadow">
      <div style={{ display: "flex", alignItems: "center", gap: 28, flexWrap: "wrap" }}>
        {/* 汇总块 */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 190 }}>
          <span
            style={{
              width: 40,
              height: 40,
              borderRadius: 999,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              color,
              background: `${color}14`,
            }}
          >
            {icon}
          </span>
          <span>
            <span style={{ display: "block", fontSize: 13, color: c.ink2, marginBottom: 2 }}>
              {label}
            </span>
            <span className="stat-value num" style={{ color: c.ink }}>
              {value}
            </span>
          </span>
        </div>
        <div style={{ width: 1, alignSelf: "stretch", background: c.line2 }} />
        {/* 状态横向分布 */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 20px", flex: 1 }}>
          {items.map((it) => (
            <Link
              key={it.key}
              href={it.href}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 8px",
                borderRadius: 6,
                color: "inherit",
              }}
              className="status-item"
            >
              {it.tag}
              <span className="num" style={{ fontWeight: 620, fontSize: 15, color: c.ink }}>
                {it.count}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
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
      <div style={{ display: "grid", gap: 16 }}>
        {[0, 1, 2].map((i) => (
          <Card key={i} styles={{ body: { padding: 20 } }}>
            <Skeleton active paragraph={{ rows: 1 }} title={{ width: "30%" }} />
          </Card>
        ))}
      </div>
    );
  }

  const today = new Date().toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const purchaseItems: StatusItem[] = PURCHASE_STATUSES.map((s) => ({
    key: s,
    tag: <LeadStatusTag status={s} labels={STATUS_LABELS} />,
    count: data.leadStatusCounts.PURCHASE?.[s] ?? 0,
    href: `/leads?type=PURCHASE&status=${s}`,
  }));
  const saleItems: StatusItem[] = SALE_STATUSES.map((s) => ({
    key: s,
    tag: <LeadStatusTag status={s} labels={STATUS_LABELS} />,
    count: data.leadStatusCounts.SALE?.[s] ?? 0,
    href: `/leads?type=SALE&status=${s}`,
  }));
  const productItems: StatusItem[] = PRODUCT_STATUSES.map((s) => ({
    key: s,
    tag: <ProductStatusTag status={s} labels={PRODUCT_STATUS_LABELS} />,
    count: data.productCounts[s] ?? 0,
    href: `/products?status=${s}`,
  }));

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

      <div style={{ display: "grid", gap: 16 }}>
        <DomainRow
          icon={<ShoppingCartOutlined />}
          label="购买线索"
          value={purchaseItems.reduce((s, it) => s + it.count, 0)}
          color={c.jade}
          items={purchaseItems}
        />
        <DomainRow
          icon={<AimOutlined />}
          label="售卖线索"
          value={saleItems.reduce((s, it) => s + it.count, 0)}
          color={c.blueDye}
          items={saleItems}
        />
        <DomainRow
          icon={<ShopOutlined />}
          label="商品概览"
          value={productItems.reduce((s, it) => s + it.count, 0)}
          color={c.goldDeep}
          items={productItems}
        />

        <Card title="工作流程" styles={{ body: { paddingTop: 4 } }}>
          <Row gutter={[24, 24]}>
            {FLOWS.map((f) => (
              <Col key={f.title} xs={24} md={8}>
                <div style={{ fontWeight: 650, marginBottom: 14, color: c.ink, letterSpacing: 1 }}>
                  {f.title}
                </div>
                <Steps
                  size="small"
                  direction="vertical"
                  items={f.steps.map((t, i) => ({
                    title: <span style={{ fontSize: 13 }}>{t}</span>,
                    status: "wait",
                    key: i,
                  }))}
                />
              </Col>
            ))}
          </Row>
        </Card>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button, Card, Descriptions, List, Space, Tag, Typography } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { apiGet } from "@/lib/api-client";
import { STATUS_LABELS } from "@/lib/leads/status";
import { LeadTypeTag, LeadStatusTag } from "@/lib/ui/status-tags";

interface CustomerDetail {
  id: string;
  name: string;
  phone: string | null;
  wechat: string | null;
  source: string | null;
  tags: string[];
  remark: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { displayName: string } | null;
  leads: Array<{
    id: string;
    type: string;
    title: string;
    status: string;
    nextFollowUpAt: string | null;
    updatedAt: string;
  }>;
}

const fmtTime = (s: string | null) =>
  s ? new Date(s).toLocaleString("zh-CN", { hour12: false }) : "—";

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<CustomerDetail | null>(null);

  useEffect(() => {
    apiGet<CustomerDetail>(`/api/v1/customers/${params.id}`).then(setData);
  }, [params.id]);

  if (!data) return null;

  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <Link href="/customers">
          <Button icon={<ArrowLeftOutlined />}>返回</Button>
        </Link>
        <Typography.Title level={4} style={{ margin: 0 }} className="font-display">
          {data.name}
        </Typography.Title>
      </Space>
      <Card style={{ marginBottom: 16 }}>
        <Descriptions column={{ xs: 1, sm: 2, md: 3 }} size="small">
          <Descriptions.Item label="手机号">{data.phone ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="微信号">{data.wechat ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="来源">{data.source ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="标签">
            {data.tags?.length ? data.tags.map((t) => <Tag key={t}>{t}</Tag>) : "—"}
          </Descriptions.Item>
          <Descriptions.Item label="备注">{data.remark ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{fmtTime(data.createdAt)}</Descriptions.Item>
          <Descriptions.Item label="最近更新">{fmtTime(data.updatedAt)}</Descriptions.Item>
        </Descriptions>
      </Card>
      <Card title={`关联线索（${data.leads.length}）`}>
        <List
          dataSource={data.leads}
          locale={{ emptyText: "暂无线索" }}
          renderItem={(l) => (
            <List.Item>
              <Space wrap>
                <LeadTypeTag type={l.type} />
                <Link href={`/leads/${l.id}`} style={{ fontWeight: 500 }}>
                  {l.title}
                </Link>
                <LeadStatusTag status={l.status} labels={STATUS_LABELS} />
              </Space>
              <Space>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  下次跟进 {fmtTime(l.nextFollowUpAt)}
                </Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  更新 {fmtTime(l.updatedAt)}
                </Typography.Text>
              </Space>
            </List.Item>
          )}
        />
      </Card>
    </div>
  );
}

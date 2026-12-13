"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  App,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  List,
  Modal,
  Select,
  Space,
  Tag,
  Timeline,
  Typography,
} from "antd";
import { ArrowLeftOutlined, PlusOutlined } from "@ant-design/icons";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
  ApiError,
} from "@/lib/api-client";
import {
  CONTACT_TYPES,
  CONTACT_TYPE_LABELS,
  PURCHASE_STATUSES,
  SALE_STATUSES,
  STATUS_LABELS,
  canTransition,
  type LeadType,
} from "@/lib/leads/status";
import {
  LEAD_PRODUCT_STATUSES,
  LEAD_PRODUCT_STATUS_LABELS,
} from "@/lib/schemas/lead-product";
import { LeadTypeTag, LeadStatusTag, RecommendationStatusTag } from "@/lib/ui/status-tags";
import { PRODUCT_STATUS_LABELS } from "@/lib/products/status";
import { palette as c } from "@/lib/ui/tokens";

interface LeadDetail {
  id: string;
  type: string;
  title: string;
  status: string;
  purchaseIntention: string | null;
  nextFollowUpAt: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; phone: string | null; wechat: string | null };
  owner: { id: string; displayName: string } | null;
  sourceProduct: { id: string; name: string; status: string } | null;
  statusLogs: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    createdAt: string;
    createdBy: { displayName: string } | null;
  }>;
}

interface FollowUpRow {
  id: string;
  contactType: string;
  content: string;
  customerFeedback: string | null;
  nextFollowUpAt: string | null;
  createdByName: string;
  createdAt: string;
}

interface RecommendationRow {
  id: string;
  productId: string;
  status: string;
  feedback: string | null;
  product: { id: string; name: string; status: string; server: string | null; level: number | null; sellingPrice: string | null };
}

const fmtTime = (s: string | null) =>
  s ? new Date(s).toLocaleString("zh-CN", { hour12: false }) : "—";

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const { message } = App.useApp();
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [followUps, setFollowUps] = useState<FollowUpRow[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationRow[]>([]);
  const [fuOpen, setFuOpen] = useState(false);
  const [fuForm] = Form.useForm();
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [products, setProducts] = useState<{ value: string; label: string }[]>([]);
  const [pickerForm] = Form.useForm();

  const load = useCallback(async () => {
    const id = params.id;
    const detail = await apiGet<LeadDetail>(`/api/v1/leads/${id}`);
    setLead(detail);
    const fus = await apiGet<{ items: FollowUpRow[] }>(`/api/v1/leads/${id}/follow-ups`);
    setFollowUps(fus.items);
    if (detail.type === "PURCHASE") {
      const recs = await apiGet<{ items: RecommendationRow[] }>(`/api/v1/leads/${id}/products`);
      setRecommendations(recs.items);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const nextStatuses = useMemo(() => {
    if (!lead) return [];
    const all = (lead.type === "PURCHASE" ? PURCHASE_STATUSES : SALE_STATUSES) as readonly string[];
    return all.filter((s) => s !== lead.status && canTransition(lead.type as LeadType, lead.status, s));
  }, [lead]);

  async function searchProducts(q: string) {
    const resp = await apiGet<{ items: { id: string; name: string; server: string | null; level: number | null }[] }>(
      `/api/v1/products?pageSize=20${q ? `&q=${encodeURIComponent(q)}` : ""}`,
    );
    setProducts(
      resp.items.map((p) => ({
        value: p.id,
        label: `${p.name}${p.server ? ` · ${p.server}` : ""}`,
      })),
    );
  }

  async function confirmPickProduct() {
    const v = await pickerForm.validateFields();
    try {
      if (lead?.type === "PURCHASE") {
        await apiPost(`/api/v1/leads/${params.id}/products`, { productId: v.productId });
        message.success("已加入推荐");
      } else {
        await apiPut(`/api/v1/leads/${params.id}/source-product`, { productId: v.productId });
        message.success("来源商品已设置");
      }
      setProductPickerOpen(false);
      pickerForm.resetFields();
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "操作失败");
    }
  }

  async function addFollowUp() {
    const v = await fuForm.validateFields();
    try {
      await apiPost(`/api/v1/leads/${params.id}/follow-ups`, {
        contactType: v.contactType,
        content: v.content,
        customerFeedback: v.customerFeedback || undefined,
        nextFollowUpAt: v.nextFollowUpAt ? v.nextFollowUpAt.toISOString() : null,
        ...(v.leadStatus ? { leadStatus: v.leadStatus } : {}),
      });
      // 推荐商品状态调整（独立调用，逐个更新有变化项）
      if (v.productStatuses) {
        for (const r of recommendations) {
          const next = v.productStatuses[r.productId];
          if (next && next !== r.status) {
            await apiPatch(`/api/v1/leads/${params.id}/products/${r.productId}`, { status: next });
          }
        }
      }
      message.success("跟进已记录");
      setFuOpen(false);
      fuForm.resetFields();
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "记录失败");
    }
  }

  if (!lead) return null;

  const isPurchase = lead.type === "PURCHASE";

  // 日志流：状态变更 + 跟进记录按时间倒序合并
  const logItems = [
    ...lead.statusLogs.map((s) => ({
      kind: "status" as const,
      time: new Date(s.createdAt).getTime(),
      node: (
        <div key={s.id}>
          <span style={{ color: c.cinnabar, fontWeight: 600 }}>
            {s.fromStatus
              ? `状态流转：${STATUS_LABELS[s.fromStatus] ?? s.fromStatus} → ${STATUS_LABELS[s.toStatus] ?? s.toStatus}`
              : `线索创建（${STATUS_LABELS[s.toStatus] ?? s.toStatus}）`}
          </span>
          <span style={{ color: c.ink3, fontSize: 12, marginLeft: 10 }}>
            {fmtTime(s.createdAt)} · {s.createdBy?.displayName ?? "—"}
          </span>
        </div>
      ),
    })),
    ...followUps.map((f) => ({
      kind: "follow" as const,
      time: new Date(f.createdAt).getTime(),
      node: (
        <div key={f.id}>
          <span>
            <Tag style={{ fontSize: 12 }}>
              {CONTACT_TYPE_LABELS[f.contactType as keyof typeof CONTACT_TYPE_LABELS] ?? f.contactType}
            </Tag>
            {f.content.length > 40 ? `${f.content.slice(0, 40)}…` : f.content}
          </span>
          <span style={{ color: c.ink3, fontSize: 12, marginLeft: 10 }}>
            {fmtTime(f.createdAt)} · {f.createdByName}
          </span>
        </div>
      ),
    })),
  ].sort((a, b) => b.time - a.time);

  return (
    <div style={{ maxWidth: 960 }}>
      {/* 页头：标题 + 状态 + 功能操作（展示与功能隔离） */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 18,
          flexWrap: "wrap",
        }}
      >
        <Link href="/leads">
          <Button icon={<ArrowLeftOutlined />}>返回</Button>
        </Link>
        <Typography.Title level={4} style={{ margin: 0, fontWeight: 650 }}>
          {lead.title}
        </Typography.Title>
        <LeadTypeTag type={lead.type} />
        <LeadStatusTag status={lead.status} labels={STATUS_LABELS} />
        <span style={{ flex: 1 }} />
        <Button
          icon={<PlusOutlined />}
          onClick={() => {
            searchProducts("");
            setProductPickerOpen(true);
          }}
        >
          {isPurchase ? "推荐商品" : "设置来源商品"}
        </Button>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setFuOpen(true)}>
          记录跟进
        </Button>
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        {/* 一、线索信息 */}
        <Card title="线索信息" size="small">
          <Descriptions column={{ xs: 1, sm: 2, md: 3 }} size="small">
            <Descriptions.Item label="状态">
              <LeadStatusTag status={lead.status} labels={STATUS_LABELS} />
            </Descriptions.Item>
            <Descriptions.Item label="客户">
              <Link href={`/customers/${lead.customer.id}`}>{lead.customer.name}</Link>
            </Descriptions.Item>
            <Descriptions.Item label="联系方式">
              {lead.customer.phone ?? lead.customer.wechat ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item label="负责人">{lead.owner?.displayName ?? "—"}</Descriptions.Item>
            <Descriptions.Item label="下次跟进">
              {lead.nextFollowUpAt ? (
                <span style={{ color: c.cinnabar }}>{fmtTime(lead.nextFollowUpAt)}</span>
              ) : (
                "—"
              )}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">{fmtTime(lead.createdAt)}</Descriptions.Item>
            <Descriptions.Item label="最近更新">{fmtTime(lead.updatedAt)}</Descriptions.Item>
            {isPurchase && (
              <Descriptions.Item label="购买意向" span={3}>
                {lead.purchaseIntention ?? "—"}
              </Descriptions.Item>
            )}
            <Descriptions.Item label="备注" span={3}>
              {lead.remark ?? "—"}
            </Descriptions.Item>
          </Descriptions>
        </Card>

        {/* 二、相关商品 */}
        <Card
          title={isPurchase ? `相关商品 · 推荐（${recommendations.length}）` : "相关商品 · 来源"}
          size="small"
        >
          {isPurchase ? (
            <List
              size="small"
              dataSource={recommendations}
              locale={{ emptyText: "暂无推荐商品，点右上「推荐商品」添加" }}
              renderItem={(r) => (
                <List.Item
                  actions={[
                    <a
                      key="d"
                      style={{ color: c.cinnabar }}
                      onClick={async () => {
                        await apiDelete(`/api/v1/leads/${params.id}/products/${r.productId}`);
                        message.success("已移除");
                        load();
                      }}
                    >
                      移除
                    </a>,
                  ]}
                >
                  <Space wrap>
                    <Link href={`/products/${r.productId}`}>{r.product.name}</Link>
                    <Tag>{r.product.server ?? "—"}</Tag>
                    {r.product.sellingPrice && <Tag color="gold">¥{r.product.sellingPrice}</Tag>}
                    <RecommendationStatusTag status={r.status} labels={LEAD_PRODUCT_STATUS_LABELS} />
                    {r.feedback && <Typography.Text type="secondary">{r.feedback}</Typography.Text>}
                  </Space>
                </List.Item>
              )}
            />
          ) : lead.sourceProduct ? (
            <Space>
              <Link href={`/products/${lead.sourceProduct.id}`}>{lead.sourceProduct.name}</Link>
              <Tag color="gold">
                {PRODUCT_STATUS_LABELS[lead.sourceProduct.status as keyof typeof PRODUCT_STATUS_LABELS] ??
                  lead.sourceProduct.status}
              </Tag>
              <a
                style={{ color: c.cinnabar }}
                onClick={async () => {
                  await apiDelete(`/api/v1/leads/${params.id}/source-product`);
                  message.success("已解除");
                  load();
                }}
              >
                解除关联
              </a>
            </Space>
          ) : (
            <Typography.Text type="secondary">
              尚未关联来源商品，点右上「设置来源商品」
            </Typography.Text>
          )}
        </Card>

        {/* 三、跟进记录列表 */}
        <Card title={`跟进记录（${followUps.length}）`} size="small">
          {followUps.length === 0 ? (
            <Typography.Text type="secondary">暂无跟进记录，点右上「记录跟进」</Typography.Text>
          ) : (
            followUps.map((f) => (
              <div
                key={f.id}
                style={{
                  padding: "10px 2px",
                  borderBottom: `1px solid ${c.rowLine}`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <Space>
                    <Tag>{CONTACT_TYPE_LABELS[f.contactType as keyof typeof CONTACT_TYPE_LABELS] ?? f.contactType}</Tag>
                    {f.customerFeedback && (
                      <Tag
                        style={{
                          color: c.jade,
                          borderColor: `${c.jade}66`,
                          background: `${c.jade}12`,
                          borderRadius: 999,
                        }}
                      >
                        反馈：{f.customerFeedback}
                      </Tag>
                    )}
                  </Space>
                  <span style={{ color: c.ink3, fontSize: 12 }} className="num">
                    {fmtTime(f.createdAt)} · {f.createdByName}
                  </span>
                </div>
                <div style={{ marginTop: 4 }}>{f.content}</div>
                {f.nextFollowUpAt && (
                  <div style={{ fontSize: 12, color: c.cinnabar, marginTop: 2 }}>
                    约定下次：{fmtTime(f.nextFollowUpAt)}
                  </div>
                )}
              </div>
            ))
          )}
        </Card>

        {/* 四、线索日志（状态变更 + 跟进记录合并流） */}
        <Card title="线索日志" size="small">
          <Timeline
            items={logItems.map((it) => ({
              color: it.kind === "status" ? c.cinnabar : c.gold,
              children: it.node,
            }))}
          />
        </Card>
      </div>

      {/* 功能弹窗：记录跟进（含状态流转与推荐反馈） */}
      <Modal
        title="记录跟进"
        open={fuOpen}
        onOk={addFollowUp}
        onCancel={() => setFuOpen(false)}
        destroyOnClose
        width={520}
      >
        <Form form={fuForm} layout="vertical" style={{ marginTop: 16 }}>
          <Space wrap>
            <Form.Item name="contactType" initialValue="WECHAT" label="沟通方式">
              <Select
                style={{ width: 110 }}
                options={CONTACT_TYPES.map((ct) => ({ value: ct, label: CONTACT_TYPE_LABELS[ct] }))}
              />
            </Form.Item>
            <Form.Item name="nextFollowUpAt" label="下次跟进时间">
              <DatePicker showTime style={{ width: 210 }} placeholder="可清空" />
            </Form.Item>
            {nextStatuses.length > 0 && (
              <Form.Item name="leadStatus" label="线索状态">
                <Select
                  allowClear
                  placeholder="不变"
                  style={{ width: 130 }}
                  options={nextStatuses.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
                />
              </Form.Item>
            )}
          </Space>
          <Form.Item
            name="content"
            label="沟通内容"
            rules={[{ required: true, message: "请输入沟通内容" }]}
          >
            <Input.TextArea rows={3} placeholder="本次沟通了什么" />
          </Form.Item>
          <Form.Item name="customerFeedback" label="客户反馈">
            <Input placeholder="客户怎么说（选填）" />
          </Form.Item>

          {isPurchase && recommendations.length > 0 && (
            <Form.Item label="推荐商品反馈（按需调整）" style={{ marginBottom: 0 }}>
              {recommendations.map((r) => (
                <div
                  key={r.productId}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "6px 0",
                  }}
                >
                  <span style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {r.product.name}
                  </span>
                  <Form.Item
                    name={["productStatuses", r.productId]}
                    initialValue={r.status}
                    noStyle
                  >
                    <Select
                      size="small"
                      style={{ width: 116 }}
                      options={LEAD_PRODUCT_STATUSES.map((s) => ({
                        value: s,
                        label: LEAD_PRODUCT_STATUS_LABELS[s],
                      }))}
                    />
                  </Form.Item>
                </div>
              ))}
            </Form.Item>
          )}
        </Form>
      </Modal>

      {/* 功能弹窗：推荐/来源商品 */}
      <Modal
        title={isPurchase ? "添加推荐商品" : "设置来源商品"}
        open={productPickerOpen}
        onOk={confirmPickProduct}
        onCancel={() => setProductPickerOpen(false)}
        destroyOnClose
      >
        <Form form={pickerForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="productId" label="商品" rules={[{ required: true, message: "请选择商品" }]}>
            <Select
              showSearch
              filterOption={false}
              placeholder="搜索商品名/角色名/账号编号"
              onSearch={searchProducts}
              options={products}
              notFoundContent="输入关键词搜索"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Input,
  List,
  Modal,
  Row,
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
  const [sourceProduct, setSourceProduct] = useState<{ id: string; name: string; status: string } | null>(null);
  const [fuForm] = Form.useForm();
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [products, setProducts] = useState<{ value: string; label: string }[]>([]);
  const [pickerForm] = Form.useForm();

  const load = useCallback(async () => {
    const id = params.id;
    const detail = await apiGet<LeadDetail & { sourceProduct: { id: string; name: string; status: string } | null }>(
      `/api/v1/leads/${id}`,
    );
    setLead(detail);
    setSourceProduct(detail.sourceProduct ?? null);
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

  async function changeStatus(status: string) {
    try {
      await apiPost(`/api/v1/leads/${params.id}/status`, { status });
      message.success(`已流转至「${STATUS_LABELS[status]}」`);
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "流转失败");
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
      });
      message.success("跟进已记录");
      fuForm.resetFields();
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "记录失败");
    }
  }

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

  async function addRecommendation() {
    const v = await pickerForm.validateFields();
    try {
      await apiPost(`/api/v1/leads/${params.id}/products`, { productId: v.productId });
      message.success("已加入推荐");
      setProductPickerOpen(false);
      pickerForm.resetFields();
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "添加失败");
    }
  }

  async function confirmSetSourceProduct() {
    const v = await pickerForm.validateFields();
    try {
      await apiPut(`/api/v1/leads/${params.id}/source-product`, { productId: v.productId });
      message.success("来源商品已设置");
      setProductPickerOpen(false);
      pickerForm.resetFields();
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "设置失败");
    }
  }

  if (!lead) return null;

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <Link href="/leads">
          <Button icon={<ArrowLeftOutlined />}>返回</Button>
        </Link>
        <Typography.Title level={4} style={{ margin: 0 }} className="font-display">
          {lead.title}
        </Typography.Title>
        <LeadTypeTag type={lead.type} />
        <LeadStatusTag status={lead.status} labels={STATUS_LABELS} />
        {nextStatuses.length > 0 && (
          <Select
            placeholder="流转状态…"
            style={{ width: 150 }}
            value={null}
            onChange={changeStatus}
            options={nextStatuses.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
          />
        )}
      </Space>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title="线索信息" size="small" style={{ marginBottom: 16 }}>
            <Descriptions column={{ xs: 1, sm: 2 }} size="small">
              <Descriptions.Item label="客户">
                <Link href={`/customers/${lead.customer.id}`}>{lead.customer.name}</Link>
              </Descriptions.Item>
              <Descriptions.Item label="客户联系方式">
                {lead.customer.phone ?? lead.customer.wechat ?? "—"}
              </Descriptions.Item>
              <Descriptions.Item label="负责人">{lead.owner?.displayName ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="下次跟进">
                {lead.nextFollowUpAt ? (
                  <span style={{ color: "#B03A2E" }}>{fmtTime(lead.nextFollowUpAt)}</span>
                ) : (
                  "—"
                )}
              </Descriptions.Item>
              {lead.type === "PURCHASE" && (
                <Descriptions.Item label="购买意向" span={2}>
                  {lead.purchaseIntention ?? "—"}
                </Descriptions.Item>
              )}
              <Descriptions.Item label="备注" span={2}>
                {lead.remark ?? "—"}
              </Descriptions.Item>
            </Descriptions>
          </Card>

          <Card
            title={lead.type === "PURCHASE" ? "推荐商品" : "来源商品"}
            size="small"
            style={{ marginBottom: 16 }}
            extra={
              lead.type === "PURCHASE" ? (
                <Button
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    searchProducts("");
                    setProductPickerOpen(true);
                  }}
                >
                  添加推荐
                </Button>
              ) : sourceProduct ? (
                <Button
                  size="small"
                  danger
                  onClick={async () => {
                    await apiDelete(`/api/v1/leads/${params.id}/source-product`);
                    message.success("已解除");
                    load();
                  }}
                >
                  解除关联
                </Button>
              ) : (
                <Button
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    searchProducts("");
                    setProductPickerOpen(true);
                  }}
                >
                  设置来源商品
                </Button>
              )
            }
          >
            {lead.type === "PURCHASE" ? (
              <List
                size="small"
                dataSource={recommendations}
                locale={{ emptyText: "暂无推荐商品" }}
                renderItem={(r) => (
                  <List.Item
                    actions={[
                      <Select
                        key="s"
                        size="small"
                        variant="borderless"
                        value={r.status}
                        onChange={async (status) => {
                          await apiPatch(`/api/v1/leads/${params.id}/products/${r.productId}`, { status });
                          load();
                        }}
                        options={LEAD_PRODUCT_STATUSES.map((s) => ({ value: s, label: LEAD_PRODUCT_STATUS_LABELS[s] }))}
                        style={{ width: 110 }}
                      />,
                      <a
                        key="d"
                        style={{ color: "#B03A2E" }}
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
            ) : sourceProduct ? (
              <Space>
                <Link href={`/products/${sourceProduct.id}`}>{sourceProduct.name}</Link>
                <Tag color="gold">{PRODUCT_STATUS_LABELS[sourceProduct.status as keyof typeof PRODUCT_STATUS_LABELS] ?? sourceProduct.status}</Tag>
              </Space>
            ) : (
              <Typography.Text type="secondary">尚未关联来源商品</Typography.Text>
            )}
          </Card>

          <Card title="记录跟进" size="small">
            <Form form={fuForm} layout="vertical">
              <Space wrap>
                <Form.Item name="contactType" initialValue="WECHAT" noStyle>
                  <Select
                    style={{ width: 100 }}
                    options={CONTACT_TYPES.map((c) => ({ value: c, label: CONTACT_TYPE_LABELS[c] }))}
                  />
                </Form.Item>
                <Form.Item name="nextFollowUpAt" noStyle>
                  <DatePicker
                    showTime
                    placeholder="下次跟进时间（可清空）"
                    style={{ width: 210 }}
                  />
                </Form.Item>
              </Space>
              <Form.Item
                name="content"
                rules={[{ required: true, message: "请输入沟通内容" }]}
                style={{ marginTop: 12, marginBottom: 8 }}
              >
                <Input.TextArea rows={2} placeholder="本次沟通内容" />
              </Form.Item>
              <Form.Item name="customerFeedback" style={{ marginBottom: 8 }}>
                <Input placeholder="客户反馈（可选）" />
              </Form.Item>
              <Button type="primary" onClick={addFollowUp}>
                记录跟进
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card title={`跟进时间线（${followUps.length}）`} size="small">
            <Timeline
              items={followUps.map((f) => ({
                color: "#C9A227",
                children: (
                  <div key={f.id}>
                    <Space wrap>
                      <Tag>{CONTACT_TYPE_LABELS[f.contactType as keyof typeof CONTACT_TYPE_LABELS] ?? f.contactType}</Tag>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {fmtTime(f.createdAt)} · {f.createdByName}
                      </Typography.Text>
                    </Space>
                    <div style={{ margin: "4px 0" }}>{f.content}</div>
                    {f.customerFeedback && (
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        反馈：{f.customerFeedback}
                      </Typography.Text>
                    )}
                    {f.nextFollowUpAt && (
                      <div style={{ fontSize: 12, color: "#B03A2E" }}>
                        约定下次：{fmtTime(f.nextFollowUpAt)}
                      </div>
                    )}
                  </div>
                ),
              }))}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        title={lead.type === "PURCHASE" ? "添加推荐商品" : "设置来源商品"}
        open={productPickerOpen}
        onOk={lead.type === "PURCHASE" ? addRecommendation : confirmSetSourceProduct}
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

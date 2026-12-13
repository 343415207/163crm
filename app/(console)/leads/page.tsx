"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Radio,
  Row,
  Select,
  Space,
  Table,
  Typography,
} from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { apiGet, apiPost, ApiError, tzOffset } from "@/lib/api-client";
import {
  LEAD_TYPES,
  PURCHASE_STATUSES,
  SALE_STATUSES,
  STATUS_LABELS,
  ACTIVE_STATUSES,
} from "@/lib/leads/status";
import { LeadTypeTag, LeadStatusTag } from "@/lib/ui/status-tags";
import { FilterBar } from "@/lib/ui/page-header";

interface LeadRow {
  id: string;
  type: string;
  title: string;
  status: string;
  customerName: string;
  ownerName: string | null;
  nextFollowUpAt: string | null;
  updatedAt: string;
}

interface ListResp {
  items: LeadRow[];
  page: number;
  pageSize: number;
  total: number;
}

const fmtTime = (s: string | null) =>
  s ? new Date(s).toLocaleString("zh-CN", { hour12: false }) : "—";

export default function LeadsPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const [data, setData] = useState<ListResp>({ items: [], page: 1, pageSize: 20, total: 0 });
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<{ type?: string; status?: string; due?: string; q?: string }>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [customers, setCustomers] = useState<{ value: string; label: string }[]>([]);
  const [form] = Form.useForm();

  // 支持从 URL 初始化筛选（工作台「今日/逾期」入口直达）
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const init: { type?: string; status?: string; due?: string; q?: string } = {};
    if (sp.get("type")) init.type = sp.get("type") ?? undefined;
    if (sp.get("status")) init.status = sp.get("status") ?? undefined;
    if (sp.get("due")) init.due = sp.get("due") ?? undefined;
    if (sp.get("q")) init.q = sp.get("q") ?? undefined;
    if (Object.keys(init).length > 0) setFilters(init);
  }, []);

  const load = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ page: String(page), pageSize: "20", tzOffsetMinutes: String(tzOffset()) });
        if (filters.type) qs.set("type", filters.type);
        if (filters.status) qs.set("status", filters.status);
        if (filters.due) qs.set("due", filters.due);
        if (filters.q) qs.set("q", filters.q);
        setData(await apiGet<ListResp>(`/api/v1/leads?${qs}`));
      } finally {
        setLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const statusOptions = useMemo(() => {
    const list =
      filters.type === "PURCHASE"
        ? PURCHASE_STATUSES
        : filters.type === "SALE"
          ? SALE_STATUSES
          : [...new Set([...PURCHASE_STATUSES, ...SALE_STATUSES])];
    return list.map((s) => ({ value: s, label: STATUS_LABELS[s] }));
  }, [filters.type]);

  async function searchCustomers(q: string) {
    const resp = await apiGet<{ items: { id: string; name: string; phone: string | null }[] }>(
      `/api/v1/customers?pageSize=20${q ? `&q=${encodeURIComponent(q)}` : ""}`,
    );
    setCustomers(resp.items.map((c) => ({ value: c.id, label: `${c.name}${c.phone ? ` (${c.phone})` : ""}` })));
  }

  async function submit() {
    const v = await form.validateFields();
    try {
      // 默认新建客户 + 线索一并录入；回头客模式下直接选用已有客户
      let customerId = v.customerId;
      if (v.customerMode === "new") {
        const customer = await apiPost<{ id: string }>("/api/v1/customers", {
          name: v.customerName,
          phone: v.phone || undefined,
          wechat: v.wechat || undefined,
          source: v.source || undefined,
          tags: v.tags
            ? v.tags.split(/[,，]/).map((t: string) => t.trim()).filter(Boolean)
            : [],
          remark: v.customerRemark || undefined,
        });
        customerId = customer.id;
      }
      await apiPost("/api/v1/leads", {
        customerId,
        type: v.type,
        title: v.title,
        purchaseIntention: v.purchaseIntention,
        remark: v.leadRemark,
        nextFollowUpAt: v.nextFollowUpAt ? v.nextFollowUpAt.toISOString() : undefined,
        status: "NEW",
      });
      message.success("线索已创建");
      setModalOpen(false);
      form.resetFields();
      load(1);
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "创建失败");
    }
  }

  return (
    <Card
      title="线索"
      extra={
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            searchCustomers("");
            setModalOpen(true);
          }}
        >
          新增线索
        </Button>
      }
    >
      <FilterBar>
        <Select
          allowClear
          placeholder="类型"
          style={{ width: 110 }}
          options={LEAD_TYPES.map((t) => ({ value: t, label: t === "PURCHASE" ? "购买" : "售卖" }))}
          onChange={(v) => setFilters((f) => ({ ...f, type: v, status: undefined }))}
        />
        <Select
          allowClear
          placeholder="状态"
          style={{ width: 130 }}
          value={filters.status}
          options={statusOptions}
          onChange={(v) => setFilters((f) => ({ ...f, status: v }))}
        />
        <Select
          allowClear
          placeholder="待跟进"
          style={{ width: 110 }}
          options={[
            { value: "today", label: "今日到期" },
            { value: "overdue", label: "已逾期" },
          ]}
          onChange={(v) => setFilters((f) => ({ ...f, due: v }))}
        />
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="标题 / 客户名"
          style={{ width: 200 }}
          onPressEnter={(e) => setFilters((f) => ({ ...f, q: (e.target as HTMLInputElement).value }))}
          onChange={(e) => !e.target.value && setFilters((f) => ({ ...f, q: undefined }))}
        />
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {ACTIVE_STATUSES.PURCHASE.length + ACTIVE_STATUSES.SALE.length} 种进行中状态可被待跟进筛选
        </Typography.Text>
      </FilterBar>
      <Table<LeadRow>
        rowKey="id"
        loading={loading}
        dataSource={data.items}
        onRow={(record) => ({
          onClick: () => router.push(`/leads/${record.id}`),
          style: { cursor: "pointer" },
        })}
        pagination={{
          current: data.page,
          pageSize: data.pageSize,
          total: data.total,
          showTotal: (t) => `共 ${t} 条`,
          onChange: (p) => load(p),
        }}
        columns={[
          {
            title: "标题",
            dataIndex: "title",
            render: (title, row) => (
              <Space>
                <LeadTypeTag type={row.type} />
                <Link href={`/leads/${row.id}`}>{title}</Link>
              </Space>
            ),
          },
          { title: "客户", dataIndex: "customerName" },
          { title: "状态", dataIndex: "status", render: (s) => <LeadStatusTag status={s} labels={STATUS_LABELS} /> },
          { title: "负责人", dataIndex: "ownerName", render: (v) => v ?? "—" },
          {
            title: "下次跟进",
            dataIndex: "nextFollowUpAt",
            render: (v) => (v ? <span style={{ color: "#B03A2E" }}>{fmtTime(v)}</span> : "—"),
          },
          { title: "更新时间", dataIndex: "updatedAt", render: fmtTime },
        ]}
      />

      <Modal
        title="新增线索"
        open={modalOpen}
        onOk={submit}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
        width={640}
      >
        <Form
          form={form}
          layout="vertical"
          style={{ marginTop: 16 }}
          initialValues={{ customerMode: "new" }}
        >
          <Form.Item name="customerMode" label="客户">
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              options={[
                { value: "new", label: "新客户" },
                { value: "existing", label: "回头客" },
              ]}
            />
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(a, b) => a.customerMode !== b.customerMode}>
            {({ getFieldValue }) =>
              getFieldValue("customerMode") === "existing" ? (
                <Form.Item
                  name="customerId"
                  label="选择已有客户"
                  rules={[{ required: true, message: "请选择客户" }]}
                >
                  <Select
                    showSearch
                    filterOption={false}
                    placeholder="搜索客户姓名/手机号"
                    onSearch={searchCustomers}
                    options={customers}
                    notFoundContent="输入关键词搜索"
                  />
                </Form.Item>
              ) : (
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item
                      name="customerName"
                      label="客户姓名/昵称"
                      rules={[{ required: true, message: "请输入客户姓名" }]}
                    >
                      <Input placeholder="姓名或昵称" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="phone" label="手机号">
                      <Input placeholder="手机号（选填）" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="wechat" label="微信号">
                      <Input placeholder="微信号（选填）" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="source" label="来源">
                      <Input placeholder="闲鱼/抖音/介绍" />
                    </Form.Item>
                  </Col>
                  <Col span={24}>
                    <Form.Item name="tags" label="标签（逗号分隔）">
                      <Input placeholder="如：vip，急买" />
                    </Form.Item>
                  </Col>
                  <Col span={24}>
                    <Form.Item name="customerRemark" label="客户备注">
                      <Input.TextArea rows={2} placeholder="客户特征、偏好等（选填）" />
                    </Form.Item>
                  </Col>
                </Row>
              )
            }
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="type" label="类型" rules={[{ required: true }]}>
                <Select
                  options={LEAD_TYPES.map((t) => ({ value: t, label: t === "PURCHASE" ? "购买" : "售卖" }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="nextFollowUpAt" label="下次跟进时间">
                <DatePicker showTime style={{ width: "100%" }} placeholder="约定下次沟通（选填）" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="title" label="标题" rules={[{ required: true, message: "请输入标题" }]}>
                <Input placeholder="如：求购175化生寺" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item noStyle shouldUpdate={(a, b) => a.type !== b.type}>
            {({ getFieldValue }) =>
              getFieldValue("type") === "PURCHASE" ? (
                <Form.Item name="purchaseIntention" label="购买意向">
                  <Input.TextArea rows={2} placeholder="预算、门派、等级要求等（自由文本）" />
                </Form.Item>
              ) : null
            }
          </Form.Item>
          <Form.Item name="leadRemark" label="线索备注">
            <Input.TextArea rows={2} placeholder="线索相关备注（选填）" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

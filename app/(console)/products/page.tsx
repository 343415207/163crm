"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  App,
  Button,
  Card,
  Col,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Table,
  Tag,
  Upload,
} from "antd";
import type { UploadFile } from "antd";
import { PlusOutlined, SearchOutlined, UploadOutlined } from "@ant-design/icons";
import { apiGet, apiPost, ApiError } from "@/lib/api-client";
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABELS } from "@/lib/products/status";
import { ProductStatusTag } from "@/lib/ui/status-tags";
import { FilterBar } from "@/lib/ui/page-header";
import { uploadProductImage } from "@/lib/products/upload-client";

interface ProductRow {
  id: string;
  name: string;
  server: string | null;
  school: string | null;
  level: number | null;
  characterName: string | null;
  status: string;
  sellingPrice: string | null;
  coverImageUrl: string | null;
  updatedAt: string;
}

interface ListResp {
  items: ProductRow[];
  page: number;
  pageSize: number;
  total: number;
}

export default function ProductsPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const [data, setData] = useState<ListResp>({ items: [], page: 1, pageSize: 20, total: 0 });
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<{ q?: string; server?: string; school?: string; status?: string }>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [pendingFiles, setPendingFiles] = useState<UploadFile[]>([]);
  const [creating, setCreating] = useState(false);

  // 支持从 URL 初始化筛选（工作台状态分布直达）
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const init: { q?: string; server?: string; school?: string; status?: string } = {};
    if (sp.get("q")) init.q = sp.get("q") ?? undefined;
    if (sp.get("server")) init.server = sp.get("server") ?? undefined;
    if (sp.get("school")) init.school = sp.get("school") ?? undefined;
    if (sp.get("status")) init.status = sp.get("status") ?? undefined;
    if (Object.keys(init).length > 0) setFilters(init);
  }, []);

  const load = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ page: String(page), pageSize: "20" });
        if (filters.q) qs.set("q", filters.q);
        if (filters.server) qs.set("server", filters.server);
        if (filters.school) qs.set("school", filters.school);
        if (filters.status) qs.set("status", filters.status);
        setData(await apiGet<ListResp>(`/api/v1/products?${qs}`));
      } finally {
        setLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  async function submit() {
    const v = await form.validateFields();
    setCreating(true);
    try {
      // 建档 → 逐张直传（失败的文件提示后继续）
      const created = await apiPost<{ id: string }>("/api/v1/products", v);
      let okCount = 0;
      for (const f of pendingFiles) {
        if (!f.originFileObj) continue;
        try {
          await uploadProductImage(created.id, f.originFileObj);
          okCount++;
        } catch (e) {
          message.warning(`「${f.name}」上传失败：${e instanceof ApiError ? e.message : "未知错误"}`);
        }
      }
      message.success(
        pendingFiles.length > 0
          ? `商品已创建，${okCount}/${pendingFiles.length} 张图片上传成功`
          : "商品已创建",
      );
      setModalOpen(false);
      form.resetFields();
      setPendingFiles([]);
      load(1);
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "创建失败");
    } finally {
      setCreating(false);
    }
  }

  return (
    <Card
      title="商品"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
          录入商品
        </Button>
      }
    >
      <FilterBar>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="商品名 / 角色名 / 账号编号"
          style={{ width: 220 }}
          onPressEnter={(e) => setFilters((f) => ({ ...f, q: (e.target as HTMLInputElement).value }))}
          onChange={(e) => !e.target.value && setFilters((f) => ({ ...f, q: undefined }))}
        />
        <Input
          allowClear
          placeholder="服务器"
          style={{ width: 140 }}
          onPressEnter={(e) => setFilters((f) => ({ ...f, server: (e.target as HTMLInputElement).value }))}
          onChange={(e) => !e.target.value && setFilters((f) => ({ ...f, server: undefined }))}
        />
        <Input
          allowClear
          placeholder="门派"
          style={{ width: 120 }}
          onPressEnter={(e) => setFilters((f) => ({ ...f, school: (e.target as HTMLInputElement).value }))}
          onChange={(e) => !e.target.value && setFilters((f) => ({ ...f, school: undefined }))}
        />
        <Select
          allowClear
          placeholder="状态"
          style={{ width: 120 }}
          options={PRODUCT_STATUSES.map((s) => ({ value: s, label: PRODUCT_STATUS_LABELS[s] }))}
          onChange={(v) => setFilters((f) => ({ ...f, status: v }))}
        />
      </FilterBar>
      <Table<ProductRow>
        rowKey="id"
        loading={loading}
        dataSource={data.items}
        onRow={(record) => ({
          onClick: () => router.push(`/products/${record.id}`),
          style: { cursor: "pointer" },
        })}
        pagination={{
          current: data.page,
          pageSize: data.pageSize,
          total: data.total,
          showTotal: (t) => `共 ${t} 件`,
          onChange: (p) => load(p),
        }}
        columns={[
          {
            title: "封面",
            width: 72,
            render: (_, row) =>
              row.coverImageUrl ? (
                <Image src={row.coverImageUrl} alt={row.name} width={48} height={48} style={{ objectFit: "cover" }} />
              ) : (
                <div
                  style={{
                    width: 48,
                    height: 48,
                    background: "#F0E8D5",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#B0A488",
                    fontSize: 11,
                  }}
                >
                  无图
                </div>
              ),
          },
          {
            title: "名称",
            dataIndex: "name",
            render: (name, row) => <Link href={`/products/${row.id}`}>{name}</Link>,
          },
          { title: "服务器", dataIndex: "server", render: (v) => v ?? "—" },
          { title: "门派", dataIndex: "school", render: (v) => v ?? "—" },
          { title: "等级", dataIndex: "level", width: 70, render: (v) => v ?? "—" },
          {
            title: "售价",
            dataIndex: "sellingPrice",
            render: (v) => (v ? <Tag color="gold">¥{v}</Tag> : "—"),
          },
          {
            title: "状态",
            dataIndex: "status",
            render: (s) => <ProductStatusTag status={s} labels={PRODUCT_STATUS_LABELS} />,
          },
        ]}
      />

      <Modal
        title="录入商品"
        open={modalOpen}
        onOk={submit}
        confirmLoading={creating}
        onCancel={() => {
          setModalOpen(false);
          setPendingFiles([]);
        }}
        destroyOnClose
        width={640}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="商品名称" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如：175化生寺满修号" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item name="server" label="服务器">
                <Input placeholder="紫禁城" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="school" label="门派">
                <Input placeholder="化生寺" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="level" label="等级">
                <InputNumber min={1} max={999} placeholder="175" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="characterName" label="角色名称">
                <Input placeholder="角色名" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="sellingPrice" label="期望售价">
                <InputNumber min={0} precision={2} placeholder="8800.00" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="accountNo" label="账号编号">
                <Input placeholder="编号" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remark" label="备注">
                <Input.TextArea rows={2} placeholder="装备、宝宝情况等" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="商品图片（可多选，保存时一并上传）" style={{ marginBottom: 0 }}>
            <Upload
              multiple
              accept=".jpg,.jpeg,.png,.webp"
              listType="picture"
              fileList={pendingFiles}
              beforeUpload={() => false}
              onChange={({ fileList }) => setPendingFiles(fileList)}
            >
              <Button icon={<UploadOutlined />}>选择图片（≤10MiB/张）</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

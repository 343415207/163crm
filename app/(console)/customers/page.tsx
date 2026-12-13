"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  App,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
} from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from "@/lib/api-client";

interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  wechat: string | null;
  source: string | null;
  tags: unknown;
  leadCount: number;
  updatedAt: string;
}

interface ListResp {
  items: CustomerRow[];
  page: number;
  pageSize: number;
  total: number;
}

interface FormValues {
  name: string;
  phone?: string;
  wechat?: string;
  source?: string;
  tags?: string;
  remark?: string;
}

export default function CustomersPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const [data, setData] = useState<ListResp>({ items: [], page: 1, pageSize: 20, total: 0 });
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [form] = Form.useForm<FormValues>();

  const load = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const resp = await apiGet<ListResp>(
          `/api/v1/customers?page=${page}&pageSize=20${q ? `&q=${encodeURIComponent(q)}` : ""}`,
        );
        setData(resp);
      } finally {
        setLoading(false);
      }
    },
    [q],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  function openCreate() {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  }

  function openEdit(row: CustomerRow) {
    setEditing(row);
    form.setFieldsValue({
      name: row.name,
      phone: row.phone ?? "",
      wechat: row.wechat ?? "",
      source: row.source ?? "",
      tags: Array.isArray(row.tags) ? (row.tags as string[]).join("，") : "",
    });
    setModalOpen(true);
  }

  async function submit() {
    const values = await form.validateFields();
    const body = {
      ...values,
      tags: values.tags
        ? values.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean)
        : [],
    };
    try {
      if (editing) {
        await apiPatch(`/api/v1/customers/${editing.id}`, body);
        message.success("已保存");
      } else {
        await apiPost("/api/v1/customers", body);
        message.success("已创建");
      }
      setModalOpen(false);
      load(data.page);
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "保存失败");
    }
  }

  async function remove(row: CustomerRow) {
    await apiDelete(`/api/v1/customers/${row.id}`);
    message.success("已删除");
    load(data.page);
  }

  return (
    <Card
      title="客户"
      extra={
        <Space>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="姓名 / 手机号 / 微信号"
            style={{ width: 240 }}
            onPressEnter={(e) => setQ((e.target as HTMLInputElement).value)}
            onChange={(e) => !e.target.value && setQ("")}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增客户
          </Button>
        </Space>
      }
    >
      <Table<CustomerRow>
        rowKey="id"
        loading={loading}
        dataSource={data.items}
        onRow={(record) => ({
          onClick: () => router.push(`/customers/${record.id}`),
          style: { cursor: "pointer" },
        })}
        pagination={{
          current: data.page,
          pageSize: data.pageSize,
          total: data.total,
          showTotal: (t) => `共 ${t} 位客户`,
          onChange: (p) => load(p),
        }}
        columns={[
          {
            title: "姓名",
            dataIndex: "name",
            render: (name, row) => <Link href={`/customers/${row.id}`}>{name}</Link>,
          },
          { title: "手机号", dataIndex: "phone", render: (v) => v ?? "—" },
          { title: "微信号", dataIndex: "wechat", render: (v) => v ?? "—" },
          { title: "来源", dataIndex: "source", render: (v) => v ?? "—" },
          {
            title: "标签",
            dataIndex: "tags",
            render: (tags: unknown) =>
              Array.isArray(tags) && tags.length
                ? (tags as string[]).map((t) => <Tag key={t}>{t}</Tag>)
                : "—",
          },
          { title: "线索数", dataIndex: "leadCount", width: 80 },
          {
            title: "操作",
            width: 140,
            render: (_, row) => (
              <Space onClick={(e) => e.stopPropagation()}>
                <a onClick={() => openEdit(row)}>编辑</a>
                <Popconfirm title="确认删除该客户？" onConfirm={() => remove(row)}>
                  <a style={{ color: "#B03A2E" }}>删除</a>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={editing ? "编辑客户" : "新增客户"}
        open={modalOpen}
        onOk={submit}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="姓名/昵称" rules={[{ required: true, message: "请输入姓名" }]}>
            <Input placeholder="客户姓名或昵称" />
          </Form.Item>
          <Form.Item name="phone" label="手机号">
            <Input placeholder="手机号" />
          </Form.Item>
          <Form.Item name="wechat" label="微信号">
            <Input placeholder="微信号" />
          </Form.Item>
          <Form.Item name="source" label="来源">
            <Input placeholder="如：闲鱼、抖音、朋友介绍" />
          </Form.Item>
          <Form.Item name="tags" label="标签（逗号分隔）">
            <Input placeholder="如：vip，回头客" />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} placeholder="备注" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

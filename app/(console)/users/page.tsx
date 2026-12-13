"use client";

import { useCallback, useEffect, useState } from "react";
import {
  App,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { apiGet, apiPatch, apiPost, ApiError } from "@/lib/api-client";

interface UserRow {
  id: string;
  username: string;
  displayName: string;
  role: string;
  status: string;
  createdAt: string;
}

interface ListResp {
  items: UserRow[];
  page: number;
  pageSize: number;
  total: number;
}

export default function UsersPage() {
  const { message } = App.useApp();
  const [data, setData] = useState<ListResp>({ items: [], page: 1, pageSize: 20, total: 0 });
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [editForm] = Form.useForm();

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      setData(await apiGet<ListResp>(`/api/v1/users?page=${page}&pageSize=20`));
    } catch {
      // OPERATOR 访问仅返回自身
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  async function submit() {
    const v = await form.validateFields();
    try {
      await apiPost("/api/v1/users", v);
      message.success("用户已创建");
      setModalOpen(false);
      form.resetFields();
      load(1);
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "创建失败");
    }
  }

  function openEdit(row: UserRow) {
    setEditing(row);
    editForm.setFieldsValue({ displayName: row.displayName, role: row.role, password: "" });
    setEditOpen(true);
  }

  async function submitEdit() {
    const v = await editForm.validateFields();
    if (!editing) return;
    try {
      await apiPatch(`/api/v1/users/${editing.id}`, {
        displayName: v.displayName,
        role: v.role,
        ...(v.password ? { password: v.password } : {}),
      });
      message.success("用户已更新");
      setEditOpen(false);
      load(data.page);
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "更新失败");
    }
  }

  async function toggle(row: UserRow) {
    const status = row.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    try {
      await apiPatch(`/api/v1/users/${row.id}`, { status });
      message.success(status === "ACTIVE" ? "已启用" : "已停用");
      load(data.page);
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "操作失败");
    }
  }

  return (
    <Card
      title="系统用户"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
          新增用户
        </Button>
      }
    >
      <Table<UserRow>
        rowKey="id"
        loading={loading}
        dataSource={data.items}
        pagination={{
          current: data.page,
          pageSize: data.pageSize,
          total: data.total,
          onChange: (p) => load(p),
        }}
        columns={[
          { title: "用户名", dataIndex: "username" },
          { title: "显示名", dataIndex: "displayName" },
          {
            title: "角色",
            dataIndex: "role",
            render: (r) => (r === "ADMIN" ? <Tag color="red">管理员</Tag> : <Tag color="green">运营</Tag>),
          },
          {
            title: "状态",
            dataIndex: "status",
            render: (s, row) => (
              <Switch
                checked={s === "ACTIVE"}
                checkedChildren="启用"
                unCheckedChildren="停用"
                onChange={() => toggle(row)}
              />
            ),
          },
          {
            title: "创建时间",
            dataIndex: "createdAt",
            render: (v) => new Date(v).toLocaleString("zh-CN", { hour12: false }),
          },
          {
            title: "操作",
            width: 80,
            render: (_, row) => (
              <a onClick={() => openEdit(row)}>编辑</a>
            ),
          },
        ]}
      />
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        规则：不能停用自己；系统至少保留一个启用的管理员；运营角色仅可查看自身资料。
      </Typography.Text>

      <Modal title="新增用户" open={modalOpen} onOk={submit} onCancel={() => setModalOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: "请输入用户名" }]}>
            <Input placeholder="字母/数字/下划线，3-64 字符" />
          </Form.Item>
          <Form.Item
            name="password"
            label="初始密码"
            rules={[
              { required: true, message: "请输入密码" },
              { min: 8, message: "至少 8 位" },
            ]}
          >
            <Input.Password placeholder="至少 8 位" />
          </Form.Item>
          <Form.Item name="displayName" label="显示名" rules={[{ required: true, message: "请输入显示名" }]}>
            <Input placeholder="如：运营一号" />
          </Form.Item>
          <Form.Item name="role" label="角色" initialValue="OPERATOR" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "OPERATOR", label: "运营人员" },
                { value: "ADMIN", label: "管理员" },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`编辑用户${editing ? ` · ${editing.username}` : ""}`}
        open={editOpen}
        onOk={submitEdit}
        onCancel={() => setEditOpen(false)}
        destroyOnClose
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="displayName" label="显示名" rules={[{ required: true, message: "请输入显示名" }]}>
            <Input placeholder="显示名" />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "OPERATOR", label: "运营人员" },
                { value: "ADMIN", label: "管理员" },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="password"
            label="重置密码"
            extra="留空表示不修改密码"
            rules={[{ min: 8, message: "至少 8 位" }]}
          >
            <Input.Password placeholder="输入新密码以重置（选填）" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

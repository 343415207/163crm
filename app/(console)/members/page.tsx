"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

interface SpaceRow {
  id: string;
  slug: string;
  name: string;
}

interface MemberRow {
  memberId: string;
  userId: string;
  username: string;
  displayName: string;
  role: string;
  status: string;
}

interface MeResp {
  user: { isSuperAdmin: boolean };
  space: { id: string; name: string };
  role: string;
}

const ROLE_LABELS: Record<string, string> = {
  OWNER: "所有者",
  ADMIN: "管理员",
  OPERATOR: "运营",
};

export default function MembersPage() {
  const { message } = App.useApp();
  const [me, setMe] = useState<MeResp | null>(null);
  const [data, setData] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [spaceForm] = Form.useForm();
  const router = useRouter();
  const [credential, setCredential] = useState<{ username: string; password: string } | null>(null);

  const load = useCallback(async () => {
    if (!me?.space.id) return;
    setLoading(true);
    try {
      const resp = await apiGet<{ items: MemberRow[] }>(`/api/v1/spaces/${me.space.id}/members`);
      setData(resp.items);
    } finally {
      setLoading(false);
    }
  }, [me]);

  useEffect(() => {
    apiGet<MeResp>("/api/v1/auth/me").then((d) => setMe(d));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const isSuper = !!me?.user.isSuperAdmin;

  async function addMember() {
    const v = await form.validateFields();
    try {
      await apiPost(`/api/v1/spaces/${me!.space.id}/members`, {
        username: v.username,
        password: v.password,
        displayName: v.displayName,
        ...(isSuper && v.role ? { role: v.role } : {}),
      });
      message.success("成员已添加");
      setAddOpen(false);
      form.resetFields();
      // 凭据一次性展示，便于复制发给对方（密码仅此一次完整显示）
      setCredential({ username: v.username, password: v.password });
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "添加失败");
    }
  }

  function copyCredential() {
    if (!credential) return;
    const text = [
      "【梦号坊 · 账号台账】",
      `登录地址：${window.location.origin}`,
      `用户名：${credential.username}`,
      `初始密码：${credential.password}`,
      "登录后可联系管理员重置密码。",
    ].join("\n");
    navigator.clipboard
      .writeText(text)
      .then(() => message.success("已复制，去粘贴给对方吧"))
      .catch(() => message.warning("复制失败，请手动抄录"));
  }

  function openEdit(row: MemberRow) {
    setEditing(row);
    editForm.setFieldsValue({ displayName: row.displayName, role: row.role, password: "" });
  }

  async function submitEdit() {
    const v = await editForm.validateFields();
    if (!editing) return;
    try {
      await apiPatch(`/api/v1/spaces/${me!.space.id}/members/${editing.userId}`, {
        displayName: v.displayName,
        ...(v.role ? { role: v.role } : {}),
        ...(v.password ? { password: v.password } : {}),
      });
      message.success("已更新");
      setEditing(null);
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "更新失败");
    }
  }

  async function toggle(row: MemberRow) {
    const status = row.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    try {
      await apiPatch(`/api/v1/spaces/${me!.space.id}/members/${row.userId}`, { status });
      message.success(status === "ACTIVE" ? "已启用" : "已停用");
      load();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "操作失败");
    }
  }

  async function createSpace() {
    const v = await spaceForm.validateFields();
    try {
      const created = await apiPost<SpaceRow>("/api/v1/spaces", v);
      await apiPost("/api/v1/spaces/enter", { spaceId: created.id });
      message.success(`空间「${created.name}」已创建并进入`);
      setSpaceOpen(false);
      spaceForm.resetFields();
      router.push("/members");
      router.refresh();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "创建失败");
    }
  }

  return (
    <Card
      title={`空间与成员 · ${me?.space.name ?? ""}`}
      extra={
        <Space>
          {isSuper && (
            <Button icon={<PlusOutlined />} onClick={() => setSpaceOpen(true)}>
              创建空间
            </Button>
          )}
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
            添加成员
          </Button>
        </Space>
      }
    >
      <Table<MemberRow>
        rowKey="memberId"
        loading={loading}
        dataSource={data}
        pagination={false}
        columns={[
          { title: "用户名", dataIndex: "username" },
          { title: "显示名", dataIndex: "displayName" },
          {
            title: "角色",
            dataIndex: "role",
            render: (r) => (
              <Tag color={r === "OWNER" ? "volcano" : r === "ADMIN" ? "gold" : "green"}>
                {ROLE_LABELS[r] ?? r}
              </Tag>
            ),
          },
          ...(isSuper
            ? [
                {
                  title: "状态",
                  dataIndex: "status",
                  render: (s: string, row: MemberRow) => (
                    <Switch
                      checked={s === "ACTIVE"}
                      checkedChildren="启用"
                      unCheckedChildren="停用"
                      disabled={row.role === "OWNER"}
                      onChange={() => toggle(row)}
                    />
                  ),
                },
              ]
            : []),
          {
            title: "操作",
            width: 80,
            render: (_, row) =>
              row.role !== "OWNER" ? <a onClick={() => openEdit(row)}>编辑</a> : null,
          },
        ]}
      />
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        空间管理员可添加运营成员并重置其密码；启停账号与设置所有者由平台管理员在成员编辑中操作。
        一个账号可被加入多个空间（在各空间分别添加同名用户即可）。
      </Typography.Text>

      <Modal
        title="创建空间"
        open={spaceOpen}
        onOk={createSpace}
        onCancel={() => setSpaceOpen(false)}
        destroyOnClose
      >
        <Form form={spaceForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="空间名称" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如：李四的账号铺" autoFocus />
          </Form.Item>
          <Form.Item
            name="slug"
            label="空间标识"
            rules={[
              { required: true, message: "请输入标识" },
              { pattern: /^[a-z0-9-]+$/, message: "仅小写字母/数字/中划线" },
            ]}
            extra="用作数据库名与图片前缀，创建后不可改"
          >
            <Input placeholder="如：lisi" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="添加成员" open={addOpen} onOk={addMember} onCancel={() => setAddOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="username"
            label="用户名"
            rules={[
              { required: true, message: "请输入用户名" },
              { pattern: /^[a-zA-Z0-9_]+$/, message: "仅字母/数字/下划线" },
            ]}
          >
            <Input placeholder="全局唯一；已存在则直接加入本空间" />
          </Form.Item>
          <Form.Item name="displayName" label="显示名" rules={[{ required: true, message: "请输入显示名" }]}>
            <Input placeholder="如：运营小王" />
          </Form.Item>
          <Form.Item name="password" label="初始密码" rules={[{ required: true }, { min: 8, message: "至少 8 位" }]}>
            <Input.Password placeholder="至少 8 位" />
          </Form.Item>
          {isSuper && (
            <Form.Item name="role" label="角色" initialValue="OPERATOR">
              <Select
                options={[
                  { value: "OPERATOR", label: "运营人员" },
                  { value: "ADMIN", label: "管理员" },
                  { value: "OWNER", label: "所有者（空间主人）" },
                ]}
              />
            </Form.Item>
          )}
        </Form>
      </Modal>

      <Modal
        title={`编辑成员 · ${editing?.username ?? ""}`}
        open={!!editing}
        onOk={submitEdit}
        onCancel={() => setEditing(null)}
        destroyOnClose
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="displayName" label="显示名" rules={[{ required: true, message: "请输入显示名" }]}>
            <Input />
          </Form.Item>
          {isSuper && (
            <Form.Item name="role" label="角色">
              <Select
                options={[
                  { value: "OPERATOR", label: "运营人员" },
                  { value: "ADMIN", label: "管理员" },
                  { value: "OWNER", label: "所有者（空间主人）" },
                ]}
              />
            </Form.Item>
          )}
          <Form.Item
            name="password"
            label="重置密码"
            extra="留空表示不修改"
            rules={[{ min: 8, message: "至少 8 位" }]}
          >
            <Input.Password placeholder="输入新密码以重置（选填）" />
          </Form.Item>
        </Form>
      </Modal>
      {/* 开通成功：凭据一次性展示 */}
      <Modal
        open={!!credential}
        title="开通成功 · 请把以下信息发给对方"
        onCancel={() => setCredential(null)}
        footer={[
          <Button key="copy" type="primary" onClick={copyCredential}>
            一键复制
          </Button>,
          <Button key="close" onClick={() => setCredential(null)}>
            关闭
          </Button>,
        ]}
      >
        <div
          style={{
            background: "var(--paper-panel, #F8F4E9)",
            border: "1px solid var(--line-2, #EDE5D2)",
            borderRadius: 6,
            padding: "16px 18px",
            fontSize: 14,
            lineHeight: 2,
          }}
          className="num"
        >
          <div>登录地址：{typeof window !== "undefined" ? window.location.origin : ""}</div>
          <div>用户名：{credential?.username}</div>
          <div>
            初始密码：<span style={{ fontWeight: 700 }}>{credential?.password}</span>
          </div>
        </div>
        <Typography.Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 10 }}>
          密码仅此一次完整显示；对方忘记时由你在成员编辑中重置。
        </Typography.Text>
      </Modal>
    </Card>
  );
}

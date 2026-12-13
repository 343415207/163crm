"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { App, Button, Card, Form, Input, Modal } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { apiGet, apiPost, ApiError } from "@/lib/api-client";
import { palette as c } from "@/lib/ui/tokens";

interface SpaceRow {
  id: string;
  slug: string;
  name: string;
  role: string;
}

interface MeResp {
  user: { displayName: string; isSuperAdmin: boolean };
  space: SpaceRow | null;
  spaces: SpaceRow[];
}

export default function SpacesPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const [me, setMe] = useState<MeResp | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    apiGet<MeResp>("/api/v1/auth/me")
      .then((d) => {
        setMe(d);
        // 单空间用户不该停在这，直接进
        if (d.spaces.length === 1) {
          enter(d.spaces[0].id, d.spaces[0].name);
        }
      })
      .catch(() => router.replace("/login"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enter = useCallback(async (spaceId: string, name: string) => {
    await apiPost("/api/v1/spaces/enter", { spaceId });
    message.success(`已进入「${name}」`);
    router.replace("/workbench");
    router.refresh();
  }, [message, router]);

  async function createSpace() {
    const v = await form.validateFields();
    try {
      const created = await apiPost<SpaceRow>("/api/v1/spaces", v);
      message.success(`空间「${created.name}」已创建`);
      setCreateOpen(false);
      form.resetFields();
      enter(created.id, created.name);
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "创建失败");
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "var(--paper)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <Card style={{ width: 420 }} className="soft-shadow">
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <span className="seal" style={{ width: 42, height: 42, fontSize: 20 }}>
            梦
          </span>
          <div
            className="font-display"
            style={{ fontSize: 22, fontWeight: 700, color: c.ink, marginTop: 12, letterSpacing: 2 }}
          >
            选择要进入的空间
          </div>
          {me && (
            <div style={{ fontSize: 12, color: c.ink3, marginTop: 6 }}>
              {me.user.displayName} · {me.spaces.length} 个空间
            </div>
          )}
        </div>

        {(me?.spaces ?? []).map((s) => (
          <div
            key={s.id}
            className="clickable-lift"
            onClick={() => enter(s.id, s.name)}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "14px 16px",
              border: `1px solid ${c.line2}`,
              borderRadius: 6,
              marginBottom: 10,
              cursor: "pointer",
              background: c.card,
            }}
          >
            <span>
              <span className="font-display" style={{ fontSize: 16 }}>
                {s.name}
              </span>
              <span style={{ fontSize: 11, color: c.ink3, marginLeft: 8 }}>{s.slug}</span>
            </span>
            <span style={{ fontSize: 12, color: c.goldDeep }}>{roleLabel(s.role)}</span>
          </div>
        ))}

        {me?.user.isSuperAdmin && (
          <Button block icon={<PlusOutlined />} onClick={() => setCreateOpen(true)} style={{ marginTop: 6 }}>
            创建新空间
          </Button>
        )}
      </Card>

      <Modal
        title="创建空间"
        open={createOpen}
        onOk={createSpace}
        onCancel={() => setCreateOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="空间名称" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如：张三的账号铺" />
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
            <Input placeholder="如：zhangsan" />
          </Form.Item>
        </Form>
      </Modal>
    </main>
  );
}

function roleLabel(role: string) {
  return role === "OWNER" ? "所有者" : role === "ADMIN" ? "管理员" : "运营";
}

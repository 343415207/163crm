"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { App, Button, Card, Form, Input, Modal } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { apiGet, apiPost, ApiError } from "@/lib/api-client";
import { palette as c } from "@/lib/ui/tokens";
import { CloudEmpty } from "@/lib/ui/empty";

interface SpaceRow {
  id: string;
  slug: string;
  name: string;
  role: string;
  memberCount: number;
}

interface MeResp {
  user: { displayName: string; isSuperAdmin: boolean };
  space: { id: string; name: string } | null;
  spaces: SpaceRow[];
}

function roleLabel(role: string) {
  return role === "OWNER" ? "所有者" : role === "ADMIN" ? "管理员" : "运营";
}

export default function SpacesPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const [me, setMe] = useState<MeResp | null>(null);
  const [keyword, setKeyword] = useState("");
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

  const enter = useCallback(
    async (spaceId: string, name: string) => {
      await apiPost("/api/v1/spaces/enter", { spaceId });
      message.success(`已进入「${name}」`);
      router.replace("/workbench");
      router.refresh();
    },
    [message, router],
  );

  const filtered = useMemo(() => {
    const items = me?.spaces ?? [];
    const k = keyword.trim().toLowerCase();
    if (!k) return items;
    return items.filter(
      (s) => s.name.toLowerCase().includes(k) || s.slug.toLowerCase().includes(k),
    );
  }, [me, keyword]);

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
        alignItems: "flex-start",
        justifyContent: "center",
        padding: "8vh 24px 24px",
      }}
    >
      <div style={{ width: 480 }}>
        <Card className="soft-shadow">
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <span className="seal" style={{ width: 42, height: 42, fontSize: 20 }}>
              梦
            </span>
            <div
              className="font-display"
              style={{ fontSize: 22, fontWeight: 700, color: c.ink, marginTop: 10, letterSpacing: 2 }}
            >
              选择要进入的空间
            </div>
            {me && (
              <div style={{ fontSize: 12, color: c.ink3, marginTop: 4 }}>
                {me.user.displayName}
                {me.user.isSuperAdmin ? " · 平台管理员可进入全部空间" : ""} · 共 {me.spaces.length} 个
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <Input
              allowClear
              autoFocus
              prefix={<SearchOutlined style={{ color: c.ink3 }} />}
              placeholder="搜索空间名称或标识"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            {me?.user.isSuperAdmin && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
                创建
              </Button>
            )}
          </div>

          <div style={{ maxHeight: "56vh", overflowY: "auto" }}>
            {filtered.length === 0 ? (
              <CloudEmpty text={keyword ? "没有匹配的空间" : "暂无可进入的空间"} />
            ) : (
              filtered.map((s) => {
                const current = s.id === me?.space?.id;
                return (
                  <div
                    key={s.id}
                    className="clickable-lift"
                    onClick={() => enter(s.id, s.name)}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px 14px",
                      border: `1px solid ${current ? c.gold : c.line2}`,
                      borderRadius: 6,
                      marginBottom: 10,
                      cursor: "pointer",
                      background: c.card,
                    }}
                  >
                    <span>
                      <span style={{ display: "inline-flex", gap: 8, alignItems: "baseline" }}>
                        <span className="font-display" style={{ fontSize: 16 }}>
                          {s.name}
                        </span>
                        <span style={{ fontSize: 11, color: c.ink3 }}>{s.slug}</span>
                        {current && (
                          <span style={{ fontSize: 11, color: c.goldDeep }}>当前 ✓</span>
                        )}
                      </span>
                      <span style={{ display: "block", fontSize: 11, color: c.ink3, marginTop: 2 }}>
                        成员 {s.memberCount} · {roleLabel(s.role)}
                      </span>
                    </span>
                    <span style={{ fontSize: 12, color: c.goldDeep }}>{roleLabel(s.role)}</span>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      <Modal
        title="创建空间"
        open={createOpen}
        onOk={createSpace}
        onCancel={() => setCreateOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="空间名称" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如：张三的账号铺" autoFocus />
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

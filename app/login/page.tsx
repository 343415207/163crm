"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Form, Input, App } from "antd";
import { UserOutlined, LockOutlined } from "@ant-design/icons";
import { apiPost, ApiError } from "@/lib/api-client";

interface LoginForm {
  username: string;
  password: string;
}

/** 水墨远山主视觉（减法后：双层山影 + 金乌 + 一组归雁） */
function InkMountains() {
  return (
    <svg
      viewBox="0 0 800 500"
      preserveAspectRatio="xMidYMax slice"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      aria-hidden
    >
      {/* 远山（淡） */}
      <path
        d="M0,340 Q120,240 240,320 T480,300 T800,330 L800,500 L0,500 Z"
        fill="#8C8378"
        opacity="0.22"
      />
      {/* 近山（墨） */}
      <path
        d="M0,420 Q180,340 360,410 T800,400 L800,500 L0,500 Z"
        fill="#3B3630"
        opacity="0.82"
      />
      {/* 金乌 */}
      <circle cx="620" cy="150" r="46" fill="#C9A227" opacity="0.85" />
      {/* 归雁（一组） */}
      <path
        d="M190,118 q8,-7 16,0 M214,112 q8,-7 16,0"
        stroke="#7A7166"
        strokeWidth="1.6"
        fill="none"
        opacity="0.55"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const [loading, setLoading] = useState(false);

  async function onFinish(values: LoginForm) {
    setLoading(true);
    try {
      const resp = await apiPost<{ space: { id: string } | null }>("/api/v1/auth/login", values);
      message.success("登录成功");
      // 多空间用户先选空间；单空间已自动进入
      router.replace(resp.space ? "/workbench" : "/spaces");
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "登录失败，请重试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "flex", background: "var(--paper)" }}>
      {/* 左：国风主视觉（窄屏隐藏） */}
      <div
        className="login-hero"
        style={{
          flex: 1.15,
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 8%",
          overflow: "hidden",
        }}
      >
        <InkMountains />
        <div style={{ position: "relative", zIndex: 1 }}>
          <div className="seal" style={{ width: 46, height: 46, fontSize: 22, marginBottom: 28 }}>
            梦
          </div>
          <h1
            className="font-display"
            style={{
              fontSize: 64,
              fontWeight: 700,
              color: "var(--ink)",
              letterSpacing: 6,
              margin: "0 0 18px",
              lineHeight: 1.1,
            }}
          >
            梦号坊
          </h1>
          <p
            className="font-display"
            style={{ fontSize: 19, color: "var(--ink-2)", letterSpacing: 2, margin: 0 }}
          >
            一号一档 · 往来皆记
          </p>
          <p style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 26, letterSpacing: 1 }}>
            梦幻西游账号台账 · 客户 / 线索 / 商品 / 跟进
          </p>
        </div>
      </div>

      {/* 右：登录卡 */}
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          borderLeft: "1px solid var(--line-2)",
          background: "var(--paper-panel, #F8F4E9)",
        }}
      >
        <Card
          style={{ width: 360, boxShadow: "0 1px 2px rgba(59,54,48,.05), 0 8px 24px rgba(59,54,48,.08)" }}
          styles={{ body: { padding: "40px 34px 32px" } }}
        >
          <div style={{ marginBottom: 30 }}>
            <div
              className="font-display"
              style={{ fontSize: 24, fontWeight: 700, color: "var(--ink)", letterSpacing: 2 }}
            >
              掌柜请进
            </div>
            <div style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 6 }}>
              登录梦号坊，继续今日生意
            </div>
          </div>
          <Form<LoginForm> onFinish={onFinish} size="large">
            <Form.Item name="username" rules={[{ required: true, message: "请输入用户名" }]}>
              <Input prefix={<UserOutlined style={{ color: "var(--ink-3)" }} />} placeholder="用户名" autoFocus />
            </Form.Item>
            <Form.Item name="password" rules={[{ required: true, message: "请输入密码" }]}>
              <Input.Password prefix={<LockOutlined style={{ color: "var(--ink-3)" }} />} placeholder="密码" />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={loading}
              style={{ height: 44, fontWeight: 600, letterSpacing: 6, marginTop: 4 }}
            >
              进坊
            </Button>
          </Form>
          <div style={{ textAlign: "center", marginTop: 22, fontSize: 13 }}>
            <a href="/about" style={{ color: "var(--ink-3)" }}>
              还没有账号？<span style={{ color: "var(--ink-2)" }}>关于我们 · 联系开通</span>
            </a>
          </div>
        </Card>
      </div>

      <style>{`
        @media (max-width: 860px) {
          .login-hero { display: none !important; }
        }
      `}</style>
    </main>
  );
}

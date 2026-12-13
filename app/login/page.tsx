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

/** 分层水墨远山（纯 SVG，三层山影 + 金乌 + 雾带） */
function InkMountains() {
  return (
    <svg
      viewBox="0 0 800 500"
      preserveAspectRatio="xMidYMax slice"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      aria-hidden
    >
      <defs>
        <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5f0e4" stopOpacity="0" />
          <stop offset="1" stopColor="#f5f0e4" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      {/* 远山（淡） */}
      <path
        d="M0,340 Q120,240 240,320 T480,300 T800,330 L800,500 L0,500 Z"
        fill="#8C8378"
        opacity="0.22"
      />
      {/* 中山（金调） */}
      <path
        d="M0,400 Q160,300 320,380 T640,360 Q720,350 800,385 L800,500 L0,500 Z"
        fill="#6B6155"
        opacity="0.3"
      />
      {/* 近山（墨） */}
      <path
        d="M0,460 Q200,380 400,450 T800,430 L800,500 L0,500 Z"
        fill="#3B3630"
        opacity="0.82"
      />
      {/* 金乌 */}
      <circle cx="620" cy="150" r="46" fill="#C9A227" opacity="0.85" />
      <circle cx="620" cy="150" r="62" fill="none" stroke="#C9A227" strokeWidth="1" opacity="0.4" />
      {/* 雾带 */}
      <rect x="0" y="0" width="800" height="500" fill="url(#mist)" />
      {/* 归雁 */}
      <path d="M180,120 q8,-7 16,0 M204,114 q8,-7 16,0" stroke="#7A7166" strokeWidth="1.6" fill="none" opacity="0.55" />
      <path d="M250,95 q8,-7 16,0 M274,89 q8,-7 16,0" stroke="#7A7166" strokeWidth="1.4" fill="none" opacity="0.4" />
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
      await apiPost("/api/v1/auth/login", values);
      message.success("登录成功");
      router.replace("/workbench");
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : "登录失败，请重试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "flex", background: "#F5F0E4" }}>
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
          <div
            className="seal"
            style={{ width: 46, height: 46, fontSize: 22, marginBottom: 28 }}
          >
            梦
          </div>
          <h1
            className="font-display"
            style={{
              fontSize: 64,
              fontWeight: 700,
              color: "#3B3630",
              letterSpacing: 10,
              margin: "0 0 18px",
              lineHeight: 1.1,
            }}
          >
            梦号坊
          </h1>
          <p
            className="font-display"
            style={{ fontSize: 19, color: "#7A7166", letterSpacing: 4, margin: 0 }}
          >
            一号一档 · 往来皆记
          </p>
          <p style={{ fontSize: 13, color: "#A69C8D", marginTop: 26, letterSpacing: 1 }}>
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
          borderLeft: "1px solid #EDE5D2",
          background: "#F8F4E9",
        }}
      >
        <Card
          style={{ width: 360, boxShadow: "0 1px 2px rgba(59,54,48,.05), 0 8px 24px rgba(59,54,48,.08)" }}
          styles={{ body: { padding: "40px 34px 32px" } }}
        >
          <div style={{ marginBottom: 30 }}>
            <div
              className="font-display"
              style={{ fontSize: 24, fontWeight: 700, color: "#3B3630", letterSpacing: 2 }}
            >
              掌柜请进
            </div>
            <div style={{ fontSize: 13, color: "#A69C8D", marginTop: 6 }}>
              登录梦号坊，继续今日生意
            </div>
          </div>
          <Form<LoginForm> onFinish={onFinish} size="large">
            <Form.Item name="username" rules={[{ required: true, message: "请输入用户名" }]}>
              <Input prefix={<UserOutlined style={{ color: "#A69C8D" }} />} placeholder="用户名" autoFocus />
            </Form.Item>
            <Form.Item name="password" rules={[{ required: true, message: "请输入密码" }]}>
              <Input.Password prefix={<LockOutlined style={{ color: "#A69C8D" }} />} placeholder="密码" />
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

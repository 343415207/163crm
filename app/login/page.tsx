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
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "linear-gradient(160deg, #f7f2e7 0%, #efe4c8 55%, #e8d5ae 100%)",
        padding: 24,
      }}
    >
      <Card
        style={{ width: 380, boxShadow: "0 8px 30px rgba(59,58,54,0.18)" }}
        styles={{ body: { padding: "36px 32px 28px" } }}
      >
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div
            style={{
              fontSize: 40,
              lineHeight: 1.1,
              fontWeight: 700,
              color: "#B03A2E",
              letterSpacing: 6,
              fontFamily: '"Kaiti SC", "STKaiti", "KaiTi", serif',
            }}
          >
            163CRM
          </div>
          <div style={{ marginTop: 10, color: "#8C5A2B", letterSpacing: 2 }}>
            梦幻西游 · 账号台账
          </div>
        </div>
        <Form<LoginForm> onFinish={onFinish} size="large">
          <Form.Item name="username" rules={[{ required: true, message: "请输入用户名" }]}>
            <Input prefix={<UserOutlined />} placeholder="用户名" autoFocus />
          </Form.Item>
          <Form.Item name="password" rules={[{ required: true, message: "请输入密码" }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="密码" />
          </Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            block
            loading={loading}
            style={{ height: 44, fontWeight: 600, letterSpacing: 4 }}
          >
            登 录
          </Button>
        </Form>
      </Card>
    </main>
  );
}

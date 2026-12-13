"use client";

import { useRouter, usePathname } from "next/navigation";
import { Layout, Menu, Dropdown, App } from "antd";
import {
  DashboardOutlined,
  TeamOutlined,
  AimOutlined,
  ShopOutlined,
  UserOutlined,
  LogoutOutlined,
} from "@ant-design/icons";
import type { SessionUser } from "@/lib/auth/server";
import { apiPost } from "@/lib/api-client";

const { Sider, Header, Content } = Layout;

export function ConsoleShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { message } = App.useApp();

  const items = [
    { key: "/workbench", icon: <DashboardOutlined />, label: "工作台" },
    { key: "/customers", icon: <TeamOutlined />, label: "客户" },
    { key: "/leads", icon: <AimOutlined />, label: "线索" },
    { key: "/products", icon: <ShopOutlined />, label: "商品" },
    ...(user.role === "ADMIN"
      ? [{ key: "/users", icon: <UserOutlined />, label: "系统用户" }]
      : []),
  ];

  const selected = items.find((i) => pathname.startsWith(i.key))?.key ?? "/workbench";

  async function logout() {
    await apiPost("/api/v1/auth/logout");
    message.success("已退出");
    router.replace("/login");
  }

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider theme="dark" width={200}>
        <div
          style={{
            color: "#F3E9D2",
            fontFamily: '"Kaiti SC", "STKaiti", "KaiTi", serif',
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: 3,
            textAlign: "center",
            padding: "20px 0",
            borderBottom: "1px solid rgba(243,233,210,0.15)",
          }}
        >
          163CRM
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selected]}
          onClick={({ key }) => router.push(key)}
          items={items}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            paddingInline: 24,
          }}
        >
          <Dropdown
            menu={{
              items: [
                {
                  key: "logout",
                  icon: <LogoutOutlined />,
                  label: "退出登录",
                  onClick: logout,
                },
              ],
            }}
          >
            <span style={{ color: "#F3E9D2", cursor: "pointer" }}>
              {user.displayName}（{user.role === "ADMIN" ? "管理员" : "运营"}）
            </span>
          </Dropdown>
        </Header>
        <Content style={{ padding: 20, overflow: "auto" }}>{children}</Content>
      </Layout>
    </Layout>
  );
}

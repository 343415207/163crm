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
      <Sider theme="dark" width={208}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "18px 18px 16px",
            borderBottom: "1px solid rgba(243,233,210,0.1)",
          }}
        >
          <span className="seal" style={{ width: 34, height: 34, fontSize: 17 }}>
            梦
          </span>
          <span>
            <span
              className="font-display"
              style={{
                display: "block",
                color: "#F3E9D2",
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: 3,
                lineHeight: 1.2,
              }}
            >
              梦号坊
            </span>
            <span style={{ fontSize: 10, color: "#8C8378", letterSpacing: 1 }}>
              梦幻西游 · 账号台账
            </span>
          </span>
        </div>
        <Menu
          className="side-menu"
          theme="dark"
          mode="inline"
          selectedKeys={[selected]}
          onClick={({ key }) => router.push(key)}
          items={items}
        />
        <div
          style={{
            position: "absolute",
            bottom: 16,
            left: 0,
            right: 0,
            textAlign: "center",
            fontSize: 10,
            color: "#5C544A",
            letterSpacing: 2,
          }}
        >
          一号一档 · 往来皆记
        </div>
      </Sider>
      <Layout>
        <Header
          className="console-header"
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
            <span style={{ color: "#7A7166", cursor: "pointer", fontSize: 13 }}>
              {user.displayName}（{user.role === "ADMIN" ? "管理员" : "运营"}）
            </span>
          </Dropdown>
        </Header>
        <Content style={{ padding: 20, overflow: "auto" }}>{children}</Content>
      </Layout>
    </Layout>
  );
}

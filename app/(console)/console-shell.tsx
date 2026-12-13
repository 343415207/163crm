"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Drawer, Dropdown, Grid, Layout, Menu, App } from "antd";
import {
  DashboardOutlined,
  TeamOutlined,
  AimOutlined,
  ShopOutlined,
  UserOutlined,
  LogoutOutlined,
  MenuOutlined,
} from "@ant-design/icons";
import type { SessionUser } from "@/lib/auth/server";
import { apiPost } from "@/lib/api-client";
import { palette as c } from "@/lib/ui/tokens";

const { Sider, Header, Content } = Layout;

function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: compact ? "14px 16px" : "18px 18px 16px",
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
            color: c.nightText,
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
  );
}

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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const screens = Grid.useBreakpoint();
  // md(768px) 以下切换为抽屉导航
  const isMobile = !screens.md;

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

  const navMenu = (
    <Menu
      className="side-menu"
      theme="dark"
      mode="inline"
      selectedKeys={[selected]}
      onClick={({ key }) => {
        router.push(key);
        setDrawerOpen(false);
      }}
      items={items}
    />
  );

  return (
    <Layout style={{ minHeight: "100vh" }}>
      {!isMobile && (
        <Sider theme="dark" width={208}>
          <BrandLockup />
          {navMenu}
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
      )}
      <Drawer
        placement="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={224}
        styles={{ body: { padding: 0, background: c.night } }}
        closable={false}
      >
        <BrandLockup compact />
        {navMenu}
      </Drawer>
      <Layout>
        <Header
          className="console-header"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingInline: isMobile ? 12 : 24,
            gap: 12,
          }}
        >
          {isMobile && (
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="打开导航"
              style={{
                border: "none",
                background: "transparent",
                fontSize: 18,
                color: c.ink2,
                cursor: "pointer",
                padding: 6,
              }}
            >
              <MenuOutlined />
            </button>
          )}
          {isMobile && (
            <span className="font-display" style={{ color: c.ink, fontSize: 16, letterSpacing: 2 }}>
              梦号坊
            </span>
          )}
          <span style={{ flex: 1 }} />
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
            <span style={{ color: c.ink2, cursor: "pointer", fontSize: 13 }}>
              {user.displayName}（{user.role === "ADMIN" ? "管理员" : "运营"}）
            </span>
          </Dropdown>
        </Header>
        <Content style={{ padding: isMobile ? 12 : 20, overflow: "auto" }}>{children}</Content>
      </Layout>
    </Layout>
  );
}

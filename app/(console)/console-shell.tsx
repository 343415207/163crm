"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Drawer, Dropdown, Grid, Layout, Menu } from "antd";
import {
  DashboardOutlined,
  TeamOutlined,
  AimOutlined,
  ShopOutlined,
  UsergroupAddOutlined,
  LogoutOutlined,
  MenuOutlined,
  SwapOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import { apiPost } from "@/lib/api-client";
import { palette as c } from "@/lib/ui/tokens";

const { Sider, Header, Content } = Layout;

interface ShellProps {
  user: { id: string; username: string; displayName: string; isSuperAdmin: boolean };
  space: { id: string; slug: string; name: string; role: string };
  role: string;
  spaces: Array<{ id: string; slug: string; name: string; role: string }>;
  children: React.ReactNode;
}

function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: compact ? "14px 16px" : "18px 18px 16px",
        borderBottom: `1px solid ${c.line2}`,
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
            color: c.ink,
            fontSize: 19,
            fontWeight: 700,
            letterSpacing: 3,
            lineHeight: 1.2,
          }}
        >
          梦号坊
        </span>
        <span style={{ fontSize: 10, color: c.ink3, letterSpacing: 1 }}>
          梦幻西游 · 账号台账
        </span>
      </span>
    </div>
  );
}

export function ConsoleShell({ user, space, role, spaces, children }: ShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const isAdmin = user.isSuperAdmin || role === "OWNER" || role === "ADMIN";

  const items = [
    { key: "/workbench", icon: <DashboardOutlined />, label: "工作台" },
    { key: "/customers", icon: <TeamOutlined />, label: "客户" },
    { key: "/leads", icon: <AimOutlined />, label: "线索" },
    { key: "/products", icon: <ShopOutlined />, label: "商品" },
    ...(isAdmin ? [{ key: "/members", icon: <UsergroupAddOutlined />, label: "空间与成员" }] : []),
  ];

  const selected = items.find((i) => pathname.startsWith(i.key))?.key ?? "/workbench";

  // 仅多空间用户或超管展示切换入口；下拉最多 8 个，更多走搜索页
  const canSwitch = spaces.length > 1 || user.isSuperAdmin;
  const quickSpaces = spaces.slice(0, 8);

  async function logout() {
    await apiPost("/api/v1/auth/logout");
    // 整页跳转：清干净客户端状态与旧资源缓存（见登录页注释）
    window.location.replace("/login");
  }

  async function enterSpace(spaceId: string) {
    await apiPost("/api/v1/spaces/enter", { spaceId });
    // 整页跳转，cookie 已重写，新空间上下文全部刷新（见登录页注释）
    window.location.assign("/workbench");
  }

  const navMenu = (
    <Menu
      className="side-menu"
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
        <Sider width={208} className="paper-sider">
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
              color: c.ink3,
              letterSpacing: 2,
            }}
          >
            一号一档 · 往来皆记
            <div style={{ marginTop: 6 }}>
              <a onClick={() => router.push("/about")} style={{ fontSize: 11, letterSpacing: 1 }}>
                关于梦号坊
              </a>
            </div>
          </div>
        </Sider>
      )}
      <Drawer
        placement="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={224}
        styles={{ body: { padding: 0, background: c.side } }}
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
          {/* 当前空间 + 切换（单空间普通用户仅展示名称） */}
          {canSwitch && !isMobile ? (
            <Dropdown
              menu={{
                items: [
                  ...quickSpaces
                    .filter((s) => s.id !== space.id)
                    .map((s) => ({ key: s.id, label: s.name })),
                  ...(spaces.length > quickSpaces.length || spaces.length > 1
                    ? [{ key: "__all__", label: "全部空间…（可搜索）" }]
                    : []),
                ],
                onClick: ({ key }) => {
                  if (key === "__all__") router.push("/spaces");
                  else enterSpace(key);
                },
              }}
            >
              <span style={{ cursor: "pointer", fontSize: 13, display: "inline-flex", gap: 6, alignItems: "center" }}>
                <SwapOutlined style={{ color: c.goldDeep }} />
                <span className="font-display" style={{ fontSize: 15 }}>
                  {space.name}
                </span>
              </span>
            </Dropdown>
          ) : (
            <span className="font-display" style={{ fontSize: isMobile ? 16 : 15 }}>
              {space.name}
            </span>
          )}
          <span style={{ flex: 1 }} />
          <Dropdown
            menu={{
              items: [
                ...(canSwitch
                  ? [
                      {
                        key: "switch",
                        icon: <SwapOutlined />,
                        label: "切换空间",
                        onClick: () => router.push("/spaces"),
                      },
                    ]
                  : []),
                { key: "about", icon: <InfoCircleOutlined />, label: "关于梦号坊", onClick: () => router.push("/about") },
                { key: "logout", icon: <LogoutOutlined />, label: "退出登录", onClick: logout },
              ],
            }}
          >
            <span style={{ color: c.ink2, cursor: "pointer", fontSize: 13 }}>
              {user.displayName}
              {user.isSuperAdmin ? "（平台管理员）" : ""}
            </span>
          </Dropdown>
        </Header>
        <Content style={{ padding: isMobile ? 12 : 20, overflow: "auto" }}>{children}</Content>
      </Layout>
    </Layout>
  );
}

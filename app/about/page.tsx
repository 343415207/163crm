"use client";

import { App, Button, Card } from "antd";
import Link from "next/link";
import { WechatOutlined } from "@ant-design/icons";

const WECHAT_ID = "j343415207";

/** 水墨远山（与登录页同一视觉语言） */
function InkMountains() {
  return (
    <svg
      viewBox="0 0 800 500"
      preserveAspectRatio="xMidYMax slice"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      aria-hidden
    >
      <path d="M0,340 Q120,240 240,320 T480,300 T800,330 L800,500 L0,500 Z" fill="#8C8378" opacity="0.22" />
      <path d="M0,420 Q180,340 360,410 T800,400 L800,500 L0,500 Z" fill="#3B3630" opacity="0.82" />
      <circle cx="660" cy="120" r="38" fill="#C9A227" opacity="0.85" />
      <path d="M170,108 q8,-7 16,0 M194,102 q8,-7 16,0" stroke="#7A7166" strokeWidth="1.6" fill="none" opacity="0.55" />
    </svg>
  );
}

export default function AboutPage() {
  const { message } = App.useApp();

  function copyWechat() {
    navigator.clipboard
      .writeText(WECHAT_ID)
      .then(() => message.success("微信号已复制，去微信添加掌柜吧"))
      .catch(() => message.warning(`复制失败，请手动添加：${WECHAT_ID}`));
  }

  return (
    <main style={{ minHeight: "100vh", background: "var(--paper)", position: "relative", overflow: "hidden" }}>
      <InkMountains />

      <div
        className="about-body"
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 620,
          margin: "0 auto",
          padding: "56px 24px 180px",
        }}
      >
        {/* 品牌 */}
        <div style={{ textAlign: "center" }}>
          <div className="seal" style={{ width: 52, height: 52, fontSize: 26, margin: "0 auto 20px" }}>
            梦
          </div>
          <h1
            className="font-display"
            style={{ fontSize: 44, fontWeight: 700, color: "var(--ink)", letterSpacing: 8, margin: 0 }}
          >
            梦号坊
          </h1>
          <div
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, margin: "18px 0 14px" }}
            aria-hidden
          >
            <span style={{ width: 72, height: 1, background: "#C9A227" }} />
            <span style={{ width: 7, height: 7, background: "#C9A227", transform: "rotate(45deg)" }} />
            <span style={{ width: 72, height: 1, background: "#C9A227" }} />
          </div>
          <p style={{ fontSize: 14, color: "var(--ink-3)", letterSpacing: 3, margin: 0 }}>
            梦幻西游 · 账号商轻量CRM
          </p>
        </div>

        {/* 理念 */}
        <div style={{ textAlign: "center", margin: "44px 0 36px" }}>
          <div
            className="font-display"
            style={{ fontSize: 38, color: "var(--ink)", letterSpacing: 10, margin: 0 }}
          >
            省心，省力
          </div>
          <p className="font-display" style={{ fontSize: 16, color: "var(--ink-2)", margin: "14px 0 0", letterSpacing: 2 }}>
            一本好台账，让掌柜只管做生意
          </p>
        </div>

        {/* 理念展开 */}
        <div className="about-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Card styles={{ body: { padding: "20px 18px" } }} style={{ border: "1px solid var(--line-2)", boxShadow: "none" }}>
            <div className="font-display" style={{ fontSize: 18, color: "var(--ink)", marginBottom: 8 }}>
              省心
            </div>
            <p style={{ fontSize: 13, color: "var(--ink-2)", lineHeight: 1.9, margin: 0 }}>
              客户、线索、商品各归各位，跟进记录与状态流转全程留痕，到期提醒不漏一单，不必再翻聊天记录。
            </p>
          </Card>
          <Card styles={{ body: { padding: "20px 18px" } }} style={{ border: "1px solid var(--line-2)", boxShadow: "none" }}>
            <div className="font-display" style={{ fontSize: 18, color: "var(--ink)", marginBottom: 8 }}>
              省力
            </div>
            <p style={{ fontSize: 13, color: "var(--ink-2)", lineHeight: 1.9, margin: 0 }}>
              开号即用、无需安装；账号截图直传云端图库，随手建档随手查，换台电脑生意照常做。
            </p>
          </Card>
        </div>

        {/* 免费主张 */}
        <div
          style={{
            marginTop: 22,
            marginBottom: 14,
            padding: "18px 20px",
            borderRadius: 8,
            border: "1px solid #C9A227",
            background: "linear-gradient(180deg, #FBF6E9 0%, #F6EED8 100%)",
            textAlign: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14 }}>
            <span style={{ width: 52, height: 1, background: "#C9A227" }} aria-hidden />
            <span
              className="font-display"
              style={{ fontSize: 32, fontWeight: 700, color: "#8C5A2B", letterSpacing: 10 }}
            >
              永久免费
            </span>
            <span style={{ width: 52, height: 1, background: "#C9A227" }} aria-hidden />
          </div>
          <div style={{ fontSize: 12, color: "var(--ink-3)", marginTop: 10, letterSpacing: 1 }}>
            团队空间永久免费 · 无功能门槛 · 个性化定制另议
          </div>
        </div>

        {/* 联系掌柜 */}
        <div
          style={{
            background: "#26221D",
            borderRadius: 8,
            padding: "26px 24px 24px",
            textAlign: "center",
          }}
        >
          <div className="font-display" style={{ fontSize: 20, color: "#F3E9D2", letterSpacing: 4 }}>
            找掌柜 · <span style={{ color: "#C9A227" }}>永久免费开通</span>
          </div>
          <div style={{ fontSize: 12, color: "#F3E9D2", opacity: 0.65, marginTop: 8 }}>
            每个团队独立空间、独立数据库，资料绝不互串
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              marginTop: 18,
              flexWrap: "wrap",
            }}
          >
            <WechatOutlined style={{ color: "#7BBF6A", fontSize: 18 }} />
            <span
              className="num"
              style={{ fontSize: 22, fontWeight: 700, color: "#C9A227", letterSpacing: 1 }}
            >
              {WECHAT_ID}
            </span>
            <Button size="small" onClick={copyWechat} style={{ fontWeight: 600 }}>
              复制
            </Button>
          </div>
          <div style={{ fontSize: 12, color: "#F3E9D2", opacity: 0.55, marginTop: 12 }}>
            添加请备注「梦号坊」，当天即可为你的团队开通
          </div>
        </div>

        {/* 去向 */}
        <div style={{ textAlign: "center", marginTop: 26, fontSize: 13, display: "flex", justifyContent: "center", gap: 24 }}>
          <Link href="/workbench">进入工作台</Link>
          <Link href="/login">返回登录</Link>
        </div>
      </div>

      <div
        className="font-display"
        style={{
          position: "absolute",
          bottom: 28,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 12,
          color: "#F3E9D2",
          opacity: 0.8,
          letterSpacing: 3,
          zIndex: 1,
        }}
      >
        一号一档 · 往来皆记
      </div>

      <style>{`
        @media (max-width: 640px) {
          .about-grid { grid-template-columns: 1fr !important; }
          .about-body { padding-bottom: 150px !important; }
        }
      `}</style>
    </main>
  );
}

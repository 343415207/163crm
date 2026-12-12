"use client";

import { Card, Typography } from "antd";

const { Title, Paragraph } = Typography;

export default function Home() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <Card style={{ maxWidth: 560, textAlign: "center" }} variant="borderless">
        <Title level={2} style={{ color: "#B03A2E" }}>
          163CRM
        </Title>
        <Paragraph type="secondary">
          梦幻西游账号台账 · 骨架已就绪
          <br />
          客户、线索、商品页面将在后续任务中接入
        </Paragraph>
      </Card>
    </main>
  );
}

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 产出 standalone 运行时，供 Dockerfile 多阶段构建使用
  output: "standalone",
};

export default nextConfig;

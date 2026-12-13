import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 产出 standalone 运行时，供 Dockerfile 多阶段构建使用
  output: "standalone",
  // 原生/动态加载模块不打包，由 standalone 追踪复制
  serverExternalPackages: ["@node-rs/argon2", "cos-nodejs-sdk-v5"],
};

export default nextConfig;

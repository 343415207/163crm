# syntax=docker/dockerfile:1

# 163CRM · Next.js standalone 多阶段构建
FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma 引擎走 npmmirror 镜像下载（国内网络）
ENV PRISMA_ENGINES_MIRROR=https://registry.npmmirror.com/-/binary/prisma

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# 国内网络环境下使用 npmmirror 加速，不影响产物
RUN npm ci --registry=https://registry.npmmirror.com

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NODE_ENV=production
# 生成 Prisma Client（业务库 + 主库，npm ci 阶段无 schema 不会自动生成）
RUN npx prisma generate
RUN npx prisma generate --schema prisma/master/schema.prisma
RUN npm run build

# 一次性迁移服务：compose 里 migrate 使用该阶段执行 prisma migrate deploy
FROM base AS migrator
WORKDIR /app
RUN apk add --no-cache openssl
COPY --from=deps /app/node_modules ./node_modules
COPY prisma ./prisma
COPY scripts ./scripts
RUN npx prisma generate --schema prisma/master/schema.prisma
COPY package.json ./
CMD ["node", "scripts/migrate-all.mjs"]

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "server.js"]

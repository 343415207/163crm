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
# cache mount：npm 下载缓存跨构建持久化，lockfile 变更时只补差量
RUN --mount=type=cache,target=/root/.npm \
    npm ci --registry=https://registry.npmmirror.com

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
# 先拷 schema 生成 Prisma Client：schema 不变时该层直接命中缓存
# （生成物在 prisma/generated 与 generated/，已被 .dockerignore 排除，不会被后续 COPY 覆盖）
COPY prisma ./prisma
RUN npx prisma generate \
    && npx prisma generate --schema prisma/master/schema.prisma
COPY . .
ENV NODE_ENV=production
# cache mount：Next.js 增量编译缓存（.next/cache）跨构建持久化，只重编变更模块
# 注意：类型检查与 lint 每次构建仍完整执行，不受此缓存影响
RUN --mount=type=cache,target=/app/.next/cache \
    npm run build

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

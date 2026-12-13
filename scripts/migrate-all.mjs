// 容器内迁移入口：主库 migrate deploy + 遍历 spaces 表逐空间 migrate deploy
import { execSync } from "node:child_process";
import { PrismaClient } from "../prisma/generated/master-client/index.js";

const master = new PrismaClient();

function spaceUrl(slug) {
  const base = process.env.DATABASE_URL ?? "";
  return base.replace(/\/[^/?]+(\?|$)/, `/space_${slug}$1`);
}

async function main() {
  console.log("==> 主库迁移");
  execSync("npx prisma migrate deploy --schema prisma/master/schema.prisma", {
    stdio: "inherit",
    env: process.env,
  });

  const spaces = await master.space.findMany({ select: { slug: true } });
  if (spaces.length === 0) {
    console.log("==> 尚无空间，跳过空间库迁移（首启引导会创建默认空间）");
    return;
  }
  for (const s of spaces) {
    console.log(`==> 空间库迁移: ${s.slug}`);
    execSync("npx prisma migrate deploy", {
      stdio: "inherit",
      env: { ...process.env, SPACE_DATABASE_URL: spaceUrl(s.slug) },
    });
  }
  console.log("==> 全部迁移完成");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => master.$disconnect());

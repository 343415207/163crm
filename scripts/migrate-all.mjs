// 容器内迁移入口：主库 migrate deploy + 遍历 spaces 表逐空间 migrate deploy
// 说明：页面端「创建空间」用内嵌 SQL 建表（无迁移历史），首次容器迁移时
// 先 resolve --applied 补记历史，再统一 deploy，保证两种建库路径一致。
import { execSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { PrismaClient } from "../prisma/generated/master-client/index.js";

const master = new PrismaClient();

function spaceUrl(slug) {
  const base = process.env.DATABASE_URL ?? "";
  return base.replace(/\/[^/?]+(\?|$)/, `/space_${slug}$1`);
}

function run(cmd, env = {}) {
  execSync(cmd, { stdio: "inherit", env: { ...process.env, ...env } });
}

/** 业务迁移目录名（升序） */
function migrationNames() {
  return readdirSync("prisma/migrations")
    .filter((d) => !d.endsWith(".toml"))
    .sort();
}

function deploySpace(slug) {
  const env = { SPACE_DATABASE_URL: spaceUrl(slug) };
  try {
    run("npx prisma migrate deploy", env);
    return;
  } catch {
    console.log(`  首次接管（补记迁移历史后重试）`);
  }
  for (const name of migrationNames()) {
    try {
      execSync(`npx prisma migrate resolve --applied ${name}`, {
        stdio: "inherit",
        env: { ...process.env, ...env },
      });
    } catch {
      // 已应用过则忽略
    }
  }
  run("npx prisma migrate deploy", env);
}

async function main() {
  console.log("==> 主库迁移");
  run("npx prisma migrate deploy --schema prisma/master/schema.prisma");

  const spaces = await master.space.findMany({ select: { slug: true } });
  if (spaces.length === 0) {
    console.log("==> 尚无空间，跳过空间库迁移（首启引导会创建默认空间）");
    return;
  }
  for (const s of spaces) {
    console.log(`==> 空间库迁移: ${s.slug}`);
    deploySpace(s.slug);
  }
  console.log("==> 全部迁移完成");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => master.$disconnect());

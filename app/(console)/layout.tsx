import { redirect } from "next/navigation";
import { getConsoleContext } from "@/lib/auth/server";
import { ConsoleShell } from "./console-shell";

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getConsoleContext();
  if (!ctx.user) redirect("/login");
  // 无空间上下文（新登录多空间/切换中）→ 空间选择页
  if (!ctx.space) redirect("/spaces");
  return (
    <ConsoleShell user={ctx.user} space={ctx.space} role={ctx.role ?? "OPERATOR"} spaces={ctx.spaces}>
      {children}
    </ConsoleShell>
  );
}

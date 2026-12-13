import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/server";
import { ConsoleShell } from "./console-shell";

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <ConsoleShell user={user}>{children}</ConsoleShell>;
}

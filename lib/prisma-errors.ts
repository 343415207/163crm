/**
 * Prisma 错误识别。
 *
 * 注意：不能使用 instanceof 判断 —— 容器与本地生成的 client 可能各自持有
 * runtime 副本，类实例不一致；统一按稳定的 code 属性做鸭子类型判断。
 */
export function isPrismaError(
  e: unknown,
  code: string,
): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    typeof (e as { code?: unknown }).code === "string" &&
    (e as { code: string }).code === code
  );
}

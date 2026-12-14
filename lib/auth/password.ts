import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id 强哈希（OWASP 推荐参数：m=19456,t=2,p=1）
 */

const ARGON2_OPTS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTS);
}

/** 校验永不抛异常：哈希损坏等异常一律按不匹配处理（登录路径不允许 500） */
export async function verifyPassword(hashStr: string, plain: string): Promise<boolean> {
  try {
    return await verify(hashStr, plain);
  } catch {
    return false;
  }
}

/** 用户不存在时也执行一次校验，避免通过响应时间探测用户名是否存在。
 *  DUMMY_HASH 由同参数 hash() 生成的合法值（历史上手写常量格式非法曾致登录 500）。 */
const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$W/mnOUnJVMBAWQdaNBhuyw$3mC4p9nlLz84xr2/E1O6zFaQfAv/c3i/oJuGcj6941Q";

export async function dummyVerify(): Promise<void> {
  try {
    await verify(DUMMY_HASH, "dummy-password-timing-equalizer");
  } catch {
    // 防御性吞掉：dummy 路径绝不允许抛错
  }
}

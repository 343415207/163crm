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

export async function verifyPassword(hashStr: string, plain: string): Promise<boolean> {
  return verify(hashStr, plain);
}

/** 用户不存在时也执行一次校验，避免通过响应时间探测用户名是否存在 */
const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$decoy0000000000000000$Rdesc9J9d3u1cP0mBQ0FhXbs3uBL2YQoCVmFfCwZb6k";

export async function dummyVerify(): Promise<void> {
  await verify(DUMMY_HASH, "dummy-password-timing-equalizer");
}

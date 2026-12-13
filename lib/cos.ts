import COS from "cos-nodejs-sdk-v5";
import { randomInt } from "crypto";

/**
 * 腾讯云 COS 客户端（方案参考 car / erp 项目）
 *
 * 存储桶与 erp/car 共用，对象键统一以 COS_BASE_PATH 前缀隔离。
 * 凭证仅存于服务端环境变量，绝不下发前端；前端经预签名 URL 直传/访问。
 */

export interface CosConfig {
  secretId: string;
  secretKey: string;
  region: string;
  bucket: string;
  bucketUrl: string;
  basePath: string;
}

export class CosNotConfiguredError extends Error {
  constructor() {
    super("COS 服务未配置，请检查 COS_SECRET_ID / COS_SECRET_KEY / COS_BUCKET_NAME 等环境变量");
    this.name = "CosNotConfiguredError";
  }
}

export function getCosConfig(): CosConfig {
  const cfg: CosConfig = {
    secretId: process.env.COS_SECRET_ID ?? "",
    secretKey: process.env.COS_SECRET_KEY ?? "",
    region: process.env.COS_REGION || "ap-beijing",
    bucket: process.env.COS_BUCKET_NAME || "mengu-1251481375",
    bucketUrl:
      process.env.COS_BUCKET_URL || "https://mengu-1251481375.cos.ap-beijing.myqcloud.com",
    basePath: process.env.COS_BASE_PATH || "163crm/",
  };
  if (!cfg.secretId || !cfg.secretKey || !cfg.bucket) {
    throw new CosNotConfiguredError();
  }
  return cfg;
}

export function isCosConfigured(): boolean {
  try {
    getCosConfig();
    return true;
  } catch {
    return false;
  }
}

let client: COS | null = null;

function cos(): COS {
  if (client) return client;
  const cfg = getCosConfig();
  client = new COS({
    SecretId: cfg.secretId,
    SecretKey: cfg.secretKey,
  });
  return client;
}

/** 对象键：前缀 + [空间/] + 时间戳_随机数 + 扩展名（空间间图片隔离） */
export function generateObjectKey(fileName: string, spaceSlug?: string): string {
  const dot = fileName.lastIndexOf(".");
  const ext = dot >= 0 ? fileName.slice(dot).toLowerCase() : "";
  const cfg = getCosConfig();
  const spacePrefix = spaceSlug ? `${spaceSlug}/` : "";
  return `${cfg.basePath}${spacePrefix}${Date.now()}_${randomInt(100000, 999999)}${ext}`;
}

/** 空间对象键前缀（保存图片时的归属校验用） */
export function spaceKeyPrefix(spaceSlug?: string): string {
  const cfg = getCosConfig();
  return `${cfg.basePath}${spaceSlug ? `${spaceSlug}/` : ""}`;
}

/** 预签名上传 URL（PUT，绑定 Content-Type） */
export function presignPutUrl(
  objectKey: string,
  contentType: string,
  expires = 1800,
): Promise<string> {
  const cfg = getCosConfig();
  return new Promise((resolve, reject) => {
    cos().getObjectUrl(
      {
        Bucket: cfg.bucket,
        Region: cfg.region,
        Key: objectKey,
        Method: "PUT",
        Sign: true,
        Expires: expires,
        Headers: { "Content-Type": contentType },
      },
      (err, data) => (err ? reject(err) : resolve(data.Url)),
    );
  });
}

/** 预签名访问 URL（GET，默认 1 小时） */
export function presignGetUrl(objectKey: string, expires = 3600): Promise<string> {
  const cfg = getCosConfig();
  return new Promise((resolve, reject) => {
    cos().getObjectUrl(
      {
        Bucket: cfg.bucket,
        Region: cfg.region,
        Key: objectKey,
        Sign: true,
        Expires: expires,
      },
      (err, data) => (err ? reject(err) : resolve(data.Url)),
    );
  });
}

export interface HeadResult {
  size: number;
  contentType: string | null;
}

/** HEAD 对象：不存在返回 null */
export async function headObject(objectKey: string): Promise<HeadResult | null> {
  const cfg = getCosConfig();
  return new Promise((resolve, reject) => {
    cos().headObject(
      { Bucket: cfg.bucket, Region: cfg.region, Key: objectKey },
      (err, data) => {
        if (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404) return resolve(null);
          return reject(err);
        }
        resolve({
          size: Number(data.headers?.["content-length"] ?? 0),
          contentType: data.headers?.["content-type"] ?? null,
        });
      },
    );
  });
}

/** 删除对象；对象不存在视为成功（幂等） */
export function deleteObject(objectKey: string): Promise<void> {
  const cfg = getCosConfig();
  return new Promise((resolve, reject) => {
    cos().deleteObject(
      { Bucket: cfg.bucket, Region: cfg.region, Key: objectKey },
      (err) => {
        if (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404) return resolve();
          return reject(err);
        }
        resolve();
      },
    );
  });
}

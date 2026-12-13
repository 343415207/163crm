import { z } from "zod";

/**
 * 商品字段校验（design §4.2 products 表）
 * 金额接受字符串（两位小数）或数字，统一转两位小数字符串入库。
 */

const money = z
  .union([
    z
      .string()
      .trim()
      .regex(/^\d+(\.\d{1,2})?$/, "金额格式错误（最多两位小数）"),
    z.number().nonnegative("金额不能为负"),
  ])
  .nullable()
  .optional();

function toMoney(v: string | number | null | undefined): string | null {
  if (v === null || v === undefined) return null;
  return Number(v).toFixed(2);
}

export const ProductBody = z.object({
  name: z.string().trim().min(1, "商品名称不能为空").max(200),
  game: z.string().trim().max(80).optional().or(z.literal("")),
  server: z.string().trim().max(120).optional().or(z.literal("")),
  school: z.string().trim().max(80).optional().or(z.literal("")),
  level: z.number().int("等级须为整数").min(1, "等级须为正整数").max(999).nullable().optional(),
  characterName: z.string().trim().max(120).optional().or(z.literal("")),
  accountNo: z.string().trim().max(120).optional().or(z.literal("")),
  sellingPrice: money,
  dealPrice: money,
  remark: z.string().max(2000).optional().or(z.literal("")),
  sellerCustomerId: z.string().uuid().nullable().optional(),
});

export type ProductBodyInput = z.infer<typeof ProductBody>;

/** 转换为 Prisma 可用的金额字段（两位小数字符串或 null） */
export { toMoney };

export const ProductStatusBody = z.object({
  status: z.string().min(1, "状态不能为空"),
});

export const UploadUrlBody = z.object({
  fileName: z.string().trim().min(1, "文件名不能为空").max(255),
  contentType: z.string().trim().min(1).max(100),
});

export const SaveImageBody = z.object({
  objectKey: z.string().trim().min(1, "对象键不能为空").max(500),
  sortOrder: z.number().int().min(0).optional(),
});

export const ImageOrderBody = z.object({
  imageIds: z.array(z.string().uuid()).min(1, "排序列表不能为空").max(50),
});

/** 上传 URL 有效期（秒）与访问 URL 有效期（秒），同 erp/car 惯例 */
export const UPLOAD_URL_TTL = 1800;
export const ACCESS_URL_TTL = 3600;

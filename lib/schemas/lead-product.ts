import { z } from "zod";

export const LEAD_PRODUCT_STATUSES = [
  "RECOMMENDED",
  "INTERESTED",
  "NOT_INTERESTED",
  "NEGOTIATING",
  "DEALT",
] as const;

export const LEAD_PRODUCT_STATUS_LABELS: Record<(typeof LEAD_PRODUCT_STATUSES)[number], string> = {
  RECOMMENDED: "已推荐",
  INTERESTED: "有意向",
  NOT_INTERESTED: "无意向",
  NEGOTIATING: "议价中",
  DEALT: "已成交",
};

export const SourceProductBody = z.object({
  productId: z.string().uuid("商品 ID 格式错误"),
});

export const RecommendProductBody = z.object({
  productId: z.string().uuid("商品 ID 格式错误"),
  feedback: z.string().max(2000).optional().or(z.literal("")),
});

export const UpdateRecommendationBody = z.object({
  status: z.enum(LEAD_PRODUCT_STATUSES).optional(),
  feedback: z.string().max(2000).nullable().optional(),
}).refine((b) => Object.keys(b).length > 0, { message: "至少提供一个修改字段" });

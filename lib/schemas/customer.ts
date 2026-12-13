import { z } from "zod";

/**
 * 客户字段校验（design §4.2 customers 表约束）
 */

export const CustomerBody = z.object({
  name: z.string().trim().min(1, "客户姓名不能为空").max(120),
  phone: z
    .string()
    .trim()
    .max(40, "手机号过长")
    .regex(/^[+\-\d\s]*$/, "手机号仅支持数字、+、- 和空格")
    .optional()
    .or(z.literal("")),
  wechat: z.string().trim().max(120, "微信号过长").optional().or(z.literal("")),
  source: z.string().trim().max(80, "来源过长").optional().or(z.literal("")),
  tags: z.array(z.string().trim().min(1).max(20)).max(20, "标签最多 20 个").optional(),
  remark: z.string().max(2000, "备注过长").optional().or(z.literal("")),
});

export type CustomerBodyInput = z.infer<typeof CustomerBody>;

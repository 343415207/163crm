import { z } from "zod";
import { LEAD_TYPES, CONTACT_TYPES } from "@/lib/leads/status";

export const LeadCreateBody = z.object({
  customerId: z.string().uuid("客户 ID 格式错误"),
  type: z.enum(LEAD_TYPES),
  title: z.string().trim().min(1, "线索标题不能为空").max(200),
  purchaseIntention: z.string().max(5000).optional().or(z.literal("")),
  status: z.string().optional(),
  ownerId: z.string().uuid().nullable().optional(),
  remark: z.string().max(2000).optional().or(z.literal("")),
  nextFollowUpAt: z.string().datetime({ offset: true }).nullable().optional(),
});

export const LeadUpdateBody = z.object({
  title: z.string().trim().min(1, "线索标题不能为空").max(200).optional(),
  purchaseIntention: z.string().max(5000).nullable().optional(),
  ownerId: z.string().uuid().nullable().optional(),
  nextFollowUpAt: z.string().datetime({ offset: true }).nullable().optional(),
  remark: z.string().max(2000).nullable().optional(),
});

export const LeadStatusBody = z.object({
  status: z.string().min(1, "状态不能为空"),
});

export const FollowUpCreateBody = z.object({
  contactType: z.enum(CONTACT_TYPES),
  content: z.string().trim().min(1, "沟通内容不能为空").max(5000),
  customerFeedback: z.string().max(5000).optional().or(z.literal("")),
  /** 传值=设置，传 null=清空，缺省=保持不变 */
  nextFollowUpAt: z.string().datetime({ offset: true }).nullable().optional(),
  /** 可选：本次沟通同步流转线索状态（校验状态机） */
  leadStatus: z.string().optional(),
});

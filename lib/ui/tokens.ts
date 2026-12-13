/**
 * 色板单一来源（TS 侧）。
 *
 * 所有组件/主题从这里取色，禁止再写裸十六进制；
 * globals.css 中的 CSS 变量需与此保持同步（CSS 无法 import TS）。
 *
 * 语义（审计后收敛）：
 * - 中性面：paper（页面底）/ card（容器底）/ night（侧栏）三面
 * - 品牌强调：cinnabar 朱砂（仅主操作）、gold 鎏金（仅品牌细节与金额）
 * - 状态色：黛蓝=预定/沟通、青碧=意向、苔绿=成功、墨灰系=闲置
 */

export const palette = {
  // 中性暖灰
  ink: "#3B3630", // 一级文字
  ink2: "#7A7166", // 二级文字（AA 达标）
  ink3: "#7E7364", // 三级文字（加深至 AA；原 #A69C8D 仅作装饰线）
  line: "#E0D6BF", // 主边框
  line2: "#EDE5D2", // 次边框
  rowLine: "#F0EADC", // 列表行分隔线
  paper: "#F5F0E4", // 页面底（宣纸）
  paperPanel: "#F8F4E9", // 面板底
  card: "#FFFDF8", // 容器底
  side: "#F0E9D9", // 侧栏底（宣纸深一档，导航退后、不衬黄主区）
  night: "#26221D", // 深墨（留作品牌点缀）
  nightText: "#F3E9D2", // 深底亮字
  nightTextMuted: "#B5AA93", // 深底次亮字

  // 品牌
  cinnabar: "#A93226", // 朱砂
  gold: "#C9A227", // 鎏金（发丝线/点缀）
  goldDeep: "#8C6A1D", // 深金（金额文字）

  // 状态语义
  blueDye: "#4A6B8A", // 黛蓝：预定/沟通
  jade: "#2E6E5E", // 青碧：意向/售卖
  moss: "#5A7247", // 苔绿：成功
  idle: "#8A7E6E", // 闲置/暂停/流失（胶囊用，可读优先）
} as const;

export type Palette = typeof palette;

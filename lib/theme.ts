import type { ThemeConfig } from "antd";

/**
 * 梦号坊 · 梦幻西游国风主题
 *
 * 高级感原则（参考 shadcn 系克制风格 + 东方暖调）：
 * 1. 暖灰中性色基底，颜色只出现在该出现的地方
 * 2. 朱砂红仅用于主操作，鎏金仅用于价格/发丝线
 * 3. 层级靠字号字重，不靠彩色
 * 4. 6px 统一圆角、1px 淡金 hairline、双层柔和阴影
 */

// —— 中性暖灰阶 ——
const INK = "#3B3630"; // 一级文字
const INK_2 = "#7A7166"; // 二级文字
const INK_3 = "#A69C8D"; // 三级文字
const LINE = "#E0D6BF"; // 主边框
const LINE_2 = "#EDE5D2"; // 次边框
const PAPER = "#F5F0E4"; // 页面底（宣纸）
const PAPER_CARD = "#FFFDF8"; // 容器底
const NIGHT = "#26221D"; // 侧栏深墨

// —— 强调色（克制使用）——
const CINNABAR = "#A93226"; // 朱砂：主操作
const GOLD = "#C9A227"; // 鎏金：发丝线/点缀
const GOLD_DEEP = "#8C6A1D"; // 深金：价格文字

export const mhxyColors = { INK, INK_2, INK_3, LINE, LINE_2, PAPER, PAPER_CARD, NIGHT, CINNABAR, GOLD, GOLD_DEEP };

export const mhxyTheme: ThemeConfig = {
  token: {
    colorPrimary: CINNABAR,
    colorInfo: CINNABAR,
    colorSuccess: "#5A7247",
    colorWarning: GOLD_DEEP,
    colorError: "#8C2F2F",
    colorBgLayout: PAPER,
    colorBgContainer: PAPER_CARD,
    colorBgElevated: "#FFFEFA",
    colorTextBase: INK,
    colorText: INK,
    colorTextSecondary: INK_2,
    colorTextTertiary: INK_3,
    colorBorder: LINE,
    colorBorderSecondary: LINE_2,
    colorLink: "#8C5A2B",
    colorLinkHover: CINNABAR,
    borderRadius: 6,
    fontFamily:
      '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif',
  },
  components: {
    Layout: {
      headerBg: "transparent",
      headerHeight: 56,
      siderBg: NIGHT,
      bodyBg: PAPER,
    },
    Menu: {
      darkItemBg: NIGHT,
      darkSubMenuItemBg: NIGHT,
      darkItemColor: "#B5AA93",
      darkItemSelectedBg: "rgba(201,162,39,0.14)",
      darkItemSelectedColor: "#F3E9D2",
      darkItemHoverColor: "#F3E9D2",
      itemMarginInline: 10,
      itemBorderRadius: 6,
    },
    Table: {
      headerBg: "#F2EBDA",
      headerColor: INK_2,
      rowHoverBg: "#F6F0E2",
      headerSplitColor: "transparent",
      cellPaddingBlock: 12,
    },
    Card: {
      colorBorderSecondary: LINE_2,
    },
    Button: {
      fontWeight: 500,
    },
    Modal: {
      titleFontSize: 16,
    },
    Input: {
      colorBorder: LINE,
    },
  },
};

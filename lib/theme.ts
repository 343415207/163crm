import type { ThemeConfig } from "antd";
import { palette as c } from "@/lib/ui/tokens";

/**
 * 梦号坊 · 梦幻西游国风主题
 *
 * 原则：宣纸暖调三面 + 朱砂/鎏金双强调，克制使用；
 * 色值单一来源见 lib/ui/tokens.ts。
 */

export const mhxyTheme: ThemeConfig = {
  token: {
    colorPrimary: c.cinnabar,
    colorInfo: c.cinnabar,
    colorSuccess: c.moss,
    colorWarning: c.goldDeep,
    colorError: "#8C2F2F",
    colorBgLayout: c.paper,
    colorBgContainer: c.card,
    colorBgElevated: "#FFFEFA",
    colorTextBase: c.ink,
    colorText: c.ink,
    colorTextSecondary: c.ink2,
    colorTextTertiary: c.ink3,
    colorBorder: c.line,
    colorBorderSecondary: c.line2,
    colorLink: "#8C5A2B",
    colorLinkHover: c.cinnabar,
    borderRadius: 6,
    fontFamily:
      '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif',
  },
  components: {
    Layout: {
      headerBg: "transparent",
      headerHeight: 56,
      siderBg: c.night,
      bodyBg: c.paper,
    },
    Menu: {
      darkItemBg: c.night,
      darkSubMenuItemBg: c.night,
      darkItemColor: c.nightTextMuted,
      darkItemSelectedBg: "rgba(201,162,39,0.14)",
      darkItemSelectedColor: c.nightText,
      darkItemHoverColor: c.nightText,
      itemMarginInline: 10,
      itemBorderRadius: 6,
    },
    Table: {
      headerBg: "#F2EBDA",
      headerColor: c.ink2,
      rowHoverBg: "#F6F0E2",
      headerSplitColor: "transparent",
      cellPaddingBlock: 12,
    },
    Card: {
      colorBorderSecondary: c.line2,
    },
    Button: {
      fontWeight: 500,
    },
    Modal: {
      titleFontSize: 16,
    },
    Input: {
      colorBorder: c.line,
    },
  },
};

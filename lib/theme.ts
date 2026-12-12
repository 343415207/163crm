import type { ThemeConfig } from "antd";

/**
 * 梦幻西游国风主题
 *
 * 基调：朱砂红主色 / 鎏金辅色 / 宣纸米底 / 墨色文字。
 * 仅通过 antd 主题 token 定制，不做组件级深度换肤（见 design.md §5）。
 */
export const mhxyTheme: ThemeConfig = {
  token: {
    // 朱砂红：主按钮、链接、选中态
    colorPrimary: "#B03A2E",
    colorInfo: "#B03A2E",
    // 苔绿 / 鎏金 / 暗朱：成功、警告、错误
    colorSuccess: "#5A7247",
    colorWarning: "#C9A227",
    colorError: "#8C2F2F",
    // 宣纸米色布局底，暖白容器底
    colorBgLayout: "#F7F2E7",
    colorBgContainer: "#FFFDF6",
    colorBgElevated: "#FFFDF6",
    // 墨色文字、鎏金描边
    colorTextBase: "#3B3A36",
    colorBorder: "#D8CDB4",
    colorBorderSecondary: "#E8DFC8",
    colorLink: "#8C5A2B",
    colorLinkHover: "#B03A2E",
    borderRadius: 4,
    fontFamily:
      '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif',
  },
  components: {
    Layout: {
      headerBg: "#2E2A26",
      headerColor: "#F3E9D2",
      siderBg: "#332E28",
      bodyBg: "#F7F2E7",
    },
    Menu: {
      darkItemBg: "#332E28",
      darkItemSelectedBg: "#B03A2E",
      darkItemColor: "#C9BFA8",
      darkItemSelectedColor: "#FFFDF6",
    },
    Table: {
      headerBg: "#F0E8D5",
      headerColor: "#3B3A36",
      rowHoverBg: "#F7F2E7",
    },
  },
};

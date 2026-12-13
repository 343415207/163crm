<?php
// phpMyAdmin 定制：
// - 界面默认简体中文
// - 连接字符集 utf8mb4（全栈统一 utf8mb4：MySQL server 端、各库建库语句、
//   连接层三层一致，中文不乱码的根因保障）
$cfg['DefaultLang'] = 'zh_CN';
$cfg['Lang'] = 'zh_CN';
$cfg['Servers'][$i]['charset'] = 'utf8mb4';

// 会话超时拉长（后台翻数据别频繁掉线）
$cfg['LoginCookieValidity'] = 14400;

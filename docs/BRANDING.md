# 品牌与本地化说明

## 品牌定义

| 项目 | 值 |
| --- | --- |
| 产品名 | ReOverChat |
| 品牌图标 | `ReOverChat_ICON.png`（1070×1070，深海军蓝底 + 白色线条） |
| 品牌色（theme color） | `#0B1230`（取自图标底色） |
| 对外域名 | `https://chat.leatiny.icu` |

## 配置优先级

1. **管理后台 `/admin` 品牌设置**（实例配置，写入数据库，优先级最高）：产品名称、Logo URL、Icon URL、Favicon URL、主题色、登录页背景等。
2. **环境变量兜底**（`EnvironmentOverrides` 映射到 `instance.branding.*`）：
   - `FLUXER_APP_PRODUCT_NAME=ReOverChat`
   - `FLUXER_APP_LOGO_URL=https://chat.leatiny.icu/branding/reoverchat-icon.png`
   - `FLUXER_APP_ICON_URL=https://chat.leatiny.icu/branding/reoverchat-icon.png`
   - `FLUXER_APP_FAVICON_URL=https://chat.leatiny.icu/branding/reoverchat-favicon.png`
   - `FLUXER_APP_THEME_COLOR=#0B1230`
3. **代码默认值**：`fluxer_common/js/fluxer-config/src/ConfigLoader.ts` 中 `branding.product_name`、`passkeys.rp_name`、`bluesky.client_name` 默认为 `ReOverChat`。

环境变量 key 仍保留 `FLUXER_` 前缀（内部标识，不随品牌改名）。`/branding/` 路径由宝塔 nginx 直接映射到 `/www/wwwroot/reoverchat/assets/`，文件来源于仓库 `ReOverChat_ICON.png` 与生成的 favicon。

## 品牌资产

由 `ReOverChat_ICON.png` 生成并替换的默认资产：

| 位置 | 内容 |
| --- | --- |
| `fluxer_static/web/` | `favicon-16x16.png`、`favicon-32x32.png`、`favicon.ico`、`apple-touch-icon.png`、`android-chrome-192x192.png`、`android-chrome-512x512.png`、`mstile-150x150.png` |
| `fluxer_static/email/brand/v1/` | 邮件用 `logo-color.png`、`logo-white.png` |
| `fluxer_app/src/media/images/` | `fluxer-logo-color.svg`（嵌入图标）、`fluxer-wordmark.svg`、`fluxer-logo-wordmark-monochrome.svg`（ReOverChat 文字标识） |
| `fluxer_static/marketing/branding/` | `logo-color.svg`、`logo-white.svg`、`symbol-white.svg` |

文件名保留原内部命名（代码按路径引用），不对外展示。

## 文案替换规则（仓库源码）

扫描结果：1,505 个文件包含 `Fluxer`（43,757 处，改造前统计）。处理分三类：

**A. 已替换为 ReOverChat（649 个文件，19,945 处面向用户的字符串）**
- UI 文案、页面 `<title>`、登录/添加实例页、默认品牌名与配置默认值；
- 邮件模板变量、系统消息/DM、错误提示、应用内日志中面向用户的句子；
- 全部语言包 `fluxer_app/src/features/i18n/locales/*/messages.po`（msgid 与各语言 msgstr 同步替换，含 `zh-CN`）；
- 用户可见文件名：更新包文件名（`ReOverChat-update`）、账单 PDF 文件名（`ReOverChat-<number>.pdf`）；
- 默认品牌资产（见上）。

**B. 保留 Fluxer 字样（版权/出处/许可证）**
- 所有源文件的 `SPDX-License-Identifier`、`Copyright`、AGPL/OFL/CC 声明行；
- `LICENSE`、`NOTICE`、`fluxer_static/LICENSE`、`*/NOTICE.md`、`fluxer_static/THIRD_PARTY_LICENSES.md`；
- 上游引用 URL（`github.com/fluxerapp/fluxer`、`fluxer.com`、docs/marketing 链接等，约 1,353 处域名引用）；
- 字体族名 `Fluxer Sans / Mono / Symbols / Math / Fallback`（OFL 改名后的内嵌字体名，约 2,052 处）；
- 本仓库说明文档中对上游的归属说明。

**C. 保留不改的内部标识**
- `FLUXER_*` 环境变量与常量（约 8.5k 处）；
- `fluxer_*` 包名、crate 名、目录名、数据库表/键、API 路径（如 `/.well-known/fluxer`）、cookie、`data-flx` 属性；
- `FluxerXxx` 类型/组件名、`X-Fluxer-*` 内部 HTTP 头、桌面端 appId（`app.fluxer.*`）、构建产物名（`tools/ci` 中桌面打包产物）；
- 上游 CI/部署兼容字段（镜像名 `ghcr.io/fluxerapp/fluxer` 作为构建 BASE）。

审计清单：
- 已替换文件及处数：`docs/branding/replaced-files.txt`
- 整文件保留清单：`docs/branding/kept-files.txt`

## 中文本地化

- 界面国际化基于 Lingui，语言包为各 locale 的 `messages.po`，`zh-CN` 为完整中文翻译（419 条含产品名的词条已随本次品牌替换同步更新）。
- 构建时由 `fluxer_app` 打包流程编译语言包；设置语言为简体中文后界面与系统提示显示中文及 ReOverChat 品牌。
- 新增文案请同时更新 `en-US` 与 `zh-CN` 的 `.po`，不要在文案中写入 "Fluxer"。

## 验收检查点

- [ ] `https://chat.leatiny.icu` 页面 `<title>`、favicon、登录页 Logo 为 ReOverChat
- [ ] `/admin` 管理后台品牌页显示 ReOverChat 及图标
- [ ] 中文界面正常显示，无 "Fluxer" 产品名
- [ ] 邮件/系统 DM 模板变量渲染为 ReOverChat

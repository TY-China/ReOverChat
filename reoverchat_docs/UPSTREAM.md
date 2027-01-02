# 上游基线与归属说明

本目录是 **ReOverChat 文档站**，基于 Fluxer 官方文档站（`fluxer_docs/`）修改而来。

| 项目 | 值 |
| --- | --- |
| 上游仓库 | <https://github.com/fluxerapp/fluxer>（只读参考，不回推） |
| 上游基线 tag | `fluxer-release@2026.1231.64307` |
| 上游基线 commit | `6c7fd85eb6b8405c9842bcd83af89ddbc72af665` |
| 本仓库导入提交 | `ac5b6951`（`chore: import Fluxer baseline fluxer-release@2026.1231.64307 as ReOverChat`） |
| 上游文档目录 | `fluxer_docs/`（在本仓库中改名为 `reoverchat_docs/`） |
| 许可证 | AGPL-3.0-or-later（`../LICENSE` 与上游一致） |

## 来源与修改

- 文档正文（`src/content/docs/**`）取自上游 `fluxer_docs/src/content/docs/`，保留每个文件的
  `SPDX-License-Identifier: AGPL-3.0-or-later` 版权头与原有许可声明。
- 相对上游的改动：
  1. 目录与包名由 `fluxer_docs` 改为 `reoverchat_docs`。
  2. 面向用户的品牌名 Fluxer → ReOverChat（标题、正文、侧边栏、页脚、组件文案、Logo 图标）；
     版权头、LICENSE、NOTICE、上游 URL、`FLUXER_*` 变量、API 路径与代码示例中的内部标识保持不变。
  3. 构建方式由 `output: 'server'` + `@astrojs/node` 改为 `output: 'static'`，产物为纯静态文件，
     由宝塔 nginx 直接托管；Pagefind 搜索索引随构建生成。
  4. 移除构建期 CDN 字体拉取，改用仓库内的 Radio Canada Big 本地字体（SIL OFL 1.1）。
  5. 新增简体中文（`zh-CN`）路由与翻译；未翻译页面回退英文原文。
  6. 新增 `src/redirects.ts`：历史 URL 重定向；通配重定向在构建时导出为 nginx rewrite 规则
     （`dist/_redirects/reoverchat-docs-redirects.conf`）。
  7. 安装器 / 版本发布等运行时路由改为构建期预渲染（`prerender = true`）。

## 许可与商标

- 源码与文档保留 Fluxer 原始版权与 AGPL-3.0-or-later 声明；修改部分版权归 ReOverChat 贡献者。
- Fluxer 名称与标识归 Fluxer 项目/其权利人所有；ReOverChat 不使用 Fluxer 官方 Logo，
  仅在归属说明与兼容性标识中提及 Fluxer。
- 界面中「关于 / 页脚」标注：基于 Fluxer 文档修改、AGPL-3.0-or-later、上游出处链接。

## 构建

```sh
# 在本仓库根目录
pnpm install --filter reoverchat_docs
RCD_SITE_URL=https://chat.leatiny.icu/docs pnpm --filter reoverchat_docs build
# 产物：reoverchat_docs/dist/（含 pagefind/ 搜索索引与 _redirects/ nginx 规则）
```

环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `RCD_SITE_URL` | `https://chat.leatiny.icu/docs` | 站点公网 URL，决定 `base` 路径 |
| `FLUXER_DOCS_ENDPOINT` | 同 `RCD_SITE_URL` | 上游兼容变量名 |
| `FLUXER_DOCS_SEARCH_INDEXING` | `true` | 是否允许搜索引擎索引（`robots.txt` 与 `noindex`） |
| `RCD_OUT_DIR` | `dist` | 输出目录（相对 `reoverchat_docs/`） |

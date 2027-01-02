# ReOverChat 文档站中文化进度（zh-cn）

站点结构：`en`（根路径 `/docs/`）+ `zh-cn`（`/docs/zh-cn/`）。未翻译页面在 zh-cn 下
自动回退英文原文，并显示 Starlight 的「此内容尚不支持你的语言」提示。

术语表：[glossary.zh-CN.md](glossary.zh-CN.md)。

## 已翻译（15 页，核心页第一批）

| 英文路径 | 中文标题 |
| --- | --- |
| `index`（Introduction） | ReOverChat API 与自托管文档 |
| `404` | 页面未找到 |
| `authentication` | 认证 |
| `snowflakes` | 雪花 ID |
| `topics/rate-limits` | 速率限制 |
| `gateway/overview` | 网关概览 |
| `gateway/commands` | 客户端命令 |
| `gateway/event-filtering` | 事件过滤 |
| `gateway/threads` | 网关子区 |
| `gateway/limits-and-rate-limits` | 限制与速率限制 |
| `gateway/opcodes-and-close-codes` | 操作码与关闭码 |
| `http-api/gateway` | 网关 |
| `http-api/oauth2` | OAuth2 |
| `http-api/applications` | 应用 |
| `http-api/connections` | 连接 |

## 核心页待翻译（13 页）

按用户指定的核心范围，以下页面仍为英文回退，建议按此顺序继续：

| 优先级 | 英文路径 | 规模（行） | 备注 |
| --- | --- | --- | --- |
| 1 | `gateway/events` | ~1370 | 网关事件全集（110 个标题、大量表格） |
| 2 | `http-api/errors` | ~790 | 错误响应、状态码、校验错误与约 390 条错误码表 |
| 3 | `http-api/permissions` | ~380 | 角色与权限位、权限计算、角色路由 |
| 4 | `http-api/messages` | ~1490 | 消息（核心） |
| 5 | `http-api/webhooks` | ~1070 | Webhook（核心） |
| 6 | `http-api/guilds` | ~860 | 服务器（核心） |
| 7 | `http-api/users` | ~690 | 用户（核心） |
| 8 | `http-api/channels` | ~540 | 频道（核心） |
| 9 | `http-api/users/email-and-password` | ~510 | 邮箱与密码修改（核心） |
| 10 | `http-api/users/current-user` | ~485 | 当前用户（核心） |
| 11 | `http-api/threads` | ~410 | 子区（核心） |
| 12 | `http-api/guild-members` | ~360 | 服务器成员（核心） |
| 13 | `http-api/guild-channels` | ~180 | 服务器频道（核心） |

其余侧边栏页面（自托管/管理 API/媒体代理/语音等）保持英文回退，按模块分批翻译。

## 新增一页翻译的步骤

1. 复制英文原文到 `reoverchat_docs/src/content/docs/zh-cn/<同路径>`，
   保留 `SPDX-License-Identifier` 版权头（可在其下加一行「基于 Fluxer 文档修改……译文」）。
2. 翻译标题、描述与正文；代码块、JSON 字段、API 路径、枚举值、错误码保持英文；
   站内链接写成 `/zh-cn/...`；锚点保留英文原 id（用 `<a id="..."></a>` 放在标题前）。
3. 构建：`pnpm --filter reoverchat_docs build`（**不要**在宝塔服务器上构建）。
4. 跑检查：`pnpm --filter reoverchat_docs exec tsx scripts/CheckZhCn.ts dist`
   —— 校验 zh-cn 页面齐全、英文标题锚点未丢、无 Fluxer 产品名残留。
   如提示缺锚点：`pnpm --filter reoverchat_docs exec tsx scripts/EnsureZhAnchors.ts --write`。

## 约定与工具

| 工具 | 作用 |
| --- | --- |
| `reoverchat_docs/scripts/BuildDocs.ts` | 构建入口：astro 静态构建 → 清理 → Pagefind 索引 → nginx 重写规则 |
| `reoverchat_docs/scripts/BrandDocs.ts` | 首次品牌化替换脚本（Fluxer → ReOverChat，跳过 zh-cn 与代码/标识符） |
| `reoverchat_docs/scripts/ApplySidebarI18n.ts` | 把 `src/i18n/sidebar.zh-CN.ts` 的侧边栏中文标签注入 astro.config |
| `reoverchat_docs/scripts/HeadingIdsFromHtml.ts` | 从英文构建产物中列出标题 id（写译文时对照） |
| `reoverchat_docs/scripts/EnsureZhAnchors.ts` | 补齐译文缺失的英文标题锚点 |
| `reoverchat_docs/scripts/CheckZhCn.ts` | zh-cn 构建产物检查 |

本地构建提示：仓库的 pnpm 供应链策略（`minimumReleaseAge`）在镜像源下对 `@arborium/*`
元数据校验不稳定，本地可用 `pnpm --config.verify-deps-before-run=false --filter reoverchat_docs build`；
CI（GitHub Actions）用默认 npmjs registry 可通过。

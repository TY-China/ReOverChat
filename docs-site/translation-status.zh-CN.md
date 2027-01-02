# ReOverChat 文档站中文化进度

站点已调整为**单语言中文站点**（不再有 en 路由 / 语言切换器）：

- 中文内容直接位于 `reoverchat_docs/src/content/docs/`，站点地址为 `https://chat.leatiny.icu/docs/`；
- 旧 `/docs/zh-cn/...` 链接由 nginx 301 重定向到同一页面（去掉 `zh-cn` 段）；
- 语言切换器已移除（只剩中文，不再需要）；
- 裁剪范围：只保留 API 相关页面（`http-api/*`、`gateway/*`、`topics/*`、Getting started）；自托管 / 下载 / 管理 API / 媒体代理 / 语音已从导航移除，旧链接 301 到 `/docs/http-api/`。

术语表：[glossary.zh-CN.md](glossary.zh-CN.md)。

## 已人工翻译（15 页 + 404）

| 路径 | 中文标题 |
| --- | --- |
| `index`（简介） | ReOverChat 文档 |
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
| `http-api/permissions` | 角色与权限 |
| `http-api/guild-channels` | 服务器频道 |

## 待翻译（侧边栏范围内 48 页，Uapis 批量翻译）

**核心页（先翻）**
- `gateway/events`
- `http-api/errors`
- `http-api/messages`
- `http-api/webhooks`
- `http-api/guilds`
- `http-api/users`
- `http-api/channels`
- `http-api/threads`
- `http-api/guild-members`
- `http-api/users/current-user`
- `http-api/users/email-and-password`

**HTTP API 概览与认证资源**：`http-api/index`、`http-api/instance`、`http-api/authentication`

**Messaging**：`http-api/polls`、`http-api/thread-members`、`http-api/forums`、`http-api/read-states`、`http-api/favorites`、`http-api/memes`、`http-api/gifs`

**Guilds**：`http-api/guild-member-search`、`http-api/guild-moderation`、`http-api/guild-emojis`、`http-api/guild-stickers`、`http-api/soundboard`、`http-api/expressions`、`http-api/guild-audit-logs`

**Users**：`http-api/users/settings`、`http-api/users/settings-protobuf`、`http-api/users/mfa`、`http-api/users/relationships`、`http-api/users/notes`、`http-api/users/private-channels`、`http-api/users/push-notifications`、`http-api/users/content`、`http-api/users/gifts`、`http-api/users/data-harvest`

**Getting started**：`contributing`、`development-environment`、`code-of-conduct`

**Topics**：`topics/announcement-channels`、`topics/captcha`、`topics/uploads`、`topics/locales`、`http-api/deployment-availability`

## 用 Uapis 批量翻译

```bash
# 英文原文基线：reoverchat_docs/src/content/i18n/en/（与 docs 同路径）
cd reoverchat_docs
UAPIS_API_KEY=... pnpm exec tsx scripts/TranslateWithUapis.ts
UAPIS_PAGES="http-api/messages.mdx,gateway/events.md" pnpm exec tsx scripts/TranslateWithUapis.ts
UAPIS_DRY=1 pnpm exec tsx scripts/TranslateWithUapis.ts
```

脚本行为（`scripts/TranslateWithUapis.ts`）：

- 英文原文来自 `src/content/i18n/en/`（与 `src/content/docs/` 同路径），翻译结果写回 `src/content/docs/<路径>`；
- 已翻译页面（标题与英文不同或带 `已由 Uapis 机器翻译` 标记）自动跳过，可重复运行；
- 占位保护：代码块 / 行内代码 / `FLUXER_*` / `X-Fluxer-*` / URL / `/v1/...` API 路径 / JSON 键名 / 全大写枚举值 / JSX 标签 / 提示块标记 / markdown 链接（链接目标不动，链接文字单独翻译）；
- 按 ≤2800 字符分段（API 上限 3000），失败重试并记录（不静默丢弃）；
- 每页保留英文原标题锚点 `<a id="...">`，跨页 `#anchor` 链接继续可用；
- 限流（HTTP 429）按 `Retry-After` 退避；默认调用间隔 900ms（`UAPIS_MIN_INTERVAL_MS` 可调）；
- 进度写入 `docs-site/uapis-manifest.json`（可提交；未完成时不写该文件）。

## 构建与检查

```bash
pnpm --filter reoverchat_docs build          # astro build + pagefind + nginx 重定向规则
pnpm --filter reoverchat_docs docs:check     # scripts/CheckDocs.ts dist（单语言 / 范围 / 品牌 / 必需页面）
```

CI：`.github/workflows/reoverchat-docs.yml` 在构建后运行 `scripts/CheckDocs.ts dist`。

# ReOverChat 文档站中文化进度

站点为**单语言中文站点**（没有 en 路由与语言切换器）：

- 中文内容直接位于 `reoverchat_docs/src/content/docs/`，站点地址 `https://chat.leatiny.icu/docs/`；
- 旧 `/docs/zh-cn/...` 链接由 nginx 301 重定向到同一页面；
- 裁剪范围：只保留 API 相关页面（`http-api/*`、`gateway/*`、`topics/*`、Getting started）；自托管 / 下载 / 管理 API / 媒体代理 / 语音已从导航移除，旧链接 301 到 `/docs/http-api/`。

术语表：[glossary.zh-CN.md](glossary.zh-CN.md)。

## 一、人工翻译（16 页 + 404，质量基准）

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

## 二、本地模型翻译初稿（46 页，侧边栏全部页面已覆盖）

使用本地部署的 LibreTranslate 兼容服务（Argos `translate-en_zh` 1.9 / OPUS-MT + CTranslate2 int8，
见 [tools/README.md](tools/README.md)）批量翻译。每个草稿页：

- frontmatter 带 `mtDraft: true` 与注释「机器翻译初稿（本地 Argos 模型翻译，待人工校对）」；
- 页面标题下会显示「本页为机器翻译初稿，术语与表述仍待人工校对」提示横幅（`PageTitle.astro`）；
- 英文原标题锚点（`<a id="...">`）已保留，跨页 `#anchor` 链接可用；
- 代码块 / 行内代码 / 链接目标 / 枚举 / API 路径由占位保护保持原样，并用 `scripts/CheckTranslation.ts` 复核。

标题与描述 46 条均经人工重写（`scripts/ApplyTitlesZh.ts`）。正文为模型直译，语法与用词较生硬，
需要按 `CheckTranslation` 的缺陷清单逐页校对后再去掉 `mtDraft`。

已覆盖页面：`contributing`、`development-environment`、`code-of-conduct`、`gateway/events`、
`http-api/*`（index、instance、authentication、channels、messages、polls、threads、thread-members、
forums、read-states、favorites、memes、gifs、webhooks、guilds、guild-channels、guild-members、
guild-member-search、guild-moderation、guild-emojis、guild-stickers、soundboard、expressions、
guild-audit-logs、errors、deployment-availability、expressions）、`http-api/users/*`（users、
current-user、settings、settings-protobuf、email-and-password、mfa、relationships、notes、
private-channels、push-notifications、content、gifts、data-harvest）、`topics/*`
（announcement-channels、captcha、locales、uploads）。

### 复核结果（`scripts/CheckTranslation.ts`）

- 代码块：全部与英文原文逐字一致；
- 行内代码、链接目标、锚点：共 65 处残缺（46 页平均 1.4 处），集中在个别标识符（如
  `dark`、`coal`、`system`、`MEDIA_METADATA_ERROR`）与少数链接目标——模型在个别句子里丢弃了占位符；
- 无残留占位符（`zq<n>zq`）；
- 修复方式：运行 `pnpm --filter reoverchat_docs docs:check-translation` 得到清单，逐条对照英文原文补回，
  校对完成后删除该页 frontmatter 的 `mtDraft: true` 与首行注释。

## 三、未翻译（范围外 106 页，仍在导航之外）

自托管 / 下载 / 管理 API / 媒体代理 / 语音及未列入侧边栏的页面保持英文原文，路由保留（旧链接 301 到
`/docs/http-api/`）。

## 四、工具与流程

```bash
cd reoverchat_docs

# 1) 本地模型翻译（先启动见 docs-site/tools/README.md 的本地服务）
UAPIS_URL="http://127.0.0.1:5000/translate" pnpm exec tsx scripts/TranslateWithUapis.ts
UAPIS_PAGES="http-api/messages.mdx" pnpm exec tsx scripts/TranslateWithUapis.ts   # 指定页面
UAPIS_DRY=1 pnpm exec tsx scripts/TranslateWithUapis.ts                          # 只看计划

# 2) 术语与标点后处理（仅作用于含「机器翻译初稿」标记的页面）
pnpm run docs:postprocess

# 3) 人工标题/描述
pnpm run docs:titles

# 4) 完整性检查 / 站点构建检查
pnpm run docs:check-translation
pnpm run docs:check   # 构建后：单语言 / 裁剪范围 / 品牌残留 / 必需页面
```

翻译脚本（`scripts/TranslateWithUapis.ts`）要点：

- 英文原文来自 `src/content/i18n/en/`（与 `src/content/docs/` 同路径），译文写回 `src/content/docs/<路径>`；
- 占位保护：代码块 / 行内代码 / 链接整体（链接文字单独翻译）/ JSX 标签 / 提示块 / `FLUXER_*` / `X-Fluxer-*` /
  URL / `/v1/...` / snake_case 键 / 全大写枚举与缩写 / 表字段名；占位符 `zq<n>zq` 还原可多层嵌套；
- 表头/单元格、列表项、标题分别单独翻译；标题前插入英文 slug 锚点；
- 支持 Uapis（`{to_lang, text}`）与本地 LibreTranslate（`{q, source, target}`）两种协议；
- 每页写入 `docs-site/uapis-manifest.json` 进度，可断点重跑；`--dry` 模式 `UAPIS_DRY=1`。

## 五、构建与部署

```bash
pnpm --filter reoverchat_docs build          # astro build + pagefind + nginx 重定向规则
pnpm --filter reoverchat_docs docs:check     # scripts/CheckDocs.ts dist
```

CI：`.github/workflows/reoverchat-docs.yml` 构建并运行 `scripts/CheckDocs.ts dist`，推送
`ghcr.io/ty-china/reoverchat-docs:<tag>`；宝塔只拉镜像 `docker cp` 到 `/www/wwwroot/reoverchat-docs` 并用
现有 nginx 以 `/docs/` 静态托管（见 [deployment.md](deployment.md)）。

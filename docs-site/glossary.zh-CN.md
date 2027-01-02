# ReOverChat 文档中英术语表（zh-CN）

本表是 ReOverChat 文档站（`reoverchat_docs/`）简体中文翻译的统一用词基准。
翻译正文时以本表为准；代码块、JSON 字段、API 路径、枚举值、错误码保持英文。

## 核心术语

| 英文 | 中文 | 说明 |
| --- | --- | --- |
| Guild | 服务器 | 旧译「行会/公会」，统一为「服务器」 |
| Channel | 频道 | |
| Thread | 子区 | 论坛频道的帖子亦用「子区」；线程池等技术上下文另译 |
| Thread member | 子区成员 | |
| Forum channel | 论坛频道 | |
| Snowflake | 雪花 ID | 首次出现写「雪花 ID」，后续可简称 ID |
| Gateway | 网关 | 指 WebSocket Gateway 时保留「Gateway」或写「网关」，二者择一并通篇一致（推荐首段用 Gateway） |
| HTTP API | HTTP API | 不译 |
| Admin API | 管理 API | |
| Media Proxy | 媒体代理 | |
| Webhook | Webhook | 不译 |
| Message | 消息 | |
| Attachment | 附件 | |
| Voice / Voice server | 语音 / 语音服务器 | |
| Stage | 舞台频道的「舞台」 | stage instance → 舞台实例 |
| Soundboard | 音板 | |
| Emoji | 表情 | |
| Sticker | 贴纸 | |
| Expression | 表情与贴纸（统称） | expressions 接口的集合名 |
| Meme / Favorites | 表情包 / 收藏 | |
| Role | 角色 | |
| Permission | 权限 | |
| Invite | 邀请 | |
| Presence | 在线状态 | |
| Read state | 已读状态 | |
| Audit log | 审计日志 | |
| Presence update | 在线状态更新 | |
| Instance | 实例 | 自托管部署的一套 ReOverChat |
| Self-hosting | 自托管 | |
| Operator | 运维人员 / 实例管理员 | 视上下文 |
| Bot | 机器人 | |
| OAuth2 / Application | OAuth2 / 应用 | |
| Token | 令牌 | 首次出现「访问令牌」，后续可写 token |
| Session | 会话 | |
| Shard | 分片 | |
| Resume | 恢复 | |
| Heartbeat | 心跳 | |
| Identify | 鉴权识别（Identify） | 首次出现可保留英文 |
| Close code | 关闭码 | |
| Opcode | 操作码 | |
| Rate limit | 速率限制 | |
| Deployment availability | 部署可用性 | |
| CAPTCHA | CAPTCHA 验证 | 不译 |
| Locale | 语言区域 | |
| Upgrade / Rollback | 升级 / 回滚 | |
| Backup | 备份 | |

## 不译（保持英文）

- 代码块、命令、配置键、环境变量：`FLUXER_*`、`fluxer.env`、`fluxerd`、`rexctl` 等。
- JSON 字段名、API 路径与参数、枚举值、错误码、WebSocket opcode 名称。
- 产品与协议专名：ReOverChat、Fluxer（仅版权/出处）、LiveKit、DAVE、Protobuf、OAuth2、Bluesky、Helm、Kubernetes、Docker、Podman。
- 品牌与平台名：Discord 类专有名词按原文；Linux 发行版、NAS 品牌名保持原文。

## 品牌词处理

- 面向用户的正文、标题、导航、页脚统一写 **ReOverChat**。
- 归属说明可写「基于 Fluxer 文档修改」，仅出现在出处/许可语境。
- 上游法人/社区名（Fluxer Platform AB、Fluxer Labs、Fluxer Feedback、Fluxer Developers）保持原文。
- 上游 URL（`github.com/fluxerapp/fluxer`、`fluxer.com`、`fluxer.dev` 等）保持原文。

## 翻译规范

1. 只翻译说明文字，不翻译代码与标识符（见上）。
2. 代码块内容、HTML 标签、组件调用（`<RouteHeader .../>`、`<Tabs>` 等）保持原样。
3. Markdown 链接：链接文字翻译，链接目标保持原样（含锚点）。
4. 术语首次出现可加英文括注，例如「子区（Thread）」。
5. 未翻译页面在 zh-CN 路由下自动回退英文原文并显示「此内容尚不支持你的语言」提示。

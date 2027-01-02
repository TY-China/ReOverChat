---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: 错误
description: 错误响应、状态码以及所有错误码。
---

一个失败的请求返回一个非-2xx状态和一个有`code`和`message`的JSON正文。

<a id="error-response"></a>

## 错误回应

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| code | string | [错误代码](#api-error-codes),它从未改变。和它比对 |
| message | string | 翻译的文字给人们，你不应该分析 |
| errors? | array  [[validation error](/http-api/#validation-error-object)   object ] | 检查失败的字段，在 [校验错误](#validation-errors) 上 |

```json
{
  "code": "MISSING_PERMISSIONS",
  "message": "You don't have the permissions required to perform this action."
}
```

- 一些代码添加了[更多顶级字段](#extra-fields). 忽略任何你不认识的字段。-`message`使用账户的地块或`Accept-Language`头和[回到英语](/topics/locales/). - 每一个回应都有一个`X-Request-ID`头。报告出问题时包括它。- [OAuth2 证书](/http-api/oauth2/) 协议端点返回RFC 6749 `error`和`error_description` 字段，没有`code`或`message`.

<a id="status-codes"></a>

## 状态代码

| 状态 | 含义 | 怎么办 |
| --- | --- | --- |
| 400 | 请求无效或检查失败 | 在你再寄之前先处理好请求在 `SLOWMODE_RATE_LIMITED` 上，等待 `retry_after` 中的秒数 |
| 401 | 缺少、无效或过期，或密码签入失败 | 获取新符号并停止使用被拒绝的符号，除非`code`是`PASSKEY_AUTHENTICATION_FAILED` |
| 403 | 账户、信使或网络不允许提出这个请求 | 请检查`code`和您的权限，不要再发送同样的请求 |
| 404 | 资源或路线不存在，或者你看不到 | 请检查ID 和路线 |
| 409 | 请求与当前状态相冲突 | 获取当前状态并更改请求以匹配 |
| 423 | 另一个请求对资源有锁 | 等待 `Retry-After` 页眉中的秒数，再试一次 |
| 429 | 您的速率有限，或者另一个请求正在更改相同的资源( `RESOURCE_LOCKED` )。 | 等待以 `retry_after` 表示的秒数，可以是分数，和 [再试一次](/topics/rate-limits/) 表示的秒数 |
| 500, 502, 503, 504 | 事情失败了 | 如果发送，等待 `Retry-After` 的秒数，或使用指数回放。几经尝试就放弃吧 |

如果您的IP地址由于滥用流量而被屏蔽了一段时间，则请求返回403 `GLOBAL_IP_TEMPORARILY_BANNED` ,`expires_at` 则说当块结束时。

<a id="validation-errors"></a>

## 校验错误

当一个字段不检查时，请求会用`errors` array 返回 400 `INVALID_FORM_BODY`。每个元素都是一个失败的检查，有`path` ,`message` 和通常为`code`.

```json
{
  "code": "INVALID_FORM_BODY",
  "message": "Invalid form body.",
  "errors": [
    {
      "path": "embeds.0.title",
      "code": "STRING_LENGTH_INVALID",
      "message": "String length must be between 0 and 256 characters."
    }
  ]
}
```

`path`加入字段名和array指数并有点，如`embeds.0.title`. 一个`path` of `root`表示错误是关于整个请求。

在[修改当前用户设置](/http-api/users/settings/#modify-current-user-settings)上，可信任域，敏感内容过滤器和同步的首选项检查返回400个`VALIDATION_ERROR`,结构相同为`errors`. 其它的字段故障返回 `INVALID_FORM_BODY`。

<a id="extra-fields"></a>

## 额外字段

这些是最常见的外出领域。其它额外的字段带有返回它们的端点。

| 字段 | 含义 |
| --- | --- |
| `retry_after` ,  `global` | 在`RATE_LIMITED`上，`SLOWMODE_RATE_LIMITED`和其他冷却，等待秒。`global` 只在 `RATE_LIMITED` 上运行 |
| `required_scope` | 在 `MISSING_OAUTH_SCOPE` 上，OAuth2 范围缺少符号 |
| `has_mfa` ,  `methods` | 在`SUDO_MODE_REQUIRED`上，该账户可以给出[sudo 模式](/http-api/users/mfa/#sudo-mode)的证明 |
| `captcha_provider` ,  `altcha_challenge` | 在`CAPTCHA_REQUIRED`和`INVALID_CAPTCHA`上，[解决的挑战](/topics/captcha/)上， |
| `step_index` | 在`INVALID_REPORT_FLOW_ANSWERS`上，首个答案无效的[报告流程步骤](/http-api/reports/#report-flow-step-object)的索引 |
| `ticket` ,  `email` ,  `resend_available_in` | `IP_AUTHORIZATION_REQUIRED`上，[授权新的 IP 地址](/http-api/authentication/#log-in-with-a-password)的出站票为`true`. |
| `action` ,  `tier` ,  `need` | 在`ACCOUNT_VERIFICATION_REQUIRED`上，被拒绝的是什么和[缺少哪个步骤](/http-api/users/#account-tiers) |
| `ban_kind` ,  `expires_at` ,  `reason` | 在`GLOBAL_IP_BANNED`上，以`GLOBAL_IP_TEMPORARILY_BANNED`和`GLOBAL_NETWORK_NOT_ALLOWED`为单位，以[区块的细节](/http-api/authentication/#network-block-response)为单位。 |
| `notice` | 在`ACCOUNT_SUSPENDED_TEMPORARILY`和`ACCOUNT_SUSPENDED_PERMANENTLY`上，用于账户的[执行通知](/http-api/authentication/#enforcement-notice-object) |

<a id="api-error-codes"></a>

## API 错误代码

这些是顶级 `code` 的值，[OpenAPI 文档](/http-api/instance/#get-openapi-document) 中的 `APIErrorCode` schema。Message 栏显示英文文本，以括号显示要填写的值。返回的 `message` 有这些数值并可以在结尾处加一句。一些信息随原因而变化，表格显示的是一般信息。

| 代码 | 消息 |
| --- | --- |
| `ACCESS_DENIED` | 您无法访问此资源或功能 |
| `ACCOUNT_ALREADY_CLAIMED` | 此账户已经从其他设备中注册 |
| `ACCOUNT_BELOW_MINIMUM_AGE` | 你还没大到可以在这里开户 |
| `ACCOUNT_DELETION_UNAVAILABLE` | 你的账户或消息现在不能删除。联系支助 |
| `ACCOUNT_IDENTITY_LOCKED` | 登录方法已经设定，无法更改 |
| `ACCOUNT_LIMITED` | 您的账户上已暂停了消息 |
| `ACCOUNT_SUSPENDED_PERMANENTLY` | 此账户已永久中止 |
| `ACCOUNT_SUSPENDED_TEMPORARILY` | 这个账户暂时中止了 |
| `ACCOUNT_TOO_NEW_FOR_GUILD` | 您的账户太新了，无法在这个社区发送消息 |
| `ACCOUNT_VERIFICATION_REQUIRED` | 开你的账户来做这个 |
| `ACLS_MUST_BE_NON_EMPTY` | 空调必须是非空的 |
| `ADMIN_API_KEY_NOT_FOUND` | 找不到管理 API 密钥 |
| `ALREADY_FRIENDS` | 你已经是这个用户的朋友了 |
| `ANNOUNCEMENT_CHANNEL_REQUIRED` | 此项行动仅在公告频道中提供 |
| `BAD_GATEWAY` | 错误的网关 |
| `BAD_REQUEST` | 错误的请求 |
| `BLUESKY_OAUTH_AUTHORIZATION_FAILED` | 我们无法解决布鲁斯基的手 |
| `BLUESKY_OAUTH_NOT_ENABLED` | 此实例未启用 Bluesky 连接 |
| `BOTS_CANNOT_CREATE_GUILDS` | 波茨不能创建社区 |
| `BOTS_CANNOT_SEND_FRIEND_REQUESTS` | 波茨不能发送朋友请求 |
| `BOTS_CANNOT_VOTE` | 波茨不能在民调中投票 |
| `BOT_ALREADY_IN_GUILD` | 这个机器人已经在社区里了 |
| `BOT_IS_PRIVATE` | 这个机器人是私人的 |
| `BOT_USER_AUTH_ENDPOINT_ACCESS_DENIED` | 瓶子用户不能使用认证端点 |
| `BOT_USER_AUTH_SESSION_CREATION_DENIED` | Bot 用户无法创建 Auth 会话 |
| `BOT_USER_GENERATION_FAILED` | Bot 用户生成失败 |
| `BOT_USER_NOT_FOUND` | 找不到Bot 用户 |
| `CALL_ALREADY_EXISTS` | 此频道的呼叫已启动 |
| `CANNOT_BLOCK_SYSTEM_USER` | 您无法屏蔽系统用户 |
| `CANNOT_CHANGE_CHANNEL_TYPE` | 语音频道不能变成舞台频道，或者相反 |
| `CANNOT_EDIT_OTHER_USER_MESSAGE` | 您不能编辑另一个用户的消息 |
| `CANNOT_EDIT_POLL_MESSAGE` | 你不能编辑一个有民意调查的信息 |
| `CANNOT_END_OTHER_USERS_POLL` | 只有派出这次民意调查的人才能结束 |
| `CANNOT_EXECUTE_ON_DM` | 此动作不能用 DM 执行 |
| `CANNOT_FORWARD_POLL` | 民意调查不能传出去 |
| `CANNOT_MODIFY_SYSTEM_WEBHOOK` | 您不能编辑系统消息 |
| `CANNOT_REDEEM_PLUTONIUM_WITH_VISIONARY` | 你已经拥有一生 { premium_tier_name} |
| `CANNOT_REPORT_GUILD` | 你不能报告这个社区 |
| `CANNOT_REPORT_OWN_GUILD` | 你不能报告自己的社区 |
| `CANNOT_REPORT_OWN_MESSAGE` | 你不能自告奋勇 |
| `CANNOT_REPORT_YOURSELF` | 你不能自首，不能报到 |
| `CANNOT_SELECT_MULTIPLE_ANSWERS` | 这次民意调查只允许一个答案 |
| `CANNOT_SEND_EMPTY_MESSAGE` | 无法发送空信件 |
| `CANNOT_SEND_FRIEND_REQUEST_TO_BLOCKED_USER` | 您不能向被封锁的用户发送朋友请求 |
| `CANNOT_SEND_FRIEND_REQUEST_TO_SELF` | 你不能给自己寄朋友请求 |
| `CANNOT_SEND_MESSAGES_IN_NON_TEXT_CHANNEL` | 您无法在非文本频道发送消息 |
| `CANNOT_SEND_MESSAGES_TO_USER` | 您无法向此用户发送信件 |
| `CANNOT_SEND_POLL_IN_CHANNEL` | 你不能在这个频道里发民调 |
| `CANNOT_SEND_POLL_IN_PERSONAL_NOTES` | 你不能在私人笔记里发民意调查 |
| `CANNOT_TRANSFER_OWNERSHIP_TO_BOT` | 社区所有权不能转让给机器人 |
| `CAPTCHA_REQUIRED` | 需要核查 |
| `CHANNEL_ALREADY_FOLLOWED` | 此频道已经收到该频道的更新 |
| `CHANNEL_HAS_FOLLOWED_CHANNELS` | 删除在此发布之后的频道，然后再将其转换为公告频道 |
| `CHANNEL_HAS_THREADS` | 有线程的频道不能转换为公告频道 |
| `CHANNEL_MUST_BE_STAGE` | 频道必须是舞台频道 |
| `CHANNEL_TYPE_CONVERSION_NOT_SUPPORTED` | 只有文本和公告频道可以互相转换 |
| `CLIENT_UPDATE_REQUIRED` | 这个版本的"ReOverChat"app已经过时了。从通量器。com/下載下下載最新版本 |
| `COMMUNICATION_DISABLED` | 通讯功能被禁用 |
| `COMMUNITY_MEMBER_DMS_DISABLED` | 你和这个人分享的社区关闭了直接的信息成员谁不是朋友 |
| `CONFLICT` | 冲突 |
| `CONNECTION_ALREADY_EXISTS` | 此类型与此标识符的连接已经存在 |
| `CONNECTION_INITIATION_TOKEN_INVALID` | 连接启动令牌无效或过期 |
| `CONNECTION_INVALID_TYPE` | 不支持连接类型 |
| `CONNECTION_LIMIT_REACHED` | 您的连接不能超过 {限制} |
| `CONNECTION_NOT_FOUND` | 未知的连接 |
| `CONNECTION_VERIFICATION_FAILED` | 连接验证失败 |
| `CONTENT_BLOCKED` | 这个内容被安全系统封锁了 |
| `DATE_OF_BIRTH_ALREADY_SET` | 出生日期已经定好了 |
| `DATE_OF_BIRTH_REQUIRED` | 输入您的出生日期以继续 |
| `DELETION_FAILED` | 我们无法删除资源 |
| `DIRECT_MESSAGES_DISABLED` | 直接信件在此情况下被禁用 |
| `DIRECT_MESSAGE_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `DISCOVERY_ALREADY_APPLIED` | 此社区已申请在 Explore 中列出 |
| `DISCOVERY_APPLICATION_ALREADY_REVIEWED` | 已审查过此申请，用于 Explore |
| `DISCOVERY_APPLICATION_NOT_FOUND` | 没有找到 Explore 的应用程序 |
| `DISCOVERY_APPLICATIONS_PAUSED` | 正在暂停用于探索的应用程序 |
| `DISCOVERY_DISABLED` | 无法在此进行探索 |
| `DISCOVERY_INSUFFICIENT_MEMBERS` | 这个社区没有足够的成员在 Explore 上市 |
| `DISCOVERY_NOT_DISCOVERABLE` | 这个社区没有在探索中列出 |
| `DISCRIMINATOR_REQUIRED` | 需要歧视者 |
| `EMAIL_CODES_UNAVAILABLE` | 此实例无法发送电子邮件代码 |
| `EMAIL_CODE_RESEND_COOLDOWN` | 等一会再问另一个密码 |
| `EMAIL_DELIVERY_OFF` | 此实例不会发送电子邮件 |
| `EMAIL_SERVICE_NOT_TESTABLE` | 电子邮件服务暂时无法使用 |
| `EMAIL_UNAVAILABLE_ON_INSTANCE` | 这个实例不使用电子邮件 |
| `EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `ENFORCEMENT_ACCOUNT_CLOSED` | 这个账户是关闭的，所以不能暂停 |
| `ENFORCEMENT_DECISION_ENDED` | 这一决定已经结束 |
| `ENFORCEMENT_DECISION_OWNS_STATE` | 强制执行决定拥有这一限制 |
| `ENFORCEMENT_DECISION_REPLACED` | 后来的决定取代了这个决定，所以不能再结束了 |
| `ENFORCEMENT_DELETION_STARTED` | 此账户的删除已经开始，因此决定无法终止 |
| `EXPLICIT_CONTENT_CANNOT_BE_SENT` | 明确的内容无法发送 |
| `FEATURE_NOT_AVAILABLE_SELF_HOSTED` | 在自托管的场合没有这个功能 |
| `FEATURE_TEMPORARILY_DISABLED` | 此特性暂时禁用 |
| `FILE_SIZE_TOO_LARGE` | 文件大小太大 |
| `FOLLOW_TARGET_CONTENT_WARNING_REQUIRED` | 包含内容警告的频道的更新只能去一个成熟的频道或包含内容警告的频道 |
| `FOLLOW_TARGET_NOT_AGE_RESTRICTED` | 从成熟频道更新只能去成熟频道 |
| `FORBIDDEN` | 禁止 |
| `FORUM_TAG_NAMES_MUST_BE_UNIQUE` | 标记名称必须是独有的 |
| `FORUM_TAG_REQUIRED` | 在此频道中创建邮件需要标签 |
| `FRIENDS_DISABLED` | 朋友请求在此情况下被禁用 |
| `FRIEND_REQUEST_BLOCKED` | 用户此时不接受朋友请求 |
| `FRIEND_REQUEST_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `GATEWAY_TIMEOUT` | 网关超时 |
| `GENERAL_ERROR` | 出事了，你觉得呢？ |
| `GIFT_CODE_ALREADY_REDEEMED` | 礼品代码已经赎回 |
| `GIFT_CODE_COMMUNITY_MEMBERS_ONLY` | 只有社员才能申请这个礼物 |
| `GIFT_CODE_NON_PREMIUM_ONLY` | 这个礼物是给那些还没有 {premium_tier_name}的人的 |
| `GIFT_CODE_RECIPIENT_ONLY` | 这礼物是送给别人的 |
| `GIFT_LINK_EXPIRED` | 这个礼物链接已经过期了 |
| `GLOBAL_IP_BANNED` | { product_name} 已封锁此网络的访问 |
| `GLOBAL_IP_TEMPORARILY_BANNED` | { product_name} 已封锁此网络的访问 |
| `GLOBAL_NETWORK_NOT_ALLOWED` | { product_name} 不允许在这个网络上注册或签名。 |
| `GONE` | 不见了 |
| `GROUP_DM_MATURE_CONTENT_INELIGIBLE` | 并不是每个组都有资格获得成熟的内容 |
| `GROUP_DM_RECIPIENTS_NOT_ADDABLE` | 无法在此组 DM 中添加一个或多个选定的用户 |
| `GUILD_CREATION_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `GUILD_CREATION_PERMISSION_REQUIRED` | 这件事你没有权限创建社区 |
| `GUILD_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `GUILD_TEMPLATE_INVALID` | 社区模板数据无效或格式错误 |
| `GUILD_VERIFICATION_REQUIRED` | 申请你的账户在这个社区里说话 |
| `GUILD_VISITS_DISABLED` | 这个社区在预览前请人们加入 |
| `GUILD_VISIT_AGE_RESTRICTED` | 这个社区只供成年人使用 |
| `GUILD_VISIT_NOT_FOUND` | 你不再预览这个社区了 |
| `HANDOFF_ATTEMPTS_EXCEEDED` | 您的网络中太多的登录尝试 |
| `HANDOFF_CODE_ALREADY_USED` | 此代码已经使用 |
| `HANDOFF_CODE_EXPIRED` | Handoff 代码已过期 |
| `HARVEST_EXPIRED` | 您的数据导出请求已过期 |
| `HARVEST_FAILED` | 您的数据导出请求失败 |
| `HARVEST_NOT_READY` | 您的数据导出仍在准备中 |
| `HIDE_MEDIA_DOWNLOAD_OPTION_MEDIA_ONLY` | 隐藏媒体下载选项仅可在媒体频道使用 |
| `INSTANCE_POLICY_TRANSITION_NOT_ALLOWED` | 不允许改变这种政策 |
| `INSTANT_ACCOUNTS_DISABLED` | 现在无法从显示名创建账户 |
| `INTERNAL_SERVER_ERROR` | 内部服务器出错 |
| `INVALID_ACCOUNT_HANDOFF_NONCE` | 此注册链接无效 |
| `INVALID_ACLS_FORMAT` | 无效的ACL格式 |
| `INVALID_API_ORIGIN` | 无效的 API 来源 |
| `INVALID_AUTH_TOKEN` | 无效或过期的授权符 |
| `INVALID_BOT_FLAG` | 无效的机器人旗 |
| `INVALID_CAPTCHA` | 验证失败 |
| `INVALID_CHANNEL_TYPE` | 无效的频道类型 |
| `INVALID_CHANNEL_TYPE_FOR_CALL` | 只能用直接信息或组合模式 |
| `INVALID_DSA_REPORT_TARGET` | 无效的 DSA 报告目标 |
| `INVALID_DSA_TICKET` | 无效的DSA票 |
| `INVALID_DSA_VERIFICATION_CODE` | 无效的 DSA 核查代码 |
| `INVALID_FLAGS_FORMAT` | 无效的标志格式 |
| `INVALID_FOLLOW_TARGET_CHANNEL` | 遵循的频道只能发布到文本频道 |
| `INVALID_FORM_BODY` | 无效的窗体 |
| `INVALID_HANDOFF_CODE` | 无效的交接代码 |
| `INVALID_ORIGIN_HANDOFF_NONCE` | 签到的转帐不符合你开始的 |
| `INVALID_PERMISSIONS_INTEGER` | 权限必须是有效的 integer |
| `INVALID_PERMISSIONS_NEGATIVE` | 权限必须是非负数 |
| `INVALID_REPORT_FLOW_ANSWERS` | 这些答案与报表表不符 |
| `INVALID_REQUEST` | 无效的请求 |
| `INVALID_SIGN_IN_CODE` | 密码不对 |
| `INVALID_STREAM_KEY_FORMAT` | 无效的流密钥格式 |
| `INVALID_STREAM_THUMBNAIL_PAYLOAD` | 无效的流缩略图负载 |
| `INVALID_SYSTEM_FLAG` | 无效的系统旗 |
| `INVALID_THREAD_NOTIFICATION_SETTINGS` | 无效的子区通知设置 |
| `INVALID_TIMESTAMP` | 无效的时间戳 |
| `INVALID_TOKEN` | 无效或过期的授权符 |
| `INVALID_WEBAUTHN_AUTHENTICATION_COUNTER` | 无效的 WebAuthn 认证计数器 |
| `INVALID_WEBAUTHN_CREDENTIAL` | 校验 WebAuthn 证书失败 |
| `INVALID_WEBAUTHN_CREDENTIAL_COUNTER` | 无效的 WebAuthn 证书计数器 |
| `INVALID_WEBAUTHN_PUBLIC_KEY_FORMAT` | 无效的 WebAuthn 公钥格式 |
| `INVITES_DISABLED` | 请求已禁用 |
| `IP_AUTHORIZATION_REQUIRED` | 需要IP授权 |
| `IP_AUTHORIZATION_RESEND_COOLDOWN` | IP 授权再发送在冷却中 |
| `IP_AUTHORIZATION_RESEND_LIMIT_EXCEEDED` | IP 授权重传限制超过 |
| `IP_BAN_DECLINED` | 无法将此 IP 地址添加到块列表 |
| `IP_BAN_LINKED_TO_DECISION` | 这个网络块属于强制决定 |
| `LOCAL_SIGN_IN_METHOD_REQUIRED` | 在断开单个签名前，添加另一种签名方式，如密码或密码 |
| `MANAGED_ROLE_CANNOT_BE_ASSIGNED` | 这个角色属于一个机器人。不能用手来添加或去除成员 |
| `MANAGED_ROLE_CANNOT_BE_DELETED` | 这个角色属于一个机器人。从社区取出机器人删除 |
| `MAX_ACTIVE_THREADS` | 此社区处于 { counts} 的有效线程限制 |
| `MAX_APPLICATIONS` | 您不能有超过 {limit} 的应用程序 |
| `MAX_BADGES` | 限制为 {count} 徽章 |
| `MAX_CATEGORY_CHANNELS` | 您不能有超过 { counts} 类频道 |
| `MAX_EMOJIS` | 不可超过 {count} emojis 的 |
| `MAX_FORUM_TAGS` | 此频道的标记限制为 { counts} |
| `MAX_FRIENDS` | 你不能有超过 {算} 朋友 |
| `MAX_GROUP_DMS` | 您不能拥有超过 {count} 组 DMs |
| `MAX_GROUP_DM_RECIPIENTS` | 您不能超过 { counter} 组 DM 收件人 |
| `MAX_GUILDS` | 您不能拥有超过 { counts} 社区 |
| `MAX_GUILD_CHANNELS` | 您无法拥有超过 {counts} 社区频道 |
| `MAX_GUILD_MEMBERS` | 您不能超过 {count} 社区成员。 |
| `MAX_GUILD_ROLES` | 您不能有超过 {计算} 社区角色 |
| `MAX_GUILD_SOUNDBOARD_SOUNDS` | 您不能有 {count} 音板的声音 |
| `MAX_INVITES` | 您不能有超过 { counter} 请柬 |
| `MAX_PINNED_THREADS_IN_FORUM` | 此频道的封口限制为 {count} |
| `MAX_POLL_VOTES` | 此答案不能超过 {计算} 选票 |
| `MAX_REACTIONS` | 您的回应不能超过 {计 } |
| `MAX_SELF_ASSIGNED_ROLES` | 您不能有超过 {计算} 的角色来自此部分 |
| `MAX_STICKERS` | 您不能有超过 {count} 标签 |
| `MAX_THREAD_MEMBERS` | 此线程在 {count} 的成员限制值。 |
| `MAX_WEBHOOKS_PER_CHANNEL` | 您不能超过 { counts} 每个频道的网点 |
| `MAX_WEBHOOKS_PER_GUILD` | 每个社区都只有 {算} webhooks |
| `MEDIA_METADATA_ERROR` | 媒体元数据出错 |
| `MESSAGE_ALREADY_CROSSPOSTED` | 此信件已经发布 |
| `MESSAGE_CROSSPOST_RATE_LIMITED` | 此频道已进入出版限制 |
| `MESSAGE_NOT_CROSSPOSTABLE` | 此信件无法发布 |
| `METHOD_NOT_ALLOWED` | 不允许使用的方法 |
| `MFA_EMAIL_VERIFICATION_REQUIRED` | 确认您的电子邮件地址以使用双要素认证或密码 |
| `MISSING_ACCESS` | 您无法访问此资源或功能 |
| `MISSING_ACL` | 缺少ACL |
| `MISSING_AUTHORIZATION` | 缺少或无效的授权页眉 |
| `MISSING_OAUTH_SCOPE` | 此符号没有 OAuth2 范围。 |
| `MISSING_PERMISSIONS` | 您没有执行此动作所需的权限 |
| `NEW_CONVERSATIONS_LIMITED` | 你现在不能开始新的对话 |
| `NOT_A_BOT_APPLICATION` | 这个应用程序不是机器人 |
| `NOT_A_POLL_MESSAGE` | 这消息没有民意调查 |
| `NOT_FOUND` | 未找到 |
| `NOT_FRIENDS_WITH_USER` | 你和这个用户不是朋友 |
| `NOT_IMPLEMENTED` | 未执行 |
| `NO_ACTIVE_CALL` | 无活动呼叫 |
| `NO_ACTIVE_SUBSCRIPTION` | 没有活动订阅 |
| `NO_PASSKEYS_REGISTERED` | 没有密码注册 |
| `NO_PENDING_DELETION` | 无效的请求 |
| `NO_TAGS_AVAILABLE_TO_NON_MODERATORS` | 需要标签，但只有主持人可以在此频道应用标签 |
| `NO_USERS_WITH_FLUXERTAG_EXIST` | 没有用户拥有该用户名和标签 |
| `NSFW_CONTENT_AGE_RESTRICTED` | 这个成熟的内容是没有的 |
| `PASSKEY_AUTHENTICATION_FAILED` | Passkey 认证失败 |
| `PASSKEY_CONFIRMATION_REQUIRED` | 在打开密码两要素认证前，请使用您的密码确认它是否有效 |
| `PASSWORD_REQUIRED_TO_CLAIM` | 设置保存此账户的密码 |
| `PASSWORD_SIGN_IN_REQUIRED` | 用密码签名到此账户 |
| `PERSONAL_NOTES_DISABLED` | 个人笔记被关了 |
| `POLL_EXPIRED` | 这次民意调查已经结束 |
| `POLL_VOTE_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `PREMIUM_PURCHASE_BLOCKED` | 你现在不能买这个 |
| `PREVIEW_MUST_BE_JPEG` | 预览必须是JPEG |
| `PROCESSING_FAILED` | 我们处理不了请求 |
| `PROFILE_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `PUBLISHED_MESSAGE_EDIT_RATE_LIMITED` | 此已发布的消息处于其编辑限制 |
| `PURCHASE_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `RATE_LIMITED` | 你被限制利率 |
| `REACTION_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `REGISTRATION_CLOSED` | 此案的登记已结案 |
| `REGISTRATION_CREDENTIALS_REQUIRED` | 这个例子审查新账户 |
| `REGISTRATION_CREDENTIAL_REQUIRED` | 选择要注册的密码 |
| `REGISTRATION_PENDING_APPROVAL` | 登记在等待行政批准 |
| `REGISTRATION_REJECTED` | 该登记请求被否决 |
| `REGISTRATION_URL_INVALID` | 此注册链接无效或已过期 |
| `REPORT_ALREADY_RESOLVED` | 报告已经解决 |
| `REPORT_BANNED` | 不准你提交报告 |
| `REPORT_EMAIL_VERIFICATION_REQUIRED` | 此动作需要电子邮件验证 |
| `REPORT_FLOW_OUTDATED` | 报告表在填表时有变化 |
| `REPORT_UNDER_LEGAL_HOLD` | 这个报告被法律搁置，不能删除 |
| `REQUEST_TO_SPEAK_TIMESTAMP_INVALID` | 发言时间必须在7天之内 |
| `RESOURCE_LOCKED` | 此资源正在被修改 |
| `RESPONSE_VALIDATION_ERROR` | 响应验证失败：{errors} |
| `SEARCH_INDEX_NOT_READY` | 搜索索引还没有准备好 |
| `SELF_ASSIGNABLE_ROLES_UNAVAILABLE` | 这个社区没有角色页面 |
| `SERVICE_UNAVAILABLE` | 无服务 |
| `SESSION_TOKEN_MISMATCH` | 会话符号不匹配 |
| `SIGN_IN_CODE_EXPIRED` | 此代码已过期 |
| `SINGLE_COMMUNITY_CANNOT_CREATE_GUILDS` | 这个例子是一个单一的社区，所以无法创建更多的社区 |
| `SINGLE_COMMUNITY_CANNOT_DELETE` | 无法删除此实例的社区 |
| `SINGLE_COMMUNITY_CANNOT_LEAVE` | 你不能因为这个离开社区 |
| `SLOWMODE_RATE_LIMITED` | 慢速率有限 |
| `SSO_PROVIDER_UNAVAILABLE` | 你的注册供应商没有回应一会儿再试一次 |
| `SSO_REQUIRED` | 这个实例需要单笔签名 |
| `STAGE_ALREADY_OPEN` | 这个阶段已经开始了 |
| `STAGE_CHANNELS_UNAVAILABLE` | 这个社区没有舞台频道 |
| `STAGE_CLIENT_UNSUPPORTED` | 更新您的应用程序以加入阶段 |
| `STAGE_FULL` | 这个阶段已经满了 |
| `STAGE_PRIVACY_LEVEL_UNSUPPORTED` | 阶段只能向社区成员开放 |
| `STAGE_REQUEST_QUEUE_FULL` | 太多人要求在这个阶段发言 |
| `STAGE_SPEAKERS_FULL` | 这个阶段的演讲者最多 |
| `STAGE_UNAVAILABLE` | 现在没有舞台以后再试 |
| `FAVORITE_ITEM_UNAVAILABLE` | 这首歌的原作已经没有了 |
| `FAVORITE_FILE_MISMATCH` | 那档案不是这个最爱的 |
| `STREAM_KEY_CHANNEL_MISMATCH` | 流出密钥频道不匹配 |
| `STREAM_KEY_SCOPE_MISMATCH` | 串流密钥范围错配 |
| `STRIPE_BILLING_CYCLE_CHANGE_NEEDS_RESUBSCRIBE` | Pix 或 UPI 订阅不能在每月和每年之间切换 |
| `STRIPE_ERROR` | 付款处理遇到错误 |
| `STRIPE_GIFT_REDEMPTION_IN_PROGRESS` | 礼品代码正在修复中 |
| `STRIPE_INVALID_PRODUCT` | 无效的产品选择 |
| `STRIPE_INVALID_PRODUCT_CONFIGURATION` | 无效的产品配置 |
| `STRIPE_NO_ACTIVE_SUBSCRIPTION` | 未找到活动订阅 |
| `STRIPE_NO_PURCHASE_HISTORY` | 未找到购买历史 |
| `STRIPE_NO_SUBSCRIPTION` | 找不到订阅 |
| `STRIPE_PAYMENT_NOT_AVAILABLE` | 暂时无法进行付款处理 |
| `STRIPE_SUBSCRIPTION_ALREADY_CANCELING` | 订阅已设定为期末取消 |
| `STRIPE_SUBSCRIPTION_NOT_CANCELING` | 订阅未设定为取消 |
| `STRIPE_WEBHOOK_NOT_AVAILABLE` | 无法使用 Webhook 处理 |
| `STRIPE_WEBHOOK_SIGNATURE_INVALID` | Stripe Webhook 签名无效 |
| `STRIPE_WEBHOOK_SIGNATURE_MISSING` | 缺少Stripe Webhook 签名 |
| `SUDO_MODE_REQUIRED` | 需要苏多模式 |
| `SUDO_SECOND_FACTOR_REQUIRED` | 确定是你用你的认证程序密码或备份密码 |
| `SUPPORT_RESOURCES_BLOCKED` | 这个账户无法获得支持消息。它被删除，一个机器人或一个系统账户，或直接消息关闭在这个实例上 |
| `SUPPORT_RESOURCES_SEND_FAILED` | 支持信息无法发送。什么都没有改变 |
| `SYNCED_PREFERENCES_CONFLICT` | 您的首选项在另一个设备上更改 |
| `TAG_ALREADY_TAKEN` | 此标签已经取下 |
| `TEMPORARY_INVITE_REQUIRES_PRESENCE` | 需要临时邀请出席 |
| `TEST_HARNESS_DISABLED` | 测试被禁用 |
| `TEST_HARNESS_FORBIDDEN` | 禁用测试用具 |
| `THREAD_ALREADY_CREATED_FOR_MESSAGE` | 此消息已创建子区 |
| `THREAD_ARCHIVED` | 此子区已存档 |
| `THREAD_LOCKED` | 此线程已锁定 |
| `TWO_FACTOR_REQUIRED` | 需要双要素认证 |
| `TWO_FA_ALREADY_ENABLED` | 已启用双要素认证 |
| `UNAUTHORIZED` | 未经授权 |
| `UNCLAIMED_ACCOUNT_CANNOT_ACCEPT_FRIEND_REQUESTS` | 申请你的账户接受朋友的要求 |
| `UNCLAIMED_ACCOUNT_CANNOT_ADD_REACTIONS` | 申请你的账户添加回应 |
| `UNCLAIMED_ACCOUNT_CANNOT_CREATE_APPLICATIONS` | 申请您的账户创建应用程序 |
| `UNCLAIMED_ACCOUNT_CANNOT_CREATE_GUILDS` | 申请您的账户创建社区 |
| `UNCLAIMED_ACCOUNT_CANNOT_JOIN_GROUP_DMS` | 申请您的账户加入分组聊天 |
| `UNCLAIMED_ACCOUNT_CANNOT_JOIN_ONE_ON_ONE_VOICE_CALLS` | 申请开户或加入电话 |
| `UNCLAIMED_ACCOUNT_CANNOT_JOIN_VOICE_CHANNELS` | 申请您的账户加入语音频道 |
| `UNCLAIMED_ACCOUNT_CANNOT_MAKE_PURCHASES` | 申请你的账户购买 |
| `UNCLAIMED_ACCOUNT_CANNOT_SEND_DIRECT_MESSAGES` | 申请您的账户直接发送信息 |
| `UNCLAIMED_ACCOUNT_CANNOT_SEND_FRIEND_REQUESTS` | 申请你的账户寄朋友请求 |
| `UNCLAIMED_ACCOUNT_CANNOT_SEND_MESSAGES` | 要求您的账户发送信件 |
| `UNCLAIMED_ACCOUNT_CANNOT_SUBMIT_REPORTS` | 要求您的账户提交报告 |
| `UNCLAIMED_ACCOUNT_CANNOT_VOTE` | 在民意测验中申请你的账户 |
| `UNKNOWN_ACCOUNT_HANDOFF` | 此注册链接已过期或已经使用 |
| `UNKNOWN_APPLICATION` | 未知应用程序 |
| `UNKNOWN_BADGE` | 没有找到徽章 |
| `UNKNOWN_BAN` | 没有找到BAN |
| `UNKNOWN_CHANNEL` | 没有找到频道 |
| `UNKNOWN_CONNECTION_PROVIDER` | 这种联系是没有的 |
| `UNKNOWN_EMOJI` | 未知的爱莫吉 |
| `UNKNOWN_ENFORCEMENT_DECISION` | 未知的执行决定 |
| `UNKNOWN_FAVORITE_MEME` | 未知的已保存媒体 |
| `UNKNOWN_FORUM_TAG` | 未找到标记 |
| `UNKNOWN_GIFT_CODE` | 未知的礼品代码 |
| `UNKNOWN_GUILD` | 没有找到社区 |
| `UNKNOWN_GUILD_SCHEDULED_EVENT` | 未知的计划事件 |
| `UNKNOWN_HARVEST` | 未知的数据导出 |
| `UNKNOWN_INVITE` | 未找到邀请或不再有效 |
| `UNKNOWN_MEMBER` | 这个社区里没有成员 |
| `UNKNOWN_MESSAGE` | 未找到信件 |
| `UNKNOWN_ORIGIN_HANDOFF` | 此登录传输已过期或已经使用 |
| `UNKNOWN_POLL_ANSWER` | 未找到投票答案 |
| `UNKNOWN_REPORT` | 未知的报告 |
| `UNKNOWN_ROLE` | 没有找到角色 |
| `UNKNOWN_SIGN_IN_TICKET` | 此登录尝试已过期 |
| `UNKNOWN_SOUNDBOARD_SOUND` | 未知的声音板声音 |
| `UNKNOWN_STAGE_INSTANCE` | 未知的阶段实例 |
| `UNKNOWN_FAVORITE_ITEM` | 那首歌没找到 |
| `UNKNOWN_STICKER` | 未知标签 |
| `UNKNOWN_THREAD_MEMBER` | 子区成员没有找到 |
| `UNKNOWN_USER` | 找不到用户 |
| `UNKNOWN_USER_FLAG` | 指定的用户旗不被识别 |
| `UNKNOWN_VOICE_OPS_JOB` | 未知语音操作任务 |
| `UNKNOWN_VOICE_OPS_PIN` | 未知的语音定位夹 |
| `UNKNOWN_VOICE_QOS_RULE` | 未知的语音质量规则 |
| `UNKNOWN_VOICE_REGION` | 未知语音区域 |
| `UNKNOWN_VOICE_SERVER` | 未知的语音服务器 |
| `UNKNOWN_VOICE_STATE` | 未知语音状态 |
| `UNKNOWN_WEBAUTHN_CREDENTIAL` | 未知的 Web Authn 证书 |
| `UNKNOWN_WEBHOOK` | 未知的网点 |
| `UPDATE_FAILED` | 我们无法更新资源 |
| `USERNAME_NOT_AVAILABLE` | 此用户名不可用 |
| `USERNAME_SIGN_IN_ONLY` | 仅当人们使用用户名签名时，此选项才可用 |
| `USER_BANNED_FROM_GUILD` | 此用户被禁止进入此社区 |
| `USER_IP_BANNED_FROM_GUILD` | 这个用户的 IP 被禁止进入这个社区 |
| `USER_NOT_IN_STAGE` | 这个用户不在舞台上 |
| `USER_NOT_IN_VOICE` | 这个用户没有声音 |
| `USER_OWNS_GUILDS` | 这个用户拥有社区 |
| `USE_CLAIM_ROUTE` | 先在您的账户中添加电子邮件地址 |
| `VALIDATION_ERROR` | 验证失败 |
| `VOICE_CHANNEL_FULL` | 语音频道满了 |
| `VOICE_JOIN_ENDPOINT_INVALID` | 语音服务器端点不允许 |
| `VOICE_JOIN_ENDPOINT_UNREACHABLE` | ReOverChat 无法连接到语音服务器端点 |
| `VOICE_JOIN_KEY_MISMATCH` | 语音服务器拒绝了它的 API 密钥和密钥 |
| `VOICE_JOIN_TOKEN_BUSY` | 另一台语音服务器正在加入这个符号 |
| `VOICE_JOIN_TOKEN_INVALID` | 声音加盟符号无效 |
| `VOICE_MIGRATION_API_NOT_READY` | 除非每个 API 服务器运行一个可以移动它们的架构，否则无法移动呼叫 |
| `VOICE_MIGRATION_CONFLICT` | 每个选中的呼叫已经被移动 |
| `VOICE_MOVES_DISABLED` | 语音服务器之间的调用关闭 |
| `VOICE_MOVE_P2P_CHANNEL` | 成员不能被移动到对等频道。他们必须自己加入 |
| `VOICE_MOVE_TARGET_AGE_RESTRICTED` | 这个成员不符合成熟内容的条件，所以不能移动到这个频道 |
| `VOICE_MOVE_TARGET_UNSUPPORTED` | 这个成员不能被移动到那里，因为他们的应用不能加入频道使用的语音系统 |
| `VOICE_NODE_SIGNATURE_INVALID` | 语音服务器的签名与它的秘密不符 |
| `VOICE_NODE_TOKEN_EXPIRED` | 语音服务器的请求已过期或尚未有效。检查那台机器上的钟 |
| `VOICE_NODE_UNKNOWN` | 没有语音服务器有此 API 密钥 |
| `VOICE_OPS_CANARY_NOT_RUNNING` | 没有金丝雀在跑 |
| `VOICE_OPS_JOB_STATE_CONFLICT` | 这份工作不能在现在这样 |
| `VOICE_OPS_PIN_VERSION_CONFLICT` | 你读后，这个插针就变了再说一遍，再试一次 |
| `VOICE_OPS_STATE_TRANSITION_INVALID` | 语音服务器不能从它所在的状态进入状态 |
| `VOICE_OPS_TABLES_MISSING` | 语音操作表还不存在 |
| `VOICE_QOS_RULE_VERSION_CONFLICT` | 这个语音质量规则自你读起就变了。再说一遍，再试一次 |
| `VOICE_SERVER_API_KEY_IN_USE` | 另一个语音服务器已经使用此 API 密钥 |
| `VOICE_SERVER_ID_IN_USE` | 另一个语音服务器已经使用此 ID |
| `VOICE_SERVER_UNSUPPORTED_BACKEND` | 此动作不可用于此类型的语音服务器 |
| `WEBAUTHN_CREDENTIAL_LIMIT_REACHED` | 您不能有 {count} WebAuthn 证书 |
| `WEBHOOK_FORUM_TARGET_CONFLICT` | 您不能同时指定 `thread_id` 和 `thread_name` |
| `WEBHOOK_FORUM_TARGET_REQUIRED` | 发布到此频道的 Webhooks 需要 `thread_id` 或 `thread_name` |
| `WEBHOOK_SERVICE_FORUM_UNSUPPORTED` | 此 Webhook 服务没有 `thread_id` 无法发送到论坛或媒体频道 |
| `WEBHOOK_THREAD_NAME_REQUIRES_FORUM` | `thread_name`和`applied_tags`只在论坛和媒体频道工作 |

<a id="validation-error-codes"></a>

## 校验错误代码

这些是`code`在`errors`内部的值。

| 代码 | 消息 |
| --- | --- |
| `ACCENT_COLOR_CHANGED_TOO_MANY_TIMES` | 你最近经常变口音 |
| `AFK_CHANNEL_MUST_BE_IN_GUILD` | AFK 频道必须在这个社区 |
| `AFK_CHANNEL_MUST_BE_VOICE` | AFK 频道必须是语音频道 |
| `AGE_RESTRICTED` | 这个敏感的内容过滤器对于您的年龄组不可用 |
| `ALL_CHANNELS_MUST_BELONG_TO_GUILD` | 所有频道都必须属于这个社区 |
| `ANIMATED_AVATARS_REQUIRE_PREMIUM` | 动画相机需要付费|
| `ANIMATED_GUILD_BANNER_REQUIRES_FEATURE` | 动画社区旗需要ANIMATED_BANNER特性 |
| `ANONYMOUS_POLL_IN_DM_NOT_ALLOWED` | 直接留言中的民意调查不能匿名 |
| `ATTACHMENTS_NOT_ALLOWED_FOR_MESSAGE` | 此消息不允许附件 |
| `ATTACHMENT_ID_NOT_FOUND_IN_MESSAGE` | 在信件中找不到带有 ID {attachmentId} 的附件 |
| `ATTACHMENT_MUST_BE_IMAGE` | 附件"{文件名}"必须是图像文件(png, jpg, jpeg, webp, 或 gif) |
| `AVATAR_CHANGED_TOO_MANY_TIMES` | 你最近经常换相貌 |
| `BANNERS_REQUIRE_PREMIUM` | 横幅需要付费|
| `BANNER_CHANGED_TOO_MANY_TIMES` | 你最近经常换旗子 |
| `BASE64_LENGTH_INVALID` | Base64 string 长度必须在 {min} 和 {maxLength} 字符之间 |
| `BIO_CHANGED_TOO_MANY_TIMES` | 你最近经常改变你的生物 |
| `BOT_DISCRIMINATOR_CANNOT_BE_CHANGED` | 肉类歧视者不能改变 |
| `BOT_SEARCH_SCOPE_UNAVAILABLE` | Bots只能在一个社区或频道内搜索 |
| `CANNOT_ADD_YOURSELF_TO_GROUP_DM` | 你不能加入一个组合 DM |
| `CANNOT_DELETE_MORE_THAN_100_MESSAGES` | 您一次不能删除超过 {max} 信件 |
| `CANNOT_DM_YOURSELF` | 你无法自己DM |
| `CANNOT_EDIT_ATTACHMENT_METADATA` | 有MANAGE_MESSAGES的用户只能编辑附件描述，不能编辑其他元数据 |
| `CANNOT_LEAVE_GUILD_AS_OWNER` | 你不能离开一个社区当主人 |
| `CANNOT_POSITION_CHANNEL_RELATIVE_TO_ITSELF` | 你无法定位一个频道相对于自己或它的后人 |
| `CANNOT_PRELOAD_MORE_THAN_100_CHANNELS` | 您无法同时预装超过 {max} 频道 |
| `CANNOT_REFERENCE_ATTACHMENTS_WITHOUT_ATTACHMENTS` | 在不提供附件时不能引用附件 |
| `CANNOT_REORDER_EVERYONE_ROLE` | 您不能重排 @ 每个角色 |
| `CANNOT_REPLY_TO_SYSTEM_MESSAGE` | 您无法回复系统消息 |
| `CANNOT_SET_HOIST_FOR_EVERYONE_ROLE` | 你不能为@ 每个人的角色设置起起重位置 |
| `CANNOT_SET_ICON_ON_EVERYONE_ROLE` | @ 每个人都不能有一个图标 |
| `CANNOT_SPECIFY_BOTH_BEFORE_AND_AFTER` | 您不能同时指定 `before` 和 `after` |
| `CAPTCHA_REQUIRED_BY_INSTANT_ACCOUNTS` | 关闭即时账户后再关闭卡布查 |
| `CATEGORIES_CANNOT_HAVE_PARENTS` | 类别不能有父母 |
| `CATEGORIES_CANNOT_HAVE_PARENT_CHANNEL` | 类别不能有父频道 |
| `CHANGING_DISCRIMINATOR_REQUIRES_PREMIUM` | 改变歧视者需要Premium |
| `CHANNEL_DOES_NOT_EXIST` | 未找到频道 |
| `CHANNEL_ID_IS_REQUIRED` | 需要使用`channel_id`来表示 |
| `CHANNEL_MUST_BE_DM_OR_GROUP_DM` | 频道必须是 DM 或组 DM |
| `CHANNEL_MUST_BE_VOICE` | 频道必须是语音频道 |
| `CHANNEL_NOT_FOUND` | 未找到频道 |
| `COLOR_VALUE_TOO_HIGH` | 颜色值不得超过 0xffffff |
| `COLOR_VALUE_TOO_LOW` | 颜色值必须至少为 0x000000 |
| `CONTENT_EXCEEDS_MAX_LENGTH` | 文本不得超过 {maxLength} 字符 |
| `CONTEXT_CHANNEL_OR_GUILD_ID_REQUIRED` | 需要一个上下文频道或社区 ID |
| `CUSTOM_EMOJIS_REQUIRE_PREMIUM_OUTSIDE_SOURCE` | 没有Premium,就不能在源头社区之外使用自定义的emojis |
| `CUSTOM_EMOJI_NOT_FOUND` | 还没有找到自定义的emoji |
| `CUSTOM_STICKERS_IN_DMS_REQUIRE_PREMIUM` | 在DMs中不能使用自定义标签，没有Premium |
| `CUSTOM_STICKERS_REQUIRE_PREMIUM_OUTSIDE_SOURCE` | 没有Premium,就不能在源头社区之外使用自定义标签 |
| `CUSTOM_STICKER_NOT_FOUND` | 未找到自定义标签 |
| `DISCOVERABLE_GUILD_VERIFICATION_LEVEL_TOO_LOW` | Explore所列社区必须至少有低水平的核查水平 |
| `DISCRIMINATOR_INVALID_FORMAT` | 歧视者必须是{min} 到{max} 数字 |
| `DISCRIMINATOR_NOT_SUPPORTED_ON_INSTANCE` | 此实例不使用标记 |
| `DISCRIMINATOR_OUT_OF_RANGE` | 歧视者必须在 {min} 和{max} 之间 |
| `DUPLICATE_ATTACHMENT_IDS_NOT_ALLOWED` | 不允许复制附件ID |
| `DUPLICATE_FILE_INDEX` | 复制文件索引：{index} |
| `DUPLICATE_POLL_ANSWER_IDS_NOT_ALLOWED` | 你不能选择相同的答案两次 |
| `DUPLICATE_RECIPIENTS_NOT_ALLOWED` | 不允许复制收件人 |
| `DUPLICATE_SELF_ASSIGNABLE_ROLE` | {作用}已经在另一节了。角色可以放在一个部分 |
| `EMAIL_ALREADY_IN_USE` | 电子邮件已经使用 |
| `EMAIL_DELIVERY_REQUIRES_EMAIL_IDENTITY` | 电子邮件发送只有在人们用电子邮件签名时才有效 |
| `EMAIL_DOMAIN_CANNOT_RECEIVE_MAIL` | 此邮件域无法接收邮件 |
| `EMAIL_DOMAIN_NOT_ALLOWED` | 此实例只接受某些域的电子邮件地址 |
| `EMAIL_DOMAIN_NOT_ALLOWED_FOR_SSO` | 此电子邮件域名不允许单笔签名 |
| `EMAIL_IS_REQUIRED` | 需要电子邮件 |
| `EMAIL_LENGTH_INVALID` | 电子邮件地址必须在 {min} 和{max} 字符之间 |
| `EMAIL_MUST_BE_CHANGED_VIA_TOKEN` | 电子邮件必须通过符号更改 |
| `EMAIL_TOKEN_EXPIRED` | 电子邮件令牌已过期 |
| `EMBEDS_EXCEED_MAX_CHARACTERS` | 嵌入字符总数不得超过 {maxCharacters} |
| `EMBED_INDEX_OUT_OF_BOUNDS` | 嵌入索引 {embedIndex} 已超出界限( 信件已 {embedCount} 嵌入) |
| `EMBED_SPLASH_REQUIRES_FEATURE` | 嵌入式溅出需要 INVITE_SPLASH 特性 |
| `ENFORCEMENT_AUTOMATION_NOT_ALLOWED` | 自动决定只能是关闭或特征限制 |
| `ENFORCEMENT_CONFIRMATIONS_REQUIRED` | 确认证据得到保存并提交任何必要的报告 |
| `ENFORCEMENT_EVIDENCE_DM_UNREPORTED` | 直接信件中的信息只有在链接报告涵盖该对话时才能用作证据 |
| `ENFORCEMENT_EVIDENCE_NOT_ALLOWED` | 被删除的信息是作为证据保存的，所以留下单独的证据信息 |
| `ENFORCEMENT_EVIDENCE_NOT_FOUND` | 其中一个证据没有找到 |
| `ENFORCEMENT_EVIDENCE_NOT_SUBJECT` | 每一个证据信息都必须来自账户或社区这一决定涉及 |
| `ENFORCEMENT_EVIDENCE_REQUIRED` | 这一决定至少需要一条证据信息 |
| `ENFORCEMENT_FACTS_REQUIRED` | 向用户添加证据信息或注释 |
| `ENFORCEMENT_INTERNAL_NOTE_REQUIRED` | 在 X- Audit- Log- Reason 标题中添加内部注释 |
| `ENFORCEMENT_KIND_NOT_ALLOWED` | 这个理由不能用来做这个动作 |
| `ENFORCEMENT_LIMIT_END_INVALID` | 只有报告期限有结束日期，必须在今后365天内结束 |
| `ENFORCEMENT_LIMIT_NOT_ALLOWED` | 这个理由不能用来限制 |
| `ENFORCEMENT_NETWORK_BLOCK_NOT_ALLOWED` | 只有永久中止或关闭一个被破坏的规则才能封锁网络 |
| `ENFORCEMENT_NETWORK_SHARED` | 其他不受限制的账户是最后一个活跃在这个网络上，所以不能被封禁 |
| `ENFORCEMENT_NETWORK_UNKNOWN` | 这个帐户在过去30天里没有使用过这个网络 |
| `ENFORCEMENT_OUTCOME_NOT_ALLOWED` | 只有逆转才能结束这种决定因为没有什么可以解除的 |
| `ENFORCEMENT_PERMANENT_REQUIRED` | 为此原因的暂停必须是永久性的 |
| `ENFORCEMENT_REPORT_MISMATCH` | 每项相关报告都必须存在，并涉及决定所涉及的账户或社区。 |
| `ENFORCEMENT_REPORT_REQUIRED` | 当来源为报告时至少链接一个报告 |
| `ENFORCEMENT_RIGHTS_HOLDER_NOT_ALLOWED` | 版权持有人只能被授予版权决定权 |
| `ENFORCEMENT_RIGHTS_HOLDER_REQUIRED` | 版权决定需要权利持有人或有关权利 |
| `ENFORCEMENT_STATEMENT_NOT_ALLOWED` | 因此决定不能包括给用户的便条 |
| `ENTRANCE_SOUND_DURATION_EXCEEDS_LIMIT` | 输入声音最多可为 { max_ms } ms 长 |
| `ENTRANCE_SOUND_INVALID_FORMAT` | 入声必须是MP3.,OGG.,M4A.或WAV. |
| `ENTRANCE_SOUND_INVALID_SCOPE` | 无效的入场声音范围 |
| `ENTRANCE_SOUND_NAME_LENGTH_INVALID` | 输入声音名称必须在 1 到 {max} 字符之间 |
| `ENTRANCE_SOUND_NOT_FOUND` | 未找到入口声音 |
| `ENTRANCE_SOUND_QUOTA_REACHED` | 您无法保存多于 {max} 入口声音 |
| `ENTRANCE_SOUND_SIZE_EXCEEDS_LIMIT` | 输入声音最多可为 { max_bytes } 字节 |
| `FAILED_TO_FETCH_SSO_USER_INFO` | 我们无法获取您的 SSO 用户信息 |
| `FAILED_TO_PARSE_MULTIPART_FORM_DATA` | 我们无法解析多段形式数据 |
| `FAILED_TO_PARSE_SSO_USER_INFO` | 我们无法读到你的 SSO 提供者的答复 |
| `FAILED_TO_UPLOAD_IMAGE` | 我们不能上传图像 |
| `FAVORITE_MEME_NAME_REQUIRED` | 需要保存媒体名称 |
| `FAVORITE_MEME_NOT_FOUND` | 未找到已保存的媒体 |
| `FILENAME_LENGTH_INVALID` | 文件名必须在 {min} 和{max} 字符之间 |
| `FILE_INDEX_EXCEEDS_MAXIMUM` | 文件索引 {index} 超过 {maxIndex} 的最大允许索引 |
| `FILE_NOT_FOUND` | 找不到文件 |
| `FLAG_REQUIRES_ENFORCEMENT_ROUTE` | 这面标志是限制的一部分 |
| `FORWARD_MESSAGES_CANNOT_CONTAIN_CONTENT` | 转发的信息不能包括内容、嵌入物、附件或标签 |
| `FORWARD_REFERENCE_REQUIRES_CHANNEL_AND_MESSAGE` | 转发信件引用必须包括`channel_id`和`message_id` |
| `GLOBAL_NAME_CANNOT_CONTAIN_RESERVED_TERMS` | 显示名称不能包含“ 系统消息 ” |
| `GLOBAL_NAME_LENGTH_INVALID` | 全局名称必须在 {min} 和{max} 字符之间 |
| `GLOBAL_NAME_RESERVED_VALUE` | 全球名称不能是"每个人"或"这里" |
| `GUILD_BANNER_REQUIRES_FEATURE` | 社区横幅需要 BANNER 特性 |
| `GUILD_FEATURE_NOT_TOGGLEABLE` | 无法切换此特性 |
| `GUILD_ID_MUST_MATCH_REFERENCED_MESSAGE` | 社区 ID 必须匹配包含引用消息从中获取的频道的社区 |
| `GUILD_ID_REQUIRED_FOR_SEARCH_INDEX` | 频道消息和成员搜索索引需要社区 ID |
| `IDENTIFIER_FIRST_REQUIRES_EMAIL_IDENTITY` | 邮件首签只在人们用电子邮件签名时有效 |
| `IMAGE_DIMENSIONS_OUT_OF_RANGE` | 图像宽度和高度必须在 {min} 和 {max} 像素之间 |
| `IMAGE_SIZE_EXCEEDS_LIMIT` | 图像大小超过 {maxSize} 字节 |
| `IMPLAUSIBLE_DATE_OF_BIRTH` | 那个出生日期看起来不太对劲检查年份 |
| `INSTANCE_ADDRESS_REQUIRED` | 此实例使用用户名 |
| `INSTANT_ACCOUNTS_REQUIRE_CAPTCHA` | 在允许即时账户前打开 Captcha |
| `INTEGER_OUT_OF_INT64_RANGE` | 整数值超出有效的整数64范围 |
| `INVALID_ALLOWED_DOMAIN` | "{域}}"不是一个有效的域 |
| `INVALID_AUDIT_LOG_REASON` | 无效的审计日志理由 |
| `INVALID_BASE64_FORMAT` | 提供的值为无效格式 |
| `INVALID_CHANNEL_ID` | 无效的频道 ID : {channelId} |
| `INVALID_CODE` | 无效的代码 |
| `INVALID_DATE_OF_BIRTH_FORMAT` | 输入您的真实出生日期 |
| `INVALID_EMAIL_ADDRESS` | 无效的电子邮件地址格式 |
| `INVALID_EMAIL_FORMAT` | 无效的电子邮件地址格式 |
| `INVALID_EMAIL_LOCAL_PART` | 无效的电子邮件地址格式 |
| `INVALID_EMAIL_OR_PASSWORD` | 检查您的邮件和密码 |
| `INVALID_EMAIL_TOKEN` | 无效的电子邮件令牌 |
| `INVALID_FILE_FIELD_NAME` | 无效的文件字段名：{ key} |
| `INVALID_FORMAT` | 提供的值为无效格式 |
| `INVALID_IMAGE_FORMAT` | 无效的图像格式 |
| `INVALID_INTEGER_FORMAT` | 无效的integer格式 |
| `INVALID_ISO_TIMESTAMP` | 必须是有效的 ISO 乘以标记 |
| `INVALID_JSON_IN_PAYLOAD_JSON` | 无效的JSON in `payload_json` |
| `INVALID_LOGIN_OR_PASSWORD` | 无效的用户名或密码 |
| `INVALID_MESSAGE_DATA` | 无效的消息数据 |
| `INVALID_MFA_CODE` | 无效的 MFA 代码 |
| `INVALID_OR_EXPIRED_AUTHORIZATION_TICKET` | 无效或过期的授权票 |
| `INVALID_OR_EXPIRED_AUTHORIZATION_TOKEN` | 无效或过期的授权符 |
| `INVALID_OR_EXPIRED_RESET_TOKEN` | 无效或已过期的密码重设符号 |
| `INVALID_OR_EXPIRED_REVERT_TOKEN` | 无效或已过期的还原符 |
| `INVALID_OR_EXPIRED_SSO_STATE` | 无效或过期的 SSO 状态 |
| `INVALID_OR_EXPIRED_TICKET` | 无效或过期的票 |
| `INVALID_OR_EXPIRED_VERIFICATION_TOKEN` | 无效或已过期的验证符 |
| `INVALID_OR_RESTRICTED_RTC_REGION` | 无效或受限制的RTC区域：{ region} |
| `INVALID_PARENT_CHANNEL` | 无效的父频道 |
| `INVALID_PASSWORD` | 检查您的邮件和密码 |
| `INVALID_PROOF_TOKEN` | 无效的证明符 |
| `INVALID_RECOVERY_KEY` | 无效的用户名或恢复密钥 |
| `INVALID_ROLE_ID` | 无效的角色 ID : {roleId} |
| `INVALID_RTC_REGION` | 无效的 RTC 区域：{ region} |
| `INVALID_SNOWFLAKE` | 无效的snowflake |
| `INVALID_SNOWFLAKE_FORMAT` | 无效的snowflake |
| `INVALID_SSO_AUTHORIZATION_CODE` | 无效的 SSO 授权代码 |
| `INVALID_SSO_TOKEN` | 无效的 SSO 令牌 |
| `INVALID_TIMEOUT_VALUE` | 无效的超时值 |
| `INVALID_TIMEZONE_IDENTIFIER` | 无效的时区标识符 |
| `INVALID_TRUSTED_DOMAINS` | 通配符 (*) 不能与特定域合并 |
| `INVALID_URL_FORMAT` | 无效的URL格式 |
| `INVALID_URL_OR_ATTACHMENT_FORMAT` | 无效的 URL 格式或附件引用 |
| `INVALID_VERIFICATION_CODE` | 无效的校验代码 |
| `INVITE_SPLASH_REQUIRES_FEATURE` | 请溅出需要 INVITE_SPLASH 特性 |
| `MAX_FAVORITE_MEME_TAGS_EXCEEDED` | 每个已保存的媒体项目只能加到 {限制} 标记 |
| `MEDIA_ALREADY_IN_FAVORITE_MEMES` | 这个媒体已经保存在您保存的媒体中 |
| `MESSAGES_ARRAY_REQUIRED_AND_NOT_EMPTY` | 需要`messages` array,不能为空 |
| `MESSAGES_WITH_SNAPSHOTS_CANNOT_BE_EDITED` | 无法编辑带有快照的信件 |
| `MESSAGE_HISTORY_CUTOFF_BEFORE_GUILD_CREATION` | 在社区创建之前，信息历史不能中断 |
| `MESSAGE_HISTORY_CUTOFF_IN_FUTURE` | 信息历史的断绝不能在未来 |
| `MESSAGE_IDS_CANNOT_BE_EMPTY` | `message_ids` 不能为空 |
| `MESSAGE_SHRED_PREVIEW_CHANGED` | 这些信件在预览后更改了。再预览一次 |
| `MODERATION_BASIS_REQUIRED` | 为删除信件提供依据 |
| `MULTIPLE_FILES_FOR_INDEX_NOT_ALLOWED` | 不允许用于索引 {index} 的多文件 |
| `MUST_AGREE_TO_TOS_AND_PRIVACY_POLICY` | 您需要接受服务条件来创建账户 |
| `MUST_BE_MINIMUM_AGE` | 您必须至少 {minAge} 年龄来创建账户 |
| `MUST_ENABLE_2FA_BEFORE_REQUIRING_FOR_MODS` | 您必须启用 2FA , 然后再要求它为主持人。 |
| `MUST_HAVE_EMAIL_TO_CHANGE_IT` | 您必须有电子邮件地址才能更改 |
| `MUST_START_SESSION_BEFORE_SENDING` | 您必须在发送消息前启动会话 |
| `NAME_EMPTY_AFTER_NORMALIZATION` | 正常化后，名字不能是空的 |
| `NEW_EMAIL_MUST_BE_DIFFERENT` | 新邮件必须不同于您的当前邮件 |
| `NOT_A_VALID_UNICODE_EMOJI` | 无效的 Unicode emoji |
| `NO_FILE_FOR_ATTACHMENT` | 没有为附件上传到 ID {attachmentId} 文件 |
| `NO_FILE_FOR_ATTACHMENT_METADATA` | 没有上传带有 ID {attachmentId} 的附件元数据的文件 |
| `NO_NEW_EMAIL_REQUESTED` | 没有请求新的电子邮件 |
| `NO_ORIGINAL_EMAIL_ON_RECORD` | 没有原始邮件记录 |
| `NO_UPLOADED_PARTS_TO_FINALIZE` | 没有上传的部件可供定稿 |
| `NO_VALID_MEDIA_IN_MESSAGE` | 消息中找不到有效的媒体 |
| `ORIGINAL_EMAIL_ALREADY_VERIFIED` | 已校验原始邮件 |
| `ORIGINAL_EMAIL_MUST_BE_VERIFIED_FIRST` | 必须先核实原件邮件 |
| `ORIGINAL_VERIFICATION_NOT_REQUIRED` | 不需要原始的核查 |
| `PARENT_CHANNEL_NOT_IN_GUILD` | 社区里没有家长频道 |
| `PARENT_MUST_BE_CATEGORY` | 父母必须是一类 |
| `PARSE_AND_USERS_OR_ROLES_CANNOT_BE_USED_TOGETHER` | 不能使用`parse`与`allowed_mentions.users`或`allowed_mentions.roles`一起使用。 |
| `PASSWORD_IS_TOO_COMMON` | 您的密码太常见了 |
| `PASSWORD_LENGTH_INVALID` | 字符串长度必须在 {min} 和{max} 字符之间 |
| `PASSWORD_NOT_SET` | 密码没有设置 |
| `POLL_ANSWERS_REQUIRED` | 民意调查至少需要一个答案 |
| `POLL_ANSWER_TOO_LONG` | 民意测验答案不能超过{maxLength}字符 |
| `POLL_DURATION_OUT_OF_RANGE` | 民意调查必须持续1到{maxHours}小时 |
| `POLL_LAYOUT_TYPE_INVALID` | 这个民意调查布局不支持 |
| `POLL_QUESTION_TOO_LONG` | 一个民调问题不能超过 {maxLength} 字符 |
| `PRECEDING_CHANNEL_MUST_SHARE_PARENT` | 关闭频道必须和移动的频道共享相同的父频道 |
| `PRECEDING_CHANNEL_NOT_IN_GUILD` | 社区里没有前台 |
| `PRONOUNS_CHANGED_TOO_MANY_TIMES` | 最近你经常改名 |
| `RECIPIENT_IDS_CANNOT_BE_EMPTY` | 收件人ID不能为空 |
| `REFERENCED_ATTACHMENT_NOT_FOUND` | 在信件附件中找不到引用附件“ { filename} ” |
| `REPORT_OUTCOME_INVALID` | 一项已采取行动的决议需要一项结果，而不是任何违反 |
| `ROLE_ICON_AND_EMOJI_EXCLUSIVE` | 一个角色可以有一个图像图标或emoji,而不是两者兼有 |
| `ROLE_ICON_SOURCE_AND_ICON_EXCLUSIVE` | 设置角色图标或从另一个角色复制一个，而不是两者 |
| `SEARCH_FILTER_NEEDS_MEMBERSHIP` | 加入这个社区，逐个搜索或提及 |
| `SELF_ASSIGNABLE_ROLE_ABOVE_EDITOR` | 不能添加 {作用} 或向更多成员显示其区域。它在你的最高地位或以上 |
| `SELF_ASSIGNABLE_ROLE_MANAGED` | {作用}属于一个机器人，所以不能在角色页面上 |
| `SESSION_TIMEOUT` | 会话超时 |
| `SETUP_TOKEN_INVALID` | 那个设置的代号不对 |
| `SETUP_TOKEN_REQUIRED` | 还没有建立这个实例 |
| `SMTP_HOST_REQUIRED` | 在打开电子邮件发送前输入 SMTP 服务器 |
| `SNOWFLAKE_OUT_OF_RANGE` | 无效的snowflake |
| `SOUNDBOARD_SOUND_DURATION_EXCEEDS_LIMIT` | 音板音能最多为 {max_seconds} 秒长 |
| `SOUNDBOARD_SOUND_INVALID_FORMAT` | 声音板声音必须是MP3或OGG音频 |
| `SOUNDBOARD_SOUND_SIZE_EXCEEDS_LIMIT` | 声音板的声音最多可以 { max_kib } KiB |
| `SOUNDBOARD_SOUND_UPLOAD_FAILED` | 我们无法上传声音 |
| `SSO_ACCOUNT_LINKED_TO_ANOTHER_IDENTITY` | 此账户已链接到不同的 SSO 身份 |
| `SSO_ACCOUNT_LINK_REQUIRES_SIGN_IN` | 已存在此邮件账户。签到另一个方式，然后连接单一的签名 |
| `SSO_DISCOVERY_FAILED` | 无法连接到在 URL 的注册供应商 |
| `SSO_EMAIL_NOT_VERIFIED` | 您的 SSO 提供者尚未校验您的电子邮件地址 |
| `SSO_IDENTITY_LINKED_TO_ANOTHER_ACCOUNT` | 此 SSO 身份已经链接到不同的账户 |
| `SSO_IDENTITY_MISMATCH` | SSO 身份不匹配于 id_token 和 userinfo |
| `SSO_ISSUER_CHANGE_HAS_IDENTITIES` | {计算}账户与旧的发行者链接。选择是否将这些链接移动到新发行商 |
| `SSO_ISSUER_REQUIRED` | 输入您的登录提供者的发件人 URL |
| `SSO_MISCONFIGURED` | SSO 配置错误 |
| `SSO_PROVIDER_DID_NOT_RETURN_EMAIL` | 您的 SSO 提供者没有返回电子邮件地址 |
| `SSO_TEST_CODE_MISSING_EMAIL` | SSO 测试代码缺少电子邮件负载 |
| `SSO_UNABLE_TO_ALLOCATE_DISCRIMINATOR` | 我们无法为您的SSO账户分配歧视者 |
| `SSO_USER_INFO_SIGNED_RESPONSE_UNSUPPORTED` | 您的登录提供者以已签名的格式发送了您的配置文件，ReOverChat 无法使用 |
| `STRING_LENGTH_EXACT` | 字符串必须是 {长} 字符 |
| `STRING_LENGTH_INVALID` | 字符串长度必须在 {min} 和{max} 字符之间 |
| `SUPPORT_RESOURCES_HELPLINE_INVALID` | 从列表中选择此主题和国家求助热线 |
| `SUPPORT_RESOURCES_NOT_SENT` | 向报告账户发送支持信息，并首先提供支持。支持仅在发送后一天工作 |
| `SUPPORT_RESOURCES_REASON_INVALID` | 留言只能说有人担心，当它关闭一个报告或从一个被报道的消息开始 |
| `SUPPORT_RESOURCES_REPORT_INVALID` | 只有关于该账户或其消息的公开报告才能用支持信息关闭 |
| `SYSTEM_CHANNEL_MUST_BE_IN_GUILD` | 系统频道必须在这个社区 |
| `SYSTEM_CHANNEL_MUST_BE_TEXT` | 系统频道必须是文本频道 |
| `TAG_ALREADY_TAKEN` | 此标签已经取下 |
| `THIS_VANITY_URL_IS_ALREADY_TAKEN` | 这个虚荣的URL已经取走 |
| `TICKET_ALREADY_COMPLETED` | 这张票已经写好了 |
| `TIMEOUT_CANNOT_EXCEED_365_DAYS` | 超时不能超过 {max Days} 以后的日子 |
| `TOO_LARGE` | 同步首选项超过 { max_bytes } 字节 |
| `TOO_MANY_ALLOWED_DOMAINS` | 此列表最多可有 {max} 域 |
| `TOO_MANY_EMBEDS` | 嵌入太多的内地 |
| `TOO_MANY_FILES` | 过多的文件 |
| `TOO_MANY_POLL_ANSWERS` | 民意调查可以有 {max} 答案 |
| `TOO_MANY_USERS_WITH_THIS_USERNAME` | 这个用户名的用户太多了 |
| `TOO_MANY_USERS_WITH_USERNAME_TRY_DIFFERENT` | 这个用户名的用户太多了 |
| `TOTP_NOT_ENABLED` | 使用认证器应用程序的双因子认证不能用于此账户 |
| `UNCLAIMED_ACCOUNTS_CAN_ONLY_SET_EMAIL_VIA_TOKEN` | 在更改你的资料之前填入你的帐户 |
| `UNRESOLVED_ATTACHMENT_URL` | 检测出未解析的 `attachment://` URL |
| `UPLOADED_ATTACHMENT_NOT_FOUND` | 上传的附件 {文件名} 未找到 |
| `UPLOADED_PARTS_MISSING` | 此上传的部分缺失。再上传一次，然后完成上传 |
| `URL_HOSTNAME_NOT_RESOLVABLE` | ReOverChat 无法在此 URL 中查找主机名 |
| `URL_LENGTH_INVALID` | URL 必须在 {min} 和{max} 字符之间 |
| `URL_MUST_USE_HTTPS` | URL 必须从https://开始 |
| `URL_NOT_PUBLICLY_ROUTABLE` | URL 必须确定一个公开的路由地址 |
| `USERNAME_ALREADY_TAKEN` | 此用户名已被取用 |
| `USERNAME_CANNOT_CONTAIN_RESERVED_TERMS` | 用户名不能包含"豪华"或"系统消息" |
| `USERNAME_CHANGED_TOO_MANY_TIMES` | 最近你经常改名 |
| `USERNAME_INVALID_CHARACTERS` | 用户名只能包含拉丁字母(a-z, A-Z),数字(0-9)和下划线(_). |
| `USERNAME_LENGTH_INVALID` | 用户名必须在 {min} 和{max} 字符之间 |
| `USERNAME_RESERVED_VALUE` | 用户名不能是"每个人"或"这里" |
| `USER_DOES_NOT_HAVE_AN_EMAIL_ADDRESS` | 这个用户没有电子邮件地址 |
| `USER_IS_NOT_BANNED` | 这个用户不被禁止 |
| `USER_MUST_BE_A_BOT_TO_BE_MARKED_AS_A_SYSTEM_USER` | 用户必须是被标记为系统用户的bot |
| `USER_NOT_IN_CHANNEL` | 这个用户不在频道里 |
| `VALUE_MUST_BE_INTEGER_IN_RANGE` | `{name}` 的值必须是 {minValue} 和 {maxValue} 之间的 integer。 |
| `VANITY_URL_CODE_ALREADY_TAKEN` | 虚空 URL 代码已被取用 |
| `VANITY_URL_CODE_CANNOT_CONTAIN_FLUXER` | 虚空 URL 代码不能包含"豪华" |
| `VANITY_URL_CODE_LENGTH_INVALID` | 虚度 URL 代码必须在 {min} 和{max} 字符之间 |
| `VANITY_URL_INVALID_CHARACTERS` | Vanity URL 只能包含小写字母 (a-z),数字字母 (0-9)和连字符 (-) |
| `VANITY_URL_REQUIRES_FEATURE` | 虚度 URL 需要 VANITY_URL 特性 |
| `VERIFICATION_BASIS_REQUIRES_EMAIL_DELIVERY` | 账户只能在电子邮件发送时通过确认的电子邮件进行核实 |
| `VERIFICATION_CODE_EXPIRED` | 验证代码已过期 |
| `VERIFICATION_CODE_NOT_ISSUED` | 没有发布核查代码 |
| `VISIONARY_REQUIRED_FOR_DISCRIMINATOR` | 你一定在"幻相"的一生计划里用那个歧视者 |
| `VOICE_ACTIVITY_SHARING_ON_COOLDOWN` | 您只能每24小时更新一次语音共享活动 |
| `VOICE_CHANNELS_CANNOT_BE_ABOVE_TEXT_CHANNELS` | 语音频道不能位于文本频道之上，属于同一类别 |
| `VOICE_MESSAGES_ATTACHMENT_DURATION_REQUIRED` | 语音消息附件必须指定持续时间 |
| `VOICE_MESSAGES_ATTACHMENT_MUST_BE_AUDIO` | 语音消息附件必须是音频文件 |
| `VOICE_MESSAGES_ATTACHMENT_WAVEFORM_REQUIRED` | 语音消息附件必须包括波形数据 |
| `VOICE_MESSAGES_CANNOT_HAVE_A_POLL` | 语音信息不能有民调 |
| `VOICE_MESSAGES_CANNOT_HAVE_CONTENT` | 语音信息不能有文本内容 |
| `VOICE_MESSAGES_CANNOT_HAVE_EMBEDS` | 语音信息不能嵌入 |
| `VOICE_MESSAGES_CANNOT_HAVE_FAVORITE_MEMES` | 语音信息不能保存媒体 |
| `VOICE_MESSAGES_CANNOT_HAVE_STICKERS` | 语音信息不能有贴纸 |
| `VOICE_MESSAGES_DURATION_EXCEEDS_LIMIT` | 语音信息持续时间不能超过 {maxDirection} 秒 |
| `VOICE_MESSAGES_REQUIRE_SINGLE_ATTACHMENT` | 语音信息必须包含一个附件 |
| `WEBHOOK_NAME_LENGTH_INVALID` | Webhook 名称必须在 {min} 和 {max} 字符之间 |

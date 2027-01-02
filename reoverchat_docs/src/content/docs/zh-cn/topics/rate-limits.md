---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 速率限制
description: HTTP API 如何限制请求、429 响应以及速率限制响应头。
---

请求过多时会返回 429，`code` 为 `RATE_LIMITED`。请按[响应体](#rate-limit-response-object)中的 `retry_after` 秒数等待后重发请求。

<a id="buckets"></a>

## 分桶

每个 HTTP API 与管理 API 操作都声明一个分桶，其参考章节会说明该桶允许的请求数。名称中带路径参数的分桶（例如 `guild:emojis:list::guild_id`）会为该参数的每个值分别计算配额。

每个调用方有自己的配额；即使同一账号，用户会话、机器人令牌、管理 API 密钥与 OAuth2 应用也分别视为不同的调用方。

没有令牌的请求按客户端 IP 地址计数；IPv6 按 `/64` 网段计数。

每个请求还计入每个调用方每秒 50 次的全局桶。拥有 [`HIGH_GLOBAL_RATE_LIMIT`](/zh-cn/admin-api/users/#account-flags) 标志的账号为每秒 1,200 次；拥有 [`RATE_LIMIT_BYPASS`](/zh-cn/admin-api/users/#account-flags) 的账号跳过全局桶与所有路由桶，但仍受[处理器内部实施的其他限制](#limits-enforced-inside-a-handler)约束。

执行 webhook（含 GitHub、Slack、Instatus 与 Libredesk 回调）、通过 webhook 的令牌 URL 获取/编辑/删除其消息，以及[接收 Stripe webhook](/zh-cn/http-api/billing/#receive-stripe-webhook) 不计入全局桶。

分桶持续补充。即使 API 以错误拒绝了请求，该请求仍然计数。

<a id="rate-limit-response-object"></a>

## 速率限制响应对象

429 响应体在[错误响应](/zh-cn/http-api/#error-response)的基础上增加两个字段。

<a id="structure"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| code | string | `RATE_LIMITED`，或来自某个[操作限制](#limits-enforced-inside-a-handler)的更具体代码 |
| message | string | 按请求[语言区域](/zh-cn/topics/locales/#negotiation)显示的速率限制消息 |
| global | boolean | 是否由全局桶拒绝了该请求 |
| retry_after | number | 需要等待的秒数：分桶拒绝时为小数（至少 0.001），大多数操作限制为整数秒 |

<a id="example"></a>

### 示例

```json
{
  "code": "RATE_LIMITED",
  "message": "You're being rate limited.",
  "global": false,
  "retry_after": 0.428
}
```

<a id="rate-limit-headers"></a>

## 速率限制响应头

每个 429 都有 `Retry-After`。带[速率限制响应对象](#rate-limit-response-object)的 429 还有 `X-RateLimit-Scope`，路由分桶拒绝时还会有其余 `X-RateLimit-*` 响应头。成功响应只在机器人令牌或 webhook 令牌时才带路由响应头。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| Retry-After? | string | 需要等待的秒数，向上取整（至少 1） |
| X-RateLimit-Scope? | string | 拒绝该请求的[范围](#scopes) |
| X-RateLimit-Global? | string | 全局桶拒绝时为 `true`，且不发送路由响应头 |
| X-RateLimit-Limit? | string | 路由桶一次允许的最多请求数 |
| X-RateLimit-Remaining? | string | 路由桶当前还允许的请求数，被拒时为 0 |
| X-RateLimit-Reset? | string | 路由桶再次满额时的 Unix 时间（秒） |
| X-RateLimit-Reset-After? | string | 路由桶再次满额还需等待的秒数 |
| X-RateLimit-Bucket? | string | 该路由桶的 16 位十六进制 ID；触发操作限制时不发送 |

重置类响应头说明分桶何时再次满额，而 `retry_after` 说明何时可以再发一个请求。浏览器客户端无法跨域读取这些响应头，应使用响应体中的 `retry_after`。

<a id="scopes"></a>

### 范围

| 值 | 说明 |
| --- | --- |
| user | 路由桶，仅为你个人计数 |
| global | 全局桶 |
| shared | 与其他成员共享的配额，例如公告频道限制或语音通话中的音效 |

<a id="handling-a-429"></a>

## 处理 429

- 使用响应体里的 `retry_after`，因为 `Retry-After` 已向上取整为整秒。
- 当 `global` 为 true 时，暂停使用该令牌的所有请求。
- 对机器人而言，在每个成功响应上读取 `X-RateLimit-Remaining`，并在它接近 0 时降低请求速率。

<a id="limits-enforced-inside-a-handler"></a>

## 处理器内部实施的限制

部分操作在路由桶与全局桶之外还有额外限制，且 `RATE_LIMIT_BYPASS` 不会跳过它们。

<a id="limits-that-return-429"></a>

### 返回 429 的限制

以下限制返回 429，并带有[速率限制响应对象](#rate-limit-response-object)与[响应头](#rate-limit-headers)。

| 操作 | 限制 |
| --- | --- |
| [密码登录](/zh-cn/http-api/authentication/#log-in-with-a-password) | 同一邮箱地址每 15 分钟 5 次，同一 IP 地址每 30 分钟 10 次登录失败 |
| [注册账号](/zh-cn/http-api/authentication/#register-an-account) | 同一邮箱地址每 15 分钟 3 次，同一 IP 地址每小时 3 次，同一子网每小时 15 次 |
| [重发邮箱验证](/zh-cn/http-api/authentication/#resend-email-verification) | 同一账号每 15 分钟 3 次 |
| [请求找回密码](/zh-cn/http-api/authentication/#request-password-recovery) | 同一邮箱地址每 30 分钟 5 次，同一 IP 地址每 30 分钟 20 次 |
| [找回账号](/zh-cn/http-api/authentication/#recover-an-account) | 同一 IP 地址每 30 分钟 10 次；同一 IP 地址对同一用户名每 30 分钟 5 次 |
| [开始邮箱变更](/zh-cn/http-api/users/email-and-password/#start-email-change) | 每 15 分钟向当前地址发送 3 次、向新地址发送 5 次验证码；每个票据每 30 秒一次 |
| [开始密码变更](/zh-cn/http-api/users/email-and-password/#start-password-change) | 每 15 分钟发送 3 次验证码；每个票据每 30 秒一次 |
| [提交消息举报流程](/zh-cn/http-api/reports/#submit-message-report-flow) | 同一举报人每小时 100 条、同一频道 30 条、同一社区 50 条、同一消息（所有举报人合计）20 条。最高优先级理由的举报不计入这些限制 |
| [创建 DSA 举报](/zh-cn/http-api/reports/#create-dsa-report) | 同一邮箱地址每小时 100 条 |

在使用用户名登录的实例上，密码登录对同一 IP 地址的同一用户名每 15 分钟允许 5 次尝试，同一用户名每小时允许 100 次登录失败，同时仍适用 IP 地址限制。

注册[即时账号](/zh-cn/admin-api/instance/#auth-configuration-object)不使用[注册账号](/zh-cn/http-api/authentication/#register-an-account)的限制。它允许同一 IP 地址每小时 5 次、每天 20 次，同一子网每小时 40 次。

[重发 IP 授权](/zh-cn/http-api/authentication/#resend-ip-authorization)每个票据只允许重发一次，且需在票据签发 30 秒之后。过早重发会返回 429 `IP_AUTHORIZATION_RESEND_COOLDOWN`，响应体带 `retry_after` 与 `resend_available_in`、`Retry-After` 响应头，但没有 `X-RateLimit-*` 响应头。对该票据第二次重发会返回 400 `IP_AUTHORIZATION_RESEND_LIMIT_EXCEEDED`。

<a id="announcement-channel-limits"></a>

### 公告频道限制

这些限制返回的 `X-RateLimit-Scope` 为 `shared`。在该频道发布或编辑其已发布消息的所有人共用同一配额。

| 限制 | 代码 |
| --- | --- |
| 同一频道 10 次[交叉发布](/zh-cn/http-api/messages/#crosspost-message)，之后每 6 分钟 1 次 | `MESSAGE_CROSSPOST_RATE_LIMITED` |
| 对同一条已发布消息 3 次编辑，之后每 20 分钟 1 次 | `PUBLISHED_MESSAGE_EDIT_RATE_LIMITED` |

<a id="limits-that-return-400"></a>

### 返回 400 的限制

这些限制返回 400 `INVALID_FORM_BODY` 及一个[校验错误](/zh-cn/http-api/#validation-error-object)，其 `code` 说明命中了哪项限制，且没有 `retry_after` 或速率限制响应头。用户名限制适用于[修改当前用户](/zh-cn/http-api/users/current-user/#modify-current-user)与[更新机器人资料](/zh-cn/http-api/applications/#update-bot-profile)。其他资料限制适用于[修改当前用户](/zh-cn/http-api/users/current-user/#modify-current-user)与[修改当前服务器成员](/zh-cn/http-api/guild-members/#modify-current-guild-member)（后者按服务器分别计数）。

| 变更 | 限制 | 校验码 |
| --- | --- | --- |
| 用户名 | 每 3 小时 5 次用户名或 discriminator 变更 | `USERNAME_CHANGED_TOO_MANY_TIMES` |
| 简介 | 每 30 分钟 25 次 | `BIO_CHANGED_TOO_MANY_TIMES` |
| 代词 | 每 30 分钟 25 次 | `PRONOUNS_CHANGED_TOO_MANY_TIMES` |
| 主题色 | 每 30 分钟 25 次 | `ACCENT_COLOR_CHANGED_TOO_MANY_TIMES` |
| 头像 | 每 30 分钟 25 次 | `AVATAR_CHANGED_TOO_MANY_TIMES` |
| 横幅 | 每 30 分钟 25 次 | `BANNER_CHANGED_TOO_MANY_TIMES` |
| [语音活动共享](/zh-cn/http-api/users/settings/#modify-voice-activity-sharing) | 每 24 小时 1 次 | `VOICE_ACTIVITY_SHARING_ON_COOLDOWN` |
| [TOTP 登录](/zh-cn/http-api/authentication/#complete-login-with-totp) | 每 15 分钟 10 次尝试；同一 MFA 票据每 5 分钟 5 次 | `INVALID_CODE` |
| 使用 TOTP 的 [Sudo 模式](/zh-cn/http-api/users/mfa/#sudo-mode) | 每 15 分钟 10 次尝试 | `INVALID_MFA_CODE` |

TOTP 登录限制同样适用于[使用 WebAuthn MFA 完成登录](/zh-cn/http-api/authentication/#complete-login-with-webauthn-mfa)。

命中 MFA 票据限制时，该票据会被删除，你需要重新登录。

<a id="slowmode"></a>

## 慢速模式

当频道的 `rate_limit_per_user` 为 N 时，每位成员每 N 秒可发送一条消息。过早发送会返回 400 `SLOWMODE_RATE_LIMITED`，响应体带 `retry_after` 且有 `Retry-After` 响应头。

机器人与拥有 [BYPASS_SLOWMODE](/zh-cn/http-api/permissions/) 的成员不受限制。[获取频道慢速模式状态](/zh-cn/http-api/channels/#get-channel-slowmode-state)会返回你需要等待多久才能发送。

<a id="gateway-and-media"></a>

## 网关与媒体

网关有[自己的限制](/zh-cn/gateway/limits-and-rate-limits/)。[媒体代理](/zh-cn/media-proxy/overview/)不对请求计数。

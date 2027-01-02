---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 认证
description: 如何向 HTTP API 与网关发送凭据，以及凭据缺失或不足时会得到的错误。
---

在 `Authorization` 头中发送一个凭据，类型须为该操作所接受。[登录与注册路由](/zh-cn/http-api/authentication/)以及 [OAuth2](/zh-cn/http-api/oauth2/) 负责签发与吊销凭据。

任何持有凭据的人都可以以该凭据主人的身份行事。

请勿把凭据放进 URL、日志或源码；Webhook URL、[已签名媒体路径](/zh-cn/media-proxy/overview/)与[上传能力](/zh-cn/media-proxy/upload-relay/)同样应作为机密对待。

<a id="authorization-schemes"></a>

<a id="authorisation-schemes"></a>

## <span id="credential-handling"></span>授权方案

| 值 | 名称 | 说明 |
| --- | --- | --- |
| `Bot <token>` | 机器人令牌 | 认证应用的机器人账号 |
| `Bearer <token>` | OAuth2 访问令牌 | 由账号授予的访问权限，受令牌 scope 限制 |
| `<token>` | 用户会话令牌 | 已登录用户的会话，也可写作 `Bearer <token>` |
| `Admin <token>` | 管理 API 密钥 | 仅在 `/v1/admin` 之下被接受 |

方案前缀区分大小写。

<a id="token-formats"></a>

## 令牌格式

机器人令牌形如 `<application_id>.<secret>`，用户会话令牌以 `flx_` 开头。其他凭据没有固定格式。

:::caution[机密只显示一次]
机器人令牌、管理 API 密钥或客户端密钥只会出现在创建它的那次响应中。
:::

轮换机器人令牌或客户端密钥会立即作废旧值，轮换机器人令牌还会结束其网关会话。要更换管理 API 密钥，请吊销它并另行创建一个。

<a id="bot-tokens"></a>

## 机器人令牌

机器人不能使用仅限用户账号的操作，会收到 403 `ACCESS_DENIED`。机器人账号调用登录、密码找回或其他[登录与注册路由](/zh-cn/http-api/authentication/)时会收到 403 `BOT_USER_AUTH_ENDPOINT_ACCESS_DENIED`。

<a id="oauth2-access-tokens"></a>

## OAuth2 访问令牌

OAuth2 访问令牌以其授权账号的身份行事。只有支持 OAuth2 的操作才接受它，其他用户操作会返回 403 `ACCESS_DENIED`。

同时接受会话令牌与访问令牌的操作只对访问令牌检查 scope；仅接受访问令牌的操作对其他任何凭据都会返回 401 `UNAUTHORIZED`，缺少[scope](/zh-cn/http-api/oauth2/#oauth2-scopes)则返回 403 `MISSING_OAUTH_SCOPE`。

<a id="missing-oauth2-scope-body"></a>

### 缺少 OAuth2 scope 的响应体

403 `MISSING_OAUTH_SCOPE` 的响应体在 `code` 与 `message` 之外还有该字段。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| required_scope | string | 该请求所缺少的 [OAuth2 scope](/zh-cn/http-api/oauth2/#oauth2-scopes) |

<a id="admin-api-keys"></a>

## 管理 API 密钥

[管理 API](/zh-cn/admin-api/) 密钥在 `/v1/admin` 之下的路由上以创建者身份认证。会话令牌同样可用，内置 Admin 应用签发的 OAuth2 bearer 令牌也可用。机器人令牌会返回 401 `UNAUTHORIZED`，其他应用签发的 bearer 令牌会返回 403 `ACCESS_DENIED`。

该用户需要 `admin:authenticate` ACL 或 `*`，否则请求返回 403 `MISSING_PERMISSIONS`。使用密钥的请求还要求该操作所需的 ACL 同时满足于密钥及其主人，否则返回 403 `MISSING_ACL`。

<a id="authorization-outcomes"></a>

<a id="authorisation-outcomes"></a>

## 授权结果

对受保护操作，凭据缺失、格式错误、未知、过期或被吊销时返回 401 `UNAUTHORIZED`，且响应不会说明具体是哪一种。身份有效但被该操作拒绝时返回 403 `ACCESS_DENIED`。

对[子区](/zh-cn/http-api/threads/)、[子区成员](/zh-cn/http-api/thread-members/)与[论坛](/zh-cn/http-api/forums/)的请求需要机器人令牌，或具有 `channel_threads` [客户端能力](/zh-cn/http-api/threads/#client-capability)的会话令牌。其他请求会得到 404 `NOT_FOUND`。

在无需认证的操作上携带凭据，将以基于账号的[速率限制](/zh-cn/topics/rate-limits/)代替基于 IP 地址的限制，并可能免除 [CAPTCHA](/zh-cn/topics/captcha/) 验证。

反复的认证失败可能导致你的 IP 地址被封禁；每次重试被拒的凭据都算一次失败。

<a id="single-sign-on-enforcement"></a>

## 强制单点登录

当实例强制单点登录时，以下[登录与注册路由](/zh-cn/http-api/authentication/)及账号操作会返回 403 `SSO_REQUIRED`。

开启强制不会结束现有会话，也不会吊销令牌与密钥。

| 分组 | 操作 |
| --- | --- |
| 登录 | 识别账号、密码登录、可发现的 WebAuthn 选项、WebAuthn 登录 |
| 邮箱验证码登录 | 发送与验证邮箱验证码 |
| 注册 | 注册、开始与创建网站账号 |
| 多因素登录 | TOTP、WebAuthn MFA 选项、WebAuthn MFA |
| 邮箱 | 验证、重发验证、撤销邮箱变更 |
| 找回 | 请求、校验与重置密码，找回账号 |
| IP 授权 | 授权、重发、轮询 |
| 账号 | 修改密码、创建恢复套件 |
| 其他 | 获取用户名建议、检查用户名可用性 |

当提供方的声明不匹配任何账号且实例自身不创建账号时，单点登录回调返回同样的错误码。

强制启用期间，已关联提供方的账号无法修改邮箱或密码，也无法[断开 SSO](/zh-cn/http-api/authentication/#disconnect-sso)。[邮箱与密码](/zh-cn/http-api/users/email-and-password/)操作返回 403 `SSO_REQUIRED`，在请求体中带 `new_password` 或 `email_token` 的[更新当前用户](/zh-cn/http-api/users/current-user/)亦然。

<a id="account-restrictions"></a>

## 账号限制

[受限账号](/zh-cn/http-api/users/#account-limitation)在其限制覆盖的操作上会收到 403 `ACCOUNT_LIMITED`。[未验证账号](/zh-cn/http-api/users/#account-tiers)可能被拒绝涉及他人的操作。仍需[设置出生日期](/zh-cn/http-api/users/current-user/#set-date-of-birth)的账号在大多数操作上会收到 403 `DATE_OF_BIRTH_REQUIRED`。

<a id="sudo-mode"></a>

## Sudo 模式

Sudo 模式是对账号持有人近期重新验证过凭据的证明。需要它的操作会加以说明；没有有效证明时返回 403 `SUDO_MODE_REQUIRED`。请将证明作为[确认（sudo）验证对象](/zh-cn/http-api/users/mfa/#sudo-verification-object)的字段放在请求体中发送。

通过 TOTP、通行密钥或邮件验证码验证后，响应会在 `X-Fluxer-Sudo-Mode-JWT` 头中返回一个令牌。在五分钟内于请求头中携带它即可跳过证明。密码验证不会返回令牌，之后每次需要 sudo 模式的请求都必须在请求体中再次发送密码。

机器人账号，或没有密码、TOTP 密钥、WebAuthn 凭据、已确认邮箱的账号无需证明即可通过 sudo 模式。如果该账号关联了 SSO，则只能从最近 10 分钟内通过 SSO 登录的会话通过。SSO 关闭时，此类账号无法通过 sudo 模式，需要在 SSO 关闭之前设置密码。仅有已确认邮箱的账号通过[邮件验证码](/zh-cn/http-api/users/mfa/#send-a-sudo-email-code)证明。`SUDO_MODE_REQUIRED` 响应会在 [`methods`](/zh-cn/http-api/users/mfa/#sudo-mode-methods-object) 中列出该账号可发送的[证明](/zh-cn/http-api/users/mfa/#sudo-mode)。

<a id="gateway-authentication"></a>

## 网关认证

在 [Identify](/zh-cn/gateway/commands/#identify) 中发送机器人令牌或用户会话令牌。无效或被吊销的凭据会以[关闭码 `4004`](/zh-cn/gateway/opcodes-and-close-codes/#close-codes) 关闭连接，缺少 `token` 则以 `4002` 关闭。

<a id="webhooks-and-media"></a>

## Webhook 与媒体

[Webhook](/zh-cn/http-api/webhooks/) 执行从路径中取得 webhook ID 与令牌，不接受 `Authorization` 凭据。[媒体代理](/zh-cn/media-proxy/overview/)忽略 `Authorization` 头。

已存储的对象在其路径上公开可访问，外部媒体需要路径签名，中继请求需要在请求 URL 中带有[上传能力](/zh-cn/media-proxy/upload-relay/)。

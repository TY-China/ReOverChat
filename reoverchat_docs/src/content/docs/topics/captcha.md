---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: CAPTCHA 验证处理
description: 客户端如何完成 ALTCHA 工作量证明校验。
---

一些操作在请求未解决挑战时，会以[阿尔恰](https://altcha.org)的证明工作挑战返回400 `CAPTCHA_REQUIRED`. 您的客户端在不使用用户输入的情况下解决，并用 `X-Captcha-Token` 头重试。

<a id="turn-the-check-on-or-off"></a>

## 打开或关闭支票

支票默认是开的一个实例管理员可以在[抓取配置](/admin-api/instance/#captcha-configuration-object)中关闭或改变成本。[实例发现](/http-api/instance/#captcha-configuration-object)中的`captcha.provider`字段为`altcha`,而检查在开时为`altcha`;而`none`在关闭时为`none`.

<a id="solve-a-challenge"></a>

## 解决难题

1. 国家不使用`X-Captcha-Token`发送请求。2. 国家从400 `CAPTCHA_REQUIRED` [错误回应](/http-api/#error-response)读取`altcha_challenge` . 3个用支持`PBKDF2/SHA-256`的ALTCHA v2解析器解决。4,第4条。用 `X-Captcha-Token` 设置到 [符号](#token-format) 重试同样的请求。

错误响应有这些字段与`code`和`message`相并列。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| captcha_provider | string | 总是`altcha` |
| altcha_challenge | object | ALTCHA v2挑战，有`parameters`和`signature` |

挑战一次并持续了10分钟。一个被拒绝的令牌返回 400 `INVALID_CAPTCHA`, 并在同一字段里有新的挑战。

一些行动在大量使用后使其挑战变得更加困难。总是在您得到的最新错误响应中解决挑战。

<a id="token-format"></a>

## 调试格式

指使符是这个JSON object的基码64,最多可以有4096个字符。复制`parameters`和`signature` 不变的从`altcha_challenge`.

```json
{
  "challenge": {"parameters": {}, "signature": "..."},
  "solution": {"counter": 0, "derivedKey": "..."}
}
```

`solution.time`是可选的。

<a id="gated-operations"></a>

## 联合业务

检查之后，这些需要解决的挑战。

| 方法 | 路线 | 运行 |
| --- | --- | --- |
| POST | /v1/auth/register | [注册账户](/http-api/authentication/#register-an-account) |
| POST | /v1/auth/register/handoff | [启动网站账户](/http-api/authentication/#start-an-account-for-the-website) |
| POST | /v1/auth/login | [登录密码](/http-api/authentication/#log-in-with-a-password) |
| POST | /v1/auth/forgot | [请求恢复密码](/http-api/authentication/#request-password-recovery) |
| POST | /v1/auth/recover | [收回一个账户](/http-api/authentication/#recover-an-account) |
| POST | /v1/oauth2/applications | [创建应用程序](/http-api/applications/#create-application) |
| POST | /v1/gifts/{code}/redeem | [重礼](/http-api/gifts/#redeem-gift) |
| POST | /v1/users/@me/channels | [创建私有频道](/http-api/users/private-channels/#create-private-channel) |
| PUT | /v1/channels/{channel_id}/recipients/{user_id} | [添加组直接信件收件人](/http-api/channels/#add-group-direct-message-recipient) |

创建私人频道需要挑战，只当机体有`recipients` 时，这让一个团体直接消息。[发送电子邮件代码](/http-api/authentication/#send-an-email-code)需要一个注册。发送一个电子邮件代码，[识别账户](/http-api/authentication/#identify-an-account)和[验证电子邮件代码](/http-api/authentication/#verify-an-email-code)在从一个网络重用后也需要一个，用于一个电子邮件地址或跨实例。

有些账户跳过支票。不管怎么说，每一次登门行动都要面对挑战

<a id="error-codes"></a>

## 错误代码

| 代码 | 状态 | 说明 |
| --- | --- | --- |
| CAPTCHA_REQUIRED | 400 | 行动是关上门的，请求没有符号 |
| INVALID_CAPTCHA | 400 | 符号有畸形、过期、已经使用或错误 |

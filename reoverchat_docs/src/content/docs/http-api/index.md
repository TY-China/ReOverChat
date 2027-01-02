---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: HTTP API
description: 请求格式、通用请求头、跨域策略、错误对象以及资源页面列表。
---

使用HTTP API读取并更改资源。

<a id="base-url"></a>

## 基数 URL

- 每一个路径都以 `/v1` 开始于 [`/.well-known/fluxer`](/http-api/instance/#get-instance-discovery) 的基底 URL 下。- 第三方客户使用`endpoints.api_public`。- 每一个实例都服务于其OpenAPI 3.1文件 [`/v1/openapi.json`](/http-api/instance/#get-openapi-document)。

<a id="conventions"></a>

## 公约

- 附加计数等限制因实例而异，每个实例返回自己的[实例发现](/http-api/instance/#limit-keys)。- 字段表格使用 [字段标记](/#field-notation) 进行可选和可失效的字段。

<a id="resource-pages"></a>

## 资源页面

| 页次 | 记录什么 |
| --- | --- |
| [错误](/http-api/errors/) | 错误响应、状态代码和每个错误代码 |
| [部署可用性](/http-api/deployment-availability/) | 仅在付费或账单开出时才使用路线 |
| [认证资源](/http-api/authentication/) | 注册、登录、MFA、WebAuthn、SSO、恢复、会话 |
| [网关](/http-api/gateway/) | 网关端点发现和会话启动预算 |
| [实例](/http-api/instance/) | 实例发现、地理定位、限制密钥、OpenAPI 文档 |
| [实验](/http-api/experiments/) | 实验任务和如何为其投票 |
| [OAuth2 证书](/http-api/oauth2/) | 授权、同意、指示、回顾、撤销 |
| [应用程序](/http-api/applications/) | 应用程序、机器人账户、客户秘密、机器人标志 |
| [连接](/http-api/connections/) | 外部账户连接 |
| [用户](/http-api/users/) | 用户 object 和共享用户列表 |
| [当前用户](/http-api/users/current-user/) | 您的账户、简介、生命周期和政策接受度 |
| [用户设置](/http-api/users/settings/) | 账户、通知和隐私设置，盾文件夹 |
| [用户设置 Protobuf](/http-api/users/settings-protobuf/) | 结构化客户优先信息 |
| [电子邮件和密码更改](/http-api/users/email-and-password/) | 罚单上的证明变化流 |
| [多要素认证](/http-api/users/mfa/) | TOTP、备份代码、WebAuthn 证书、sudo 校验 |
| [关系](/http-api/users/relationships/) | 朋友，朋友的请求，街区 |
| [用户注释](/http-api/users/notes/) | 关于用户的私人笔记 |
| [私人频道](/http-api/users/private-channels/) | 直接消息和分组直接消息通道 |
| [推动通知](/http-api/users/push-notifications/) | 注册推送设备 |
| [用户内容集](/http-api/users/content/) | 最近提及、保存信件、删除信件 |
| [礼品库存](/http-api/users/gifts/) | 贵重礼物代码 |
| [数据导出](/http-api/users/data-harvest/) | 请求和下载您的数据副本 |
| [读取状态](/http-api/read-states/) | 读取确认和引用计数 |
| [菜单](/http-api/memes/) | 已保存的媒体和GIF URL分辨率 |
| [全球投资框架](/http-api/gifs/) | GIF 搜索、突出和趋势化的列名、共享登记 |
| [主题](/http-api/themes/) | 可共享自定义 CSS 主题 |
| [频道](/http-api/channels/) | 频道、收件人、权限覆盖、慢模式 |
| [子区](/http-api/threads/) | 开始、存档和搜索子区 |
| [子区成员](/http-api/thread-members/) | 连接和退出子区，通知设置 |
| [论坛](/http-api/forums/) | 论坛和媒体频道、标签、帖子 |
| [电话](/http-api/calls/) | 呼叫资格，区域，铃声，终止 |
| [流线](/http-api/streams/) | 流键、区域、预览 |
| [阶段实例](/http-api/stage-instances/) | 开始、改变和结束阶段 |
| [普通语音状态](/http-api/guild-voice-states/) | 语音状态检查、手举起并分阶段发言 |
| [入口声音](/http-api/entrance-sounds/) | 入口声音收集和播放 |
| [信件](/http-api/messages/) | 信件、附件、嵌入物、历史、针、回应、打字 |
| [团体](/http-api/guilds/) | 关节物体和生命周期 |
| [团体频道](/http-api/guild-channels/) | 列出、创建和定位盾形频道 |
| [会员](/http-api/guild-members/) | 成员、简介、声音节制、角色 |
| [会员搜索](/http-api/guild-member-search/) | 成员搜索过滤和排序 |
| [结党节制](/http-api/guild-moderation/) | 禁令和临时禁令 |
| [同性恋](/http-api/guild-emojis/) | 服务器的emoji管理 |
| [普通贴纸](/http-api/guild-stickers/) | 服务器贴纸管理 |
| [表达式](/http-api/expressions/) | Emoji和贴纸元数据 |
| [联合审计记录](/http-api/guild-audit-logs/) | 审计条目、过滤器和审计理由 |
| [角色和权限](/http-api/permissions/) | 权限标志和角色 |
| [发现](/http-api/discovery/) | 公开的盾牌上市和上市申请 |
| [邀请](/http-api/invites/) | 请查询、创建、接受、删除 |
| [网络呼号](/http-api/webhooks/) | Webhook 管理、执行和提供者召回 |
| [搜索](/http-api/search/) | 全球信件搜索 |
| [打开](/http-api/unfurl/) | 外部 URL 元数据 |
| [计费](/http-api/billing/) | Stripe退货、礼品购买、Stripe网路 |
| [⁇](/http-api/premium/) | 定价、应享权利状况、订阅自助服务 |
| [礼品](/http-api/gifts/) | 礼品代码查询和赎回 |
| [报告](/http-api/reports/) | 安全报告和数字服务法通知 |

<a id="request-format"></a>

## 请求格式

- 发送JSON 尸体与`Content-Type: application/json`。- 答复是UTF -8 JSON,除非行动另有说明。- 每个`GET`路线也响应`HEAD`. - 未知路径，包括有后行斜线的已知路径，返回404 `NOT_FOUND`。- 超载实例返回 503 `SERVICE_UNAVAILABLE` 和 `Retry-After: 1`。

<a id="request-body-formats"></a>

## 请求正文格式

[创建信件](/http-api/messages/#create-message) , [修改信件](/http-api/messages/#modify-message) , [执行网点](/http-api/webhooks/#execute-webhook) 和 [开始线程](/http-api/threads/#start-thread) 附加文件时用这些字段取用 `multipart/form-data`.

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| payload_json? | string | JSON请求操作的负载 |
| 文档？ | file | 索引 `n` 的附件文件 |

- 指数`n`必须低于实例的[`max_attachments_per_message`](/http-api/instance/#limit-keys)限制。- 与`attachments` array中一个条目的`id`相匹配。- 索引不需要从零开始或者连续 - 一个畸形多分体返回400 `INVALID_FORM_BODY`,并使用验证码`FAILED_TO_PARSE_MULTIPART_FORM_DATA`。

要在发送前上传文件，请使用[附件上传](/topics/uploads/) . OAuth2标志操作取取`application/x-www-form-urlencoded`或`multipart/form-data`身体。

 <a id="input-normalization">  </a> 


<a id="input-normalisation"></a>

## 输入正常化

在验证前，ReOverChat 更改这些值：

- 空字符串和空巢对象成为`null`。- 一个空的躯体算作`{}`

创建信件、修改信件、执行 Webhook 并启动子区跳过此步骤。畸形的JSON返回了400 `INVALID_FORM_BODY`与`path`和`code` `INVALID_FORMAT`.

<a id="authentication"></a>

## 认证

每个行动都说它接受哪个[全权证书](/authentication/). OAuth2无记名标志只在标有OAuth2的路线上工作，而其他路线则返回403 `ACCESS_DENIED`.

<a id="standard-request-headers"></a>

## 标准请求头

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| 授权？ | string | 经认证的请求的证书 |
| 内容Type? | string | 体介质类型，对于多部分体而言，边界 |
| 接受语言吗？ | string | 当账户没有设置时使用的`message`错误的用地 |
| X -Audit -Log -Reason(英语：X -Audit -Log -Reason)? (英语). | string | 审计日志输入的原因(最多512个字符) |
| X-Fluxer-Sudo-Mode-JWT ? | string | [多要素认证](/http-api/users/mfa/#sudo-mode)的苏多令牌 |
| X -Captcha -Token? -是的，是的，长官 | string | [解决ALTCHA 挑战](/topics/captcha/) 时速 |
| X -请求 -ID? | string | 您选择的标识符，在响应中重复 |

<a id="standard-response-headers"></a>

## 标准响应标题

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| X-Fluxer-Version ? | string | 实例的构建版本 |
| X -请求 -ID? | string | 请求标识符，当您发送时生成 |
| X-Fluxer-Sudo-Mode-JWT ? | string | sudo 模式符号，当操作完成 sudo 证明时发送 |
| 缓存控制？ | string | `no-cache` 除非操作设置了自己的值或者主体为介质 |
| 重试之后？ | string | 等待429或503后的全部秒数 |

一个429, 以及任何对一个机器人或webhook符号的回应，都可以拥有[`X-RateLimit-*` headers](/topics/rate-limits/)。

<a id="rate-limits"></a>

## 费率限额

每条路线都有自己的桶子，大多数路线也算在全球桶子上。拒绝返回 429 [`RATE_LIMITED`](/topics/rate-limits/)。

<a id="conditional-routes"></a>

## 有条件的路线

自动托管的实例只服务于[一些路线](/http-api/deployment-availability/),而其付费模式或计费模式正在启动，并返回404`NOT_FOUND`给其他人。

<a id="cross-origin-requests"></a>

## 跨来源请求

只有实例的网络应用和营销来源被允许。其中一个请求得到`Access-Control-Allow-Origin` 设置到这个来源和`Vary: Origin`. API不使用饼干。以`Authorization`形式发送您的令牌。

<a id="routes-open-to-any-origin"></a>

### 向任何来源开放的路线

- [获取实例发现](/http-api/instance/#get-instance-discovery) ,[列出盾牌](/http-api/instance/#list-guild-badges) ,[获取 OpenAPI 文档](/http-api/instance/#get-openapi-document) ,[获取客户端的地理位置](/http-api/instance/#get-client-geolocation) 和[用WebFinger找演员](/http-api/unfurl/#look-up-the-actor-with-webfinger) 允许任何有`*`的出自。- Webhook执行路线也允许任何来源，[拒绝来源](/http-api/webhooks/#origin-refusal)除外。

<a id="headers"></a>

### 页眉

浏览器脚本只能看到`X-Fluxer-Version`和`ETag`响应头。跨源请求可以发送这些请求头：

- [标准请求头](#standard-request-headers)的报头 - `X-Requested-With` (英语：- `If-None-Match`(英语：- 兹克7兹克 - `X-Fluxer-*`客户端头

 <a id="error-response">  </a> 


<a id="error-response-object"></a>

## 错误响应 object

<a id="structure"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| code | string | 稳定为 [API 错误代码](/http-api/errors/#api-error-codes) |
| message | string | 请求语言描述 |
| errors? | array  [[validation error](#validation-error-object)   object ] | 无法验证的请求字段 |

一些代码添加了[更多顶级字段](/http-api/errors/#extra-fields). 忽略你不认识的字段。

<a id="validation-error-object"></a>

## 校验错误 object

一个400 `INVALID_FORM_BODY` 响应中，每个失败的字段有一个object的验证错误，其[验证代码](/http-api/errors/#validation-errors) .

<a id="structure-1"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| path | string | 失败的字段作为点行路径，如 `embeds.0.title` , 整个 object 或 `body` , 错误的 JSON。 |
| code? | string | [验证错误代码](/http-api/errors/#validation-error-codes) 时速 |
| message | string | 对失败的描述 |

<a id="example"></a>

### 示例

```json
{
  "code": "INVALID_FORM_BODY",
  "message": "Invalid form body.",
  "errors": [
    {"path": "name", "code": "INVALID_FORMAT", "message": "The provided value is in an invalid format."}
  ]
}
```



---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: 公告频道
description: 将公告频道的消息发布到关注它的频道中。
---

公告频道为[类型](/http-api/channels/#channel-types) `5`的盾形频道。当您在其中发布消息时，ReOverChat 将消息复制到每一个跟踪它的频道。每份由[频道跟踪器 Webhook](/http-api/webhooks/#webhook-types)在以下频道发布。

<a id="converting-a-channel"></a>

## 转换频道

以 [创建盾形频道](/http-api/guild-channels/#create-guild-channel) 和 `type` 设定为 `5` 创建一个，或者将文本通道变成一个并带 [修改频道](/http-api/channels/#modify-channel) 的回放。两者都需要`MANAGE_CHANNELS`许可。

将文本频道转换为公告频道，在文本频道跟随另一个公告频道时返回400 `CHANNEL_HAS_FOLLOWED_CHANNELS`,在拥有私用线程时返回400 `CHANNEL_HAS_THREADS`. 先删除其频道跟踪者webhoks或私用线程。

<a id="publishing"></a>

## 出版

[交叉张贴消息](/http-api/messages/#crosspost-message)发布一则消息并设定其`CROSSPOSTED` [信件标记](/http-api/messages/#message-flags). 你需要`SEND_MESSAGES`,和`MANAGE_MESSAGES`发布别人的留言。您只能发布一次消息，并且只能发布`DEFAULT`信息，而不是一个回复、转发或另一个公告频道的副本。

ReOverChat 创建背景中的拷贝。消息发布后开始播放的频道从未收到消息。

<a id="following"></a>

## 跟踪

[跟随公告频道](/http-api/channels/#follow-announcement-channel) 在任意行元的文本通道中创建频道后继器 webhook。您需要`VIEW_CHANNEL`在公告频道，`VIEW_CHANNEL`和`MANAGE_WEBHOOKS`在目标频道。

ReOverChat在目标频道上张贴了`CHANNEL_FOLLOW_ADD` [系统消息](/http-api/messages/#message-types).

[获取频道跟踪数据](/http-api/channels/#get-channel-follower-stats)计算了追随者，并用[删除网点](/http-api/webhooks/#delete-webhook)不跟随频道去删除了跟随者的webhook.

<a id="what-a-copy-has"></a>

## 复制的真够多的

副本有`IS_CROSSPOST`旗和`message_reference`给已发布消息。

| 编 | 在副本中 |
| --- | --- |
| 作者 | 追随者 webhook, 名称为 `Fluxer #updates` , 发送时有源行图标 |
| 内容 | 公布的内容 |
| 嵌入层 | 同样的嵌入 |
| 附录 | 相同的附件，带有相同的ID和 URL |
| 贴纸 | 同样的贴纸 |
| 标志 | 来源于`IS_CROSSPOST`+`SUPPRESS_EMBEDS`,`SUPPRESS_NOTIFICATIONS`和`VOICE_MESSAGE` |
| 提及 | 无，`@everyone` 在下面的盾中通知任何人 |

当已发布的消息被删除或无法显示时，副本会成为包含`[Original message deleted]`和`SOURCE_MESSAGE_DELETED`标志的占位符。

[获取信件交叉邮递源](/http-api/messages/#get-message-crosspost-source) 返回副本来源盾的公有简介。

<a id="content-rules"></a>

## 内容规则

- 只有标有18+的频道才能跟随标有18+的公告频道。——带有内容警告的公告频道只能被跟踪到带有内容警告或者标有"18+"的频道。——在以下频道不允许的情况下，将明确媒体从副本中遗漏出。

ReOverChat在每次发送和编辑时都会在创建后应用18+和内容警告规则。一个频道首先从自己的设置取出18+标记和内容警告，再从它的类别取出，再取出它的盾。

如果以下频道失败了"18+"或内容警告规则，则不会获得新副本，其副本在下一轮编辑时会成为占位符。

<a id="delivery"></a>

## 交付

ReOverChat在80分左右的时间里重复了8次失败的交付，然后放弃。

追随被暂停，而创造者则无法收看公告频道。在暂停期间发布的信息永远不会被发送，在暂停期间编辑已发布的信息会将其在该频道中的副本变成占位符。

任何信息都无法从用 [通知_附件_未分页](/http-api/guilds/#guild-features) 的盾上发送，或从用已禁用的信件发出的盾上发送。带有国旗后，已发布消息的编辑停止了对现有副本的更新，只是从已发布消息中去掉的附件也从副本中去除。

<a id="edits-and-deletions"></a>

## 编辑和删除

对已发布消息的编辑适用于每份副本，每份更新后副本发送[信件更新](/gateway/events/#message-update). 删除已发布的消息会将每份副本变成占位符，删除一份副本只删除该副本。

当一个实例管理员删除已发布的消息或其中一份副本时，已发布的消息和每份副本都会被删除。

<a id="cleanup"></a>

## 清理

| 活动 | 跟着 | 副本 |
| --- | --- | --- |
| 宣布频道已删除 | 删除 | 成为占位符 |
| 宣布频道转换为文本 | 删除 | 留下来，继续接收编辑和删除 |
| 源行被其所有者删除 | 删除 | 成为占位符 |
| 由实例管理员删除的出处 | 删除 | 删除 |
| 频道删除后 | 随频道删除 | 随频道删除 |
| 跟踪者已删除 Webhook | 删除 | 留下来，继续接收编辑和删除 |
| 跟踪者已移动 Webhook | 固定( P) | 留在上一个频道 |

每个被移除的跟踪发送[Webhooks 更新](/gateway/events/#webhooks-update). 后出或出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后出后

<a id="limits"></a>

## 限制

| 限制 | 数值 |
| --- | --- |
| 从一个公告频道发布 | 连续10次，每6分钟一次 |
| 编辑一个已发布的消息 | 连续3次，然后每20分钟一次 |
| 以下频道的 Webhokes | 15 默认 (`max_webhooks_per_channel` ) |
| 以下行驶图中的 Webhokes | 默认 1000 (`max_webhooks_per_guild` ) |

追随者网络呼喊数与两个网络呼喊限制数相抵。任何频道数量都可以跟随一个公告频道。发布和编辑限制以[他们自己的代码](/topics/rate-limits/#announcement-channel-limits) 返回429.

---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 事件过滤
description: 每个 Dispatch 会发送给哪些会话，以及如何减少收到的事件。
---

ReOverChat 没有网关 intent（intents）。Identify 会忽略 `intents` 字段；从 Discord 移植的客户端以 `v=1` 连接后，会收到这里描述的事件。你可以通过 [Lazy Request](/zh-cn/gateway/commands/#lazy-request) 订阅、[Identify](/zh-cn/gateway/commands/#identify) 的 `ignored_events` 列表以及 `CHANNEL_THREADS` [会话标志](/zh-cn/gateway/threads/#session-flag)来减少 [Dispatch](/zh-cn/gateway/events/) 流量。

<a id="permission-and-visibility"></a>

## 权限与可见性

ReOverChat 将每个服务器事件发送给「接收者」列中列出的会话。仍在连接该服务器的会话不会收到其中任何一个。

| 事件类别 | 接收者 |
| --- | --- |
| 频道创建、更新与删除，[Message Create](/zh-cn/gateway/events/#message-create)，[Message Delete Bulk](/zh-cn/gateway/events/#message-delete-bulk)，[Typing Start](/zh-cn/gateway/events/#typing-start)，[Channel Pins Update](/zh-cn/gateway/events/#channel-pins-update)，[Webhooks Update](/zh-cn/gateway/events/#webhooks-update) | 能查看该频道的会话 |
| [Message Update](/zh-cn/gateway/events/#message-update)、[Message Delete](/zh-cn/gateway/events/#message-delete) 与表情回应事件 | 能查看该频道且能访问该消息的会话 |
| [Invite Create](/zh-cn/gateway/events/#invite-create) 与 [Invite Delete](/zh-cn/gateway/events/#invite-delete) | 在邀请所在频道拥有 `MANAGE_CHANNELS` 的会话 |
| [Guild Audit Log Entry Create](/zh-cn/gateway/events/#guild-audit-log-entry-create) | 拥有 `VIEW_AUDIT_LOG` 的会话。涉及子区的条目需要[子区访问权限](/zh-cn/gateway/threads/#session-flag)。 |
| [Voice State Update](/zh-cn/gateway/events/#voice-state-update) | 能查看该语音状态所在频道或用户离开的频道的会话；在舞台频道中按[舞台规则](#stages) |
| [Stage Instance Create](/zh-cn/gateway/events/#stage-instance-create)、[Stage Instance Update](/zh-cn/gateway/events/#stage-instance-update) 与 [Stage Instance Delete](/zh-cn/gateway/events/#stage-instance-delete) | 支持舞台且能查看该频道的会话 |
| [Stage Counts Update](/zh-cn/gateway/events/#stage-counts-update) | 支持舞台、能查看该频道的活跃会话 |
| [Stage Audience List Update](/zh-cn/gateway/events/#stage-audience-list-update) | 用 `stage_audience` 订阅该列表的会话 |
| 子区事件 | 见[网关子区](/zh-cn/gateway/threads/#dispatch-events)中各事件的说明 |
| 其他所有事件 | 所有已连接到该服务器的会话 |

当会话拥有 `VIEW_CHANNEL` 时可以查看频道；当它能查看某个分类下的任一频道时可以查看该分类。语音频道中的用户即使权限变更使其不可见，在离开之前仍能查看它。

当会话拥有 `READ_MESSAGE_HISTORY` 或消息新于服务器的[消息历史截止点](/zh-cn/http-api/guilds/#guild-object)时，可以访问该消息。

[Channel Update Bulk](/zh-cn/gateway/events/#channel-update-bulk) 只包含该会话能查看的频道。

在服务器频道中，若向[添加自己的表情回应](/zh-cn/http-api/messages/#add-own-reaction)、[移除自己的表情回应](/zh-cn/http-api/messages/#remove-own-reaction)或[移除他人的表情回应](/zh-cn/http-api/messages/#remove-another-users-reaction)传入 `session_id` 查询参数，则该会话不会因该变更收到 [Message Reaction Add](/zh-cn/gateway/events/#message-reaction-add) 或 [Message Reaction Remove](/zh-cn/gateway/events/#message-reaction-remove)。在私密频道中，会话仍会收到该事件，且 `session_id` 会被设置。

具有 `UNAVAILABLE_FOR_EVERYONE` 或 `UNAVAILABLE_FOR_EVERYONE_BUT_STAFF` 特性的服务器只发送 [Guild Update](/zh-cn/gateway/events/#guild-update)。

<a id="active-and-passive-guilds"></a>

## 活跃与被动服务器

在成员超过 250 人的服务器中，用户会话在被 [Lazy Request](/zh-cn/gateway/commands/#lazy-request) 为该服务器设置 `active: true` 之前处于被动状态。[Identify](/zh-cn/gateway/commands/#identify) 的 `initial_guild_id` 所指定的服务器默认是活跃的，机器人会话永远不是被动的。

较大服务器中的被动会话只会收到以下事件：

- [Guild Update](/zh-cn/gateway/events/#guild-update) 与 [Guild Delete](/zh-cn/gateway/events/#guild-delete)
- [Guild Role Update](/zh-cn/gateway/events/#guild-role-update) 与 [Guild Role Update Bulk](/zh-cn/gateway/events/#guild-role-update-bulk)
- [Channel Create](/zh-cn/gateway/events/#channel-create)、[Channel Update](/zh-cn/gateway/events/#channel-update)、[Channel Update Bulk](/zh-cn/gateway/events/#channel-update-bulk) 与 [Channel Delete](/zh-cn/gateway/events/#channel-delete)
- [Guild Audit Log Entry Create](/zh-cn/gateway/events/#guild-audit-log-entry-create)
- 提及该会话用户的 [Message Create](/zh-cn/gateway/events/#message-create) 与 [Message Update](/zh-cn/gateway/events/#message-update)，以及该用户自己消息的 Message Create
- 该会话用户本人的 [Guild Member Update](/zh-cn/gateway/events/#guild-member-update) 与 [Guild Member Remove](/zh-cn/gateway/events/#guild-member-remove)
- 标注为被动会话可见的[子区事件](/zh-cn/gateway/threads/#dispatch-events)
- [Passive Updates](/zh-cn/gateway/events/#passive-updates)
- 舞台实例事件，以及舞台中该会话用户本人的 Voice State Update

当 `mentions` 含有该用户、`mention_roles` 含有该用户的某个角色，或 `mention_here`/`mention_everyone` 被设置时，消息视为提及该用户。

[Passive Updates](/zh-cn/gateway/events/#passive-updates) 每 30 秒发送一次，包含该会话可见频道的 `last_message_id` 变化、语音状态与舞台计数；没有任何变化时 ReOverChat 会跳过它。被动会话只能以这种方式获得语音状态变更。

<a id="typing-is-decided-separately"></a>

### 输入状态单独决定

当你在 [Lazy Request](/zh-cn/gateway/commands/#lazy-request) 中为某个服务器设置 `typing` 时，仅由该值决定会话是否接收 [Typing Start](/zh-cn/gateway/events/#typing-start)（对机器人亦然）。未设置时，该事件跟随活跃状态。

<a id="events-in-a-thread"></a>

### 子区中的事件

子区中的消息、表情回应、输入状态或置顶事件还必须满足[网关子区](/zh-cn/gateway/threads/#dispatch-events)中的条件之一。[`threads`](/zh-cn/gateway/threads/#lazy-request-thread-options) 条件只在服务器对该会话为活跃时适用。

<a id="member-lists"></a>

### 成员列表

只有当频道位于 `member_list_channels` 中且该会话能以 `VIEW_CHANNEL_MEMBERS` 查看时，才会收到 [Guild Member List Update](/zh-cn/gateway/events/#guild-member-list-update)。一个会话同时只有一个成员列表订阅：在一个服务器中订阅某频道，会放弃它在其他频道或服务器中的成员列表。

<a id="stages"></a>

## 舞台

会话设置了 `STAGE_CHANNELS` [会话标志](/zh-cn/gateway/commands/#session-flags)，或它是机器人时，即支持舞台。不支持舞台的会话不会收到舞台事件、来自舞台频道的语音状态、舞台系统消息（类型 27 至 31），[Guild Create](/zh-cn/gateway/events/#guild-create) 中也不会包含 `stage_instances` 或 `stage_counts`——即使是它能查看的舞台。

在舞台频道中，[Voice State Update](/zh-cn/gateway/events/#voice-state-update) 会发送给以下会话。

| 语音状态属于 | 接收者 |
| --- | --- |
| 发言者，或刚在发言者与观众之间切换的成员 | 支持舞台且能查看该频道的会话 |
| 举手或收到邀请的观众 | 该成员自己的会话，以及能查看该频道的[舞台主持人](/zh-cn/http-api/stage-instances/#stage-moderators)的会话 |
| 其他任何观众 | 该成员自己的会话 |

ReOverChat 将发往舞台主持人的语音状态分组，最多每 500 毫秒发送一次。机器人遵循相同规则，并通过 [Lazy Request](/zh-cn/gateway/commands/#guild-subscription-object) 中的 `stage_audience` 获取其余观众。

在成员 5,000 人以上的大服务器中，舞台语音状态只发送给正在关注该舞台的会话：会话位于舞台中、在 [Lazy Request](/zh-cn/gateway/commands/#guild-subscription-object) 中把舞台列入 `stage_watch` 或 `stage_audience`，或它是机器人，即视为关注中。你自己的语音状态仍会同时发给你所有会话。其余状态会分组并最多每秒发送一次，每个成员取最新状态。[Guild Create](/zh-cn/gateway/events/#guild-create) 只包含会话所在舞台的舞台语音状态，[Stage Voice States Sync](/zh-cn/gateway/events/#stage-voice-states-sync) 在会话开始关注时使其同步。发往舞台主持人的举手与邀请也适用同样的规则。

<a id="stage-voice-states"></a>

### 舞台语音状态

除非会话 Identify 时实例的 ReOverChat 语音配置中 `enabled` 为开，否则 ReOverChat 会忽略 `STAGE_VOICE_STATES` [会话标志](/zh-cn/gateway/commands/#session-flags)。此时 [Ready](/zh-cn/gateway/events/#ready) 中有 `stage_voice_states: true`。若未生效，会话收到如上舞台事件，如同没有设置该标志。标志生效的会话支持舞台，并会收到每个舞台语音状态。舞台的每位成员都有语音状态，包括观众：观众的 `suppress: true`，举手会加上 `request_to_speak_timestamp`，被邀请则是 `suppress: false` 并带 `request_to_speak_timestamp`。它们的 [Voice State Update](/zh-cn/gateway/events/#voice-state-update) 都会发送给每个带该标志且能查看频道的会话（不论服务器大小），[Guild Create](/zh-cn/gateway/events/#guild-create) 也把它们全部列入 `voice_states`。请从这些语音状态统计观众、举手者与发言者。

此类会话不会收到 Stage Counts Update、Stage Audience List Update、Stage Voice States Sync、Voice Join Queued 或 `stage_counts`，ReOverChat 也会忽略其在 [Lazy Request](/zh-cn/gateway/commands/#guild-subscription-object) 中的 `stage_audience` 与 `stage_watch`。当许多人同时加入舞台时，ReOverChat 会将加入排队：加入者自己的会话会立即收到带 `suppress: true` 的 [Voice State Update](/zh-cn/gateway/events/#voice-state-update)，放行后（60 秒内）再收到 [Voice Server Update](/zh-cn/gateway/events/#voice-server-update)。收到第一个语音状态后请继续等待 Voice Server Update。若等待更久，加入将以 `STAGE_FULL` 失败。

<a id="visited-guilds"></a>

## 访问的服务器

[访问](/zh-cn/http-api/guilds/#visiting-guilds)某服务器的会话只会收到该服务器的以下事件：

- [Guild Update](/zh-cn/gateway/events/#guild-update)，以及角色、表情与贴纸事件
- 访问者可读频道的创建、更新与删除事件，且只含 @everyone 的覆盖项
- 访问者可读频道的 [Channel Pins Update](/zh-cn/gateway/events/#channel-pins-update)
- 在 [Lazy Request](/zh-cn/gateway/commands/#lazy-request) 中设为 `focused_channel_id` 的频道的消息与表情回应事件
- 访问者被允许读取的频道中公开子区的[创建、更新与删除事件](/zh-cn/gateway/threads/#dispatch-events)

访问者绝不会出现在成员列表、在线状态、输入状态、语音状态或成员计数中。支持舞台的访问者可获得可读频道的舞台实例事件与 Stage Counts Update，但不能订阅舞台观众列表。ReOverChat 会忽略访问某服务器的会话发来的成员列表范围、[Request Guild Members](/zh-cn/gateway/commands/#request-guild-members)、已读确认与输入状态。

<a id="presence-subscriptions"></a>

## 在线状态订阅

只有当会话在 [Lazy Request](/zh-cn/gateway/commands/#lazy-request) 的 `members` 数组中列出某用户，且能查看该用户可见的某个频道时，才会收到该用户的 [Presence Update](/zh-cn/gateway/events/#presence-update)。每次 `members` 数组会替换该服务器之前的集合。如果会话失去了与该用户共享的所有频道的访问权，待访问权恢复后需要再次把该用户发送到 `members` 中。

<a id="ignored-events"></a>

## 忽略的事件

Identify 中的 `ignored_events` 是最多 256 个 Dispatch 事件名的数组。ReOverChat 会为该会话丢弃其中列出的每个事件，该列表只能通过新的 Identify 修改。无效值会以 `4002` 关闭连接。

若消息直接提及该用户或使用了 `@here`/`@everyone`，即使忽略了 `MESSAGE_CREATE`，ReOverChat 仍会发送 [Message Create](/zh-cn/gateway/events/#message-create)；但角色提及不在此列。被丢弃的事件不占用序号。

```json
{
  "op": 2,
  "d": {
    "token": "...",
    "properties": {"os": "Linux", "browser": "bot", "device": "bot"},
    "ignored_events": ["TYPING_START", "PRESENCE_UPDATE"]
  }
}
```

<a id="the-shard-filter"></a>

## 分片过滤器

使用非 0 的 `shard_id` 进行 Identify 的会话会丢弃所有不属于任何服务器的 Dispatch。该过滤器不会丢弃 [Rate Limited](/zh-cn/gateway/events/#rate-limited)、[Guild Counts Update](/zh-cn/gateway/events/#guild-counts-update) 或 [Channel Member Counts Update](/zh-cn/gateway/events/#channel-member-counts-update)——它们是对该会话所发命令的回复。账号、私信、关系与通话事件只到达分片 0，或未发送 [`shard`](/zh-cn/gateway/overview/#sharding) 对的会话。

<a id="what-a-bot-should-send"></a>

## 机器人应该发送什么

机器人不需要 Lazy Request；如果它不使用输入状态或表情回应，把 `TYPING_START`、`MESSAGE_REACTION_ADD` 与 `MESSAGE_REACTION_REMOVE` 加入 `ignored_events`。

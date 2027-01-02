---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 网关子区
description: 子区事件、子区订阅、论坛未读计数以及子区会话标志。
---

ReOverChat 将[子区](/zh-cn/http-api/threads/)变更、子区成员列表与论坛未读计数作为以下 Dispatch 事件发送。用户会话需要 `CHANNEL_THREADS` [会话标志](#session-flag)，机器人会话则总能收到它们。

<a id="session-flag"></a>

## 会话标志

| 值 | 名称 | 说明 |
| --- | --- | --- |
| 1 &lt;&lt; 2 | CHANNEL_THREADS | 客户端能解析子区、论坛与媒体频道 |

在 Identify 的[会话标志](/zh-cn/gateway/commands/#session-flags)中设置它。没有该标志的用户会话不会收到子区、论坛或媒体频道，不会收到子区消息，也不会收到本页的任何事件。它的频道和消息中不含子区字段，权限值中的[子区权限](/zh-cn/http-api/permissions/#feature-gated-permission-bits)会被清除。

<a id="guild-threads"></a>

## 服务器子区

[服务器 Ready 对象](/zh-cn/gateway/events/#guild-ready-object)上的 `threads` 是一个由[子区对象](/zh-cn/http-api/threads/#thread-object)组成的数组。用户会话收到它已加入且能查看的活跃子区；机器人会话收到它能查看的所有活跃子区。对于会话已加入的子区，每个条目都带有 `member`。

<a id="dispatch-events"></a>

## Dispatch 事件

| 事件 | 说明 |
| --- | --- |
| [Thread Create](#thread-create) | 创建子区，或会话被加入某个子区 |
| [Thread Update](#thread-update) | 子区发生变更 |
| [Thread Delete](#thread-delete) | 子区被删除 |
| [Thread List Sync](#thread-list-sync) | 会话的活跃子区集合被替换 |
| [Thread Member Update](#thread-member-update) | 会话自身的子区成员身份变更 |
| [Thread Members Update](#thread-members-update) | 用户加入或离开子区 |
| [Thread Member List Update](#thread-member-list-update) | 已订阅子区的完整成员列表 |
| [Forum Unreads](#forum-unreads) | 论坛帖子的未读计数 |

能查看某子区的会话在以下情况下会收到其子区事件：它是机器人会话、用户是成员，或会话已开启 [`threads`](#lazy-request-thread-options)。[被动](/zh-cn/gateway/event-filtering/#active-and-passive-guilds)会话收到的事件较少，各事件下有说明。

子区中的消息、表情回应、输入状态与置顶事件会在以下情况下发送给能查看该子区的会话：它是机器人会话、用户是成员、会话在 [`thread_member_lists`](#lazy-request-thread-options) 中列出该子区，或会话设置了 `threads` 且该服务器对它为活跃（不论服务器大小）。它们同样遵循[事件过滤](/zh-cn/gateway/event-filtering/#permission-and-visibility)。

### <span id="thread-create"></span>THREAD_CREATE

创建子区，或会话被加入某个子区。负载是[子区对象](/zh-cn/http-api/threads/#thread-object)，并附加以下字段。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| newly_created? | boolean | 子区刚被创建时为 `true`；会话被加入已有子区时该字段缺省 |
| member? | [子区成员](/zh-cn/http-api/thread-members/#thread-member-object) 对象 | 会话自身的成员身份 |

被动会话只有在其用户是成员时才会收到。

### <span id="thread-update"></span>THREAD_UPDATE

子区发生变更，负载为[子区对象](/zh-cn/http-api/threads/#thread-object)。向已归档子区发送消息会取消归档并发送此事件。被动会话只有在其用户是成员时才会收到。

### <span id="thread-delete"></span>THREAD_DELETE

子区被删除。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | snowflake | 子区的 ID |
| guild_id | snowflake | 服务器的 ID |
| parent_id | snowflake | 父频道的 ID |
| type | integer | [子区类型](/zh-cn/http-api/threads/#thread-types) |

被动会话只有在其用户是成员时才会收到。

### <span id="thread-list-sync"></span>THREAD_LIST_SYNC

会话在某个服务器或其部分频道中的活跃子区被替换。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 服务器的 ID |
| channel_ids? | array[snowflake] | 子区被替换的父频道；缺省表示整个服务器 |
| threads | array[[子区](/zh-cn/http-api/threads/#thread-object)对象] | 会话能查看的活跃子区 |
| members | array[[子区成员](/zh-cn/http-api/thread-members/#thread-member-object)对象] | 会话在这些子区中的成员身份 |

未设置 `threads` 的用户会话只收到它已加入的子区，除非提供了 `channel_ids`。[Lazy Request](#lazy-request-thread-options) 把 `threads` 设为 true 之后，以及会话获得含有活跃子区的频道的查看权限时，ReOverChat 会发送该事件。Resume 不会重放此事件。

### <span id="thread-member-update"></span>THREAD_MEMBER_UPDATE

会话自身在某子区中的成员身份变更。负载是[子区成员对象](/zh-cn/http-api/thread-members/#thread-member-object)再加 `guild_id`。该用户所有能查看此子区的会话都会收到。

### <span id="thread-members-update"></span>THREAD_MEMBERS_UPDATE

用户加入或离开子区。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | snowflake | 子区的 ID |
| guild_id | snowflake | 服务器的 ID |
| member_count | integer | 子区成员数，上限 50 |
| added_members? | array[[子区成员](/zh-cn/http-api/thread-members/#thread-member-object)对象] | 加入的用户，每项包含 `member` 与 `presence` |
| removed_member_ids? | array[snowflake] | 离开的用户 ID |

`member` 是服务器成员或 null。`presence` 是[在线状态对象](/zh-cn/gateway/events/#presence-object)，用户没有可见的在线状态时为 null。被动会话只在自身用户被加入或移除时收到。

### <span id="thread-member-list-update"></span>THREAD_MEMBER_LIST_UPDATE

会话用 [`thread_member_lists`](#lazy-request-thread-options) 订阅的子区的完整成员列表。Resume 不会重放它。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 服务器的 ID |
| thread_id | snowflake | 子区的 ID |
| members | array[子区成员列表条目对象] | 子区的成员，最多 1,000 个 |

每个条目包含 `user_id`、`join_timestamp`、`flags`、`member` 与 `presence`。用户没有可见在线状态时，`presence` 是状态为 `offline` 的[在线状态对象](/zh-cn/gateway/events/#presence-object)。

### <span id="forum-unreads"></span>FORUM_UNREADS

[Request Forum Unreads](#request-forum-unreads) 的应答。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 服务器的 ID |
| channel_id | snowflake | 论坛或媒体频道的 ID |
| threads | array[论坛未读对象] | 频道中找到的每个被请求帖子的条目 |

每个论坛未读对象包含 `thread_id`，以及 `count` 或 `missing`。`count` 是请求中的 `ack_message_id` 之后的消息数，上限 25。当请求中没有该帖子的有效 `ack_message_id` 时，`missing` 为 true。

## <span id="lazy-request-thread-options"></span>Lazy Request 子区选项

[Lazy Request](/zh-cn/gateway/commands/#lazy-request) 的[服务器订阅对象](/zh-cn/gateway/commands/#guild-subscription-object)还接受两个选项。对于没有 `CHANNEL_THREADS` 的用户会话，ReOverChat 会忽略它们。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| threads? | boolean | 会话是否接收该服务器中它能查看的所有子区的事件与消息 |
| thread_member_lists? | array[snowflake] | 会话订阅成员列表的子区，最多 10 个 |

将 `threads` 设为 false，或把服务器标记为被动，会清除订阅。

`thread_member_lists` 会替换之前的列表，空数组表示清除。对每个新列出的子区，ReOverChat 会立即发送 [Thread Member List Update](#thread-member-list-update)，并在该子区成员变更 250 毫秒后再发送一次。

<a id="request-forum-unreads"></a>

## Request Forum Unreads

操作码 `28` 请求某个论坛或媒体频道中帖子的未读计数。对没有 `CHANNEL_THREADS` 的用户会话，ReOverChat 会以 [`4001`](/zh-cn/gateway/opcodes-and-close-codes/#close-codes) 关闭。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 服务器的 ID |
| channel_id | snowflake | 论坛或媒体频道的 ID |
| threads | array[论坛未读请求对象] | 要计数的帖子，最多 40 个 |

每个论坛未读请求对象包含 `thread_id` 与可选的 `ack_message_id`——客户端在该帖子中已读到的最新消息。

```json
{
  "op": 28,
  "d": {
    "guild_id": "1189375200000092608",
    "channel_id": "1189375200000092700",
    "threads": [{"thread_id": "1189375200000092800", "ack_message_id": "1189375200000092900"}]
  }
}
```

ReOverChat 以一个 [Forum Unreads](#forum-unreads) 应答。当该服务器对会话不可用、频道不是论坛或媒体频道，或会话无法查看该频道时，不会发送任何内容。一条连接在任意 5 秒内最多发送五条此命令，其余会被丢弃。

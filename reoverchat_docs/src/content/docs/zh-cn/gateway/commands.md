---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 客户端命令
description: 客户端发送的网关命令，包括负载、结果与关闭行为。
---

客户端经[网关](/zh-cn/gateway/overview/) WebSocket 以 JSON 发送命令：`op` 中为[操作码](/zh-cn/gateway/opcodes-and-close-codes/#opcodes)，`d` 中为数据。

<a id="command-list"></a>

## 命令列表

| 操作码 | 命令 | 结果 |
| --- | --- | --- |
| 1 | [Heartbeat](#heartbeat) | 操作码 `11` Heartbeat ACK |
| 2 | [Identify](#identify) | [Ready](/zh-cn/gateway/events/#ready)；来自排空节点的操作码 `7`；关闭帧；或在网关将 Identify 排队期间无响应 |
| 3 | [Presence Update](#presence-update) | 无 |
| 4 | [Voice State Update](#voice-state-update) | [Voice State Update](/zh-cn/gateway/events/#voice-state-update) 与 [Voice Server Update](/zh-cn/gateway/events/#voice-server-update)，舞台则为 [Voice Join Queued](/zh-cn/gateway/events/#voice-join-queued) |
| 6 | [Resume](#resume) | 重放的 Dispatch 与 [Resumed](/zh-cn/gateway/events/#resumed)、Invalid Session，或关闭帧 |
| 8 | [Request Guild Members](#request-guild-members) | [Guild Members Chunk](/zh-cn/gateway/events/#guild-members-chunk) |
| 13 | [Voice Signal](#voice-signal) | 发往目标连接的 [Voice Signal](/zh-cn/gateway/events/#voice-signal) |
| 14 | [Lazy Request](#lazy-request) | [Guild Sync](/zh-cn/gateway/events/#guild-sync)，以及成员列表、子区列表与舞台观众列表更新 |
| 15 | [Request Guild Counts](#request-guild-counts) | [Guild Counts Update](/zh-cn/gateway/events/#guild-counts-update) |
| 16 | [Request Channel Member Counts](#request-channel-member-counts) | [Channel Member Counts Update](/zh-cn/gateway/events/#channel-member-counts-update) |
| 18 | [Stream Create](#stream-create) | [Stream Create](/zh-cn/gateway/events/#stream-create) 与 [Stream Server Update](/zh-cn/gateway/events/#stream-server-update)，或 [Stream Delete](/zh-cn/gateway/events/#stream-delete) |
| 19 | [Stream Delete](#stream-delete) | [Stream Delete](/zh-cn/gateway/events/#stream-delete) |
| 20 | [Stream Watch](#stream-watch) | [Stream Create](/zh-cn/gateway/events/#stream-create) 与 [Stream Server Update](/zh-cn/gateway/events/#stream-server-update)，或 [Stream Delete](/zh-cn/gateway/events/#stream-delete) |
| 21 | [Stream Ping](#stream-ping) | [Stream Server Update](/zh-cn/gateway/events/#stream-server-update) 或无 |
| 22 | [Stream Set Paused](#stream-set-paused) | [Stream Update](/zh-cn/gateway/events/#stream-update) |
| 28 | [Request Forum Unreads](/zh-cn/gateway/threads/#request-forum-unreads) | [Forum Unreads](/zh-cn/gateway/threads/#forum-unreads) |
| 31 | [Request Soundboard Sounds](#request-soundboard-sounds) | [Soundboard Sounds](/zh-cn/gateway/events/#soundboard-sounds) |

每条命令都计入[负载预算](/zh-cn/gateway/limits-and-rate-limits/#connection-and-command-rate-limits)。

<a id="malformed-commands"></a>

## 格式错误的命令

| 负载 | 关闭码 | 原因 |
| --- | --- | --- |
| 在 Identify 或 Resume 之前发送 Heartbeat、Identify、Resume 以外的命令 | `4003` | `Not authenticated` |
| Hello 之后一个心跳间隔内未发送 Identify 或 Resume | `4003` | `Not authenticated` |
| Identify 与 Ready 之间，或 Resume 与 Resumed 之间命令超过 64 条 | `4008` | `Rate limited` |
| 解码后不是对象的帧 | `4002` | `Decode failed` |
| 没有 `op` 的对象 | `4002` | `Invalid payload` |
| 会话认证后出现的未知操作码 | `4001` | `Unknown opcode` |
| 带 `op` 但无 `d` 的负载（Identify 与 Resume 除外） | `4001` | `Unknown opcode` |
| 无 `d` 的 Identify 或 Resume，或在已认证会话上再次发送 | `4005` | `Already authenticated` |

Request Guild Members、Lazy Request、Request Guild Counts 与 Request Channel Member Counts 在带有 `d` 时从不关闭连接，并跳过无法解析的输入。[Request Forum Unreads](/zh-cn/gateway/threads/#request-forum-unreads) 的 `d` 不是对象时以 `4001` 关闭；[Request Soundboard Sounds](#request-soundboard-sounds) 以 `4002` 关闭，原因为 `Invalid soundboard sounds payload`。

<a id="heartbeat"></a>

## Heartbeat

操作码 `1` 发送客户端已处理的最后一个 Dispatch 序号，第一个 Dispatch 之前为 `null`。在[心跳超时](/zh-cn/gateway/limits-and-rate-limits/#session-lifecycle)内没有确认时以 `4009` 关闭连接。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| d | ?integer | 客户端已处理的最后一个 Dispatch 序号 |

```json
{
  "op": 1,
  "d": 42
}
```

认证之后，`d` 既不是 `null` 也不是整数时以 `4007` 关闭，原因为 `Invalid sequence`。

<a id="identify"></a>

## Identify

操作码 `2` 进行认证并新建会话。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| token | string | 账号或机器人令牌，不带 HTTP 认证前缀 |
| properties | [identify 属性](#identify-properties-object)对象 | 连接客户端的软件与能力 |
| presence?<sup>1</sup> | ?[初始在线状态](#initial-presence-object)对象 | 会话启动时发布的在线状态 |
| ignored_events?<sup>2</sup> | ?array[string] | 该会话不需要的 Dispatch 事件名（最多 256 个） |
| flags? | integer | 非负的[会话标志](#session-flags)位域（默认 `0`） |
| initial_guild_id?<sup>3</sup> | ?snowflake | 会话以活跃状态加入的一个服务器的[雪花 ID](/zh-cn/snowflakes/) |
| shard?<sup>4</sup> | ?array[integer] | `[shard_id, shard_count]` 对 |

<sup>1</sup> null 与省略该键都会使用账号已保存的状态与自定义状态

<sup>2</sup> 被忽略的 Message Create 在直接提及、`@here` 或 `@everyone` 提及时仍会到达；被丢弃的事件不占序号

<sup>3</sup> 会话在该服务器中即为[活跃](/zh-cn/gateway/event-filtering/#active-and-passive-guilds)，无需 [Lazy Request](#lazy-request)，也不会收到初始 [Guild Sync](/zh-cn/gateway/events/#guild-sync)。无效值会被忽略

<sup>4</sup> `shard_id` 至少为 0 且小于 `shard_count`，后者为 1 到 16,384

```json
{
  "op": 2,
  "d": {
    "token": "...",
    "properties": {
      "os": "Linux",
      "browser": "Fluxer Client",
      "device": "desktop"
    },
    "presence": {
      "status": "online",
      "afk": false,
      "mobile": false
    },
    "ignored_events": ["TYPING_START"],
    "flags": 2,
    "initial_guild_id": "1189375200000092608"
  }
}
```

Identify 遇到以下故障时关闭连接。

| 故障 | 关闭码 | 原因 |
| --- | --- | --- |
| 缺少 `token` 或 `properties`，或 `properties`、`ignored_events`、`flags` 无效 | `4002` | `Invalid identify payload` |
| `token` 不是 1 到 256 字节且至少含一个可见字符的字符串 | `4004` | `Invalid token` |
| `shard` 格式错误 | `4010` | `Invalid shard` |
| 经 `shard` 过滤后机器人会话的服务器超过 2,500 个 | `4011` | `Sharding required` |
| 后端拒绝该令牌 | `4004` | `Invalid token` |
| 非机器人账号已有 100 个活跃会话 | `4008` | `Too many sessions` |
| 该套接字已有会话 | `4005` | `Already authenticated` |

<a id="session-flags"></a>

### 会话标志

| 值 | 名称 | 说明 |
| --- | --- | --- |
| 1 &lt;&lt; 1 | DEBOUNCE_MESSAGE_REACTIONS | 把连续的回应合并为 [Message Reaction Add Many](/zh-cn/gateway/events/#message-reaction-add-many)，把连续的投票合并为 [Message Poll Vote Add Many](/zh-cn/gateway/events/#message-poll-vote-add-many) 与 [Message Poll Vote Remove Many](/zh-cn/gateway/events/#message-poll-vote-remove-many) |
| 1 &lt;&lt; 2 | [CHANNEL_THREADS](/zh-cn/gateway/threads/#session-flag) | 客户端能解析子区、论坛与媒体频道 |
| 1 &lt;&lt; 3 | GUILD_VISITS | 会话接收该账号[访问中](/zh-cn/http-api/guilds/#visiting-guilds)的服务器 |
| 1 &lt;&lt; 4 | STAGE_CHANNELS | 客户端支持[舞台频道](/zh-cn/voice/#client-support) |
| 1 &lt;&lt; 5 | FAVORITES | 客户端读取[收藏](/zh-cn/http-api/favorites/)。Ready 带 `favorites`，且 `favorite_memes` 为空。请把三个 `FAVORITE_MEME_*` 事件放入 `ignored_events` |
| 1 &lt;&lt; 6 | STAGE_VOICE_STATES | 会话获得[每个舞台语音状态](/zh-cn/gateway/event-filtering/#stage-voice-states)（含观众）。除非会话 Identify 时实例的 ReOverChat 语音配置中 `enabled` 为开，否则 ReOverChat 会忽略它 |

未定义的位会被忽略。

<a id="identify-properties-object"></a>

### Identify 属性对象

#### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| os | string | 客户端运行的操作系统 |
| browser | string | 客户端库标识 |
| device | string | 设备或应用标识 |
| e2ee_capable?<sup>1</sup> | boolean | 客户端能否以加密通话媒体参与语音 |
| mobile?<sup>2</sup> | boolean | 会话是否为移动端（默认 false） |
| latitude?<sup>3</sup> | number 或 string | 客户端纬度，字符串时最多 32 个字符 |
| longitude?<sup>3</sup> | number 或 string | 客户端经度，字符串时最多 32 个字符 |

<sup>1</sup> 没有它且非机器人的会话，在加入一个使用加密通话媒体且其中所有人都具备该能力的语音频道或通话时会得到 `VOICE_E2EE_REQUIRED`。舞台不需要它

<sup>2</sup> 仅在 `presence` 缺省或为 null 时使用，否则由[初始在线状态对象](#initial-presence-object)决定

<sup>3</sup> 两者都发送时，Ready 的 `rtc_regions` 数组按距离排序

<a id="initial-presence-object"></a>

### 初始在线状态对象

#### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| status?<sup>1</sup> | string | 初始状态：`online`、`idle`、`dnd`、`invisible` 或 `offline` 之一 |
| afk? | boolean | 会话是否离开（默认 false） |
| mobile? | boolean | 该状态是否来自移动端（默认 false） |
| custom_status?<sup>2</sup> | ?[自定义状态](#custom-status-object)对象 | 该会话发布的自定义状态 |

<sup>1</sup> 当 `status` 缺失、为空或不在上述取值中，以及其为 `online` 但已保存状态是其他值时，ReOverChat 使用账号已保存的状态

<sup>2</sup> 仅在账号没有已保存的自定义状态时使用，并按发送内容存储

状态为 `offline` 或 `invisible` 的会话，对其他用户显示为离线且无自定义状态。

<a id="custom-status-object"></a>

### 自定义状态对象

#### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| text? | ?string | 自定义状态的文本（1-128 个字符） |
| expires_at?<sup>1</sup> | ?ISO8601 时间戳 | 自定义状态过期时间 |
| emoji_id?<sup>2</sup> | ?snowflake | 自定义表情的[雪花 ID](/zh-cn/snowflakes/) |
| emoji_name?<sup>3</sup> | ?string | Unicode 表情（1-32 个字符） |

<sup>1</sup> 必须在将来

<sup>2</sup> 必须是已存在的表情。账号没有全局表情权益时 ReOverChat 会丢弃该字段

<sup>3</sup> 单个 Unicode 表情；发送了 `emoji_id` 时它会被忽略

[Presence Update](/zh-cn/gateway/events/#presence-update) 事件也包含 `emoji_animated`。

<a id="resume"></a>

## Resume

操作码 `6` 恢复一个保留的会话。所有字段必填，缺失或类型错误会以 `4002` 关闭，原因为 `Invalid resume payload`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| token | string | 拥有该保留会话的令牌 |
| session_id | string | [Ready](/zh-cn/gateway/events/#ready) 中的会话 ID |
| seq | integer | 客户端已处理的最后一个 Dispatch 序号 |

请在新套接字上发送 Resume。ReOverChat 会按顺序重放 `seq` 之后所有保留的 Dispatch，然后发送 [Resumed](/zh-cn/gateway/events/#resumed)。若另一个套接字仍持有该会话，它会收到操作码 `7` 并被关闭。

| 情况 | 结果 |
| --- | --- |
| 会话未知或已过期 | 操作码 `9`，`d: false` |
| `seq` 低于[重放下限](/zh-cn/gateway/limits-and-rate-limits/#replay-and-backpressure) | 操作码 `9`，`d: false` |
| 令牌不拥有该会话 | 关闭码 `4004`，原因 `Invalid token` |
| `seq` 为负、高于会话序号或低于已确认序号 | 关闭码 `4007`，原因 `Invalid sequence` |
| 会话当前无法恢复 | 关闭码 `4000`，原因 `Session unavailable` |
| 套接字已有会话 | 关闭码 `4005`，原因 `Already authenticated` |

<a id="presence-update"></a>

## Presence Update

操作码 `3` 替换当前会话的在线状态。超出 [Presence Update 限制](/zh-cn/gateway/limits-and-rate-limits/#connection-and-command-rate-limits)的更新会被丢弃而不会关闭连接。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| status | string | 要发布的状态：`online`、`idle`、`dnd`、`invisible` 或 `offline` 之一 |
| afk? | boolean | 会话是否离开（默认 false） |
| mobile? | boolean | 会话是否为移动端（默认 false） |
| custom_status?<sup>1</sup> | ?[自定义状态](#custom-status-object)对象 | 替换当前自定义状态的新状态 |

<sup>1</sup> 省略该键保持当前自定义状态，`null` 清空它。被拒绝的对象（例如来自[受限账号](/zh-cn/http-api/users/#account-limitation)的）不会产生改动

```json
{
  "op": 3,
  "d": {
    "status": "idle",
    "afk": true,
    "mobile": false,
    "custom_status": {
      "text": "away from keyboard"
    }
  }
}
```

不是对象、没有 `status`，或 `status` 为非空字符串但不在取值集合中的负载会以 `4002` 关闭，原因为 `Invalid presence payload`。空字符串或不是字符串的 `status` 按 `online` 处理，`offline` 状态按 `invisible` 存储。

<a id="voice-state-update"></a>

## Voice State Update

操作码 `4` 加入、移动、更新或离开当前会话的语音成员关系。所有字段均为可选。`d` 不是对象时以 `4002` 关闭，原因为 `Invalid voice payload`；其他无效更新会被丢弃。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id? | ?snowflake | 语音频道所在的服务器；null 表示私信与群组私信的通话上下文 |
| channel_id? | ?snowflake | 要加入或移动到的频道；null 表示离开成员关系 |
| connection_id?<sup>1</sup> | ?string | 该更新所作用于的已有语音连接 |
| self_mute?<sup>2</sup> | boolean | 客户端是否已静音麦克风（默认 false） |
| self_deaf?<sup>2</sup> | boolean | 客户端是否已关闭收听（默认 false） |
| self_video?<sup>2</sup> | boolean | 客户端是否发布摄像头画面（默认 false） |
| self_stream?<sup>3</sup> | boolean | 该连接是否宣告一个屏幕共享轨（默认 false） |
| is_mobile?<sup>2</sup> | boolean | 是否为移动端语音客户端（默认 false） |
| viewer_stream_keys?<sup>4</sup> | ?array[string] | 该连接观看的流 key；省略该键保持列表，null 清空它 |
| latitude? | number 或 string | 客户端纬度，用于选择语音区域 |
| longitude? | number 或 string | 客户端经度，用于选择语音区域 |
| p2p?<sup>5</sup> | boolean | 客户端是否同意新连接使用对等媒体，或在已有连接上离开网状模式 |
| fluxer_voice?<sup>6</sup> | boolean | 该连接能否加入 [ReOverChat 语音服务器](/zh-cn/voice/#fluxer-voice)上的房间 |

<sup>1</sup> 带 `channel_id` 而无 `connection_id` 会打开新连接；带 `connection_id` 则更新或移动该连接。用 `channel_id: null` 且无 `connection_id` 离开服务器会断开该会话在此服务器中的所有连接

<sup>2</sup> 只有 `true` 与字符串 `"true"` 会设置该标志

<sup>3</sup> 与其他标志同样设置；成员在该频道缺少 `STREAM` 时会发布 `false`。它不会发送 [Voice Server Update](/zh-cn/gateway/events/#voice-server-update)。ReOverChat 语音服务器上的连接忽略 `self_stream` 与 `viewer_stream_keys`，改用 [Go Live 流命令](#go-live-streams)

<sup>4</sup> 每项都必须是一个活跃连接的流 key，且与该更新的范围、服务器与频道匹配。含其他条目的更新会被丢弃

<sup>5</sup> 只有 JSON 布尔值 `true` 表示同意。在已有连接上，`false` 会把整个频道或通话[迁移到 LiveKit](/zh-cn/gateway/events/#peer-to-peer-voice)，但设置了 `rtc_p2p` 的服务器语音频道除外。机器人会话永远不会同意

<sup>6</sup> 只有当客户端能运行 ReOverChat 语音引擎时才发送 `true`，且只有 JSON 布尔值 `true` 有效。没有它的会话会被 ReOverChat 语音房间以 `VOICE_E2EE_REQUIRED` 拒绝。参见 [ReOverChat 语音](/zh-cn/gateway/events/#fluxer-voice)

```json
{
  "op": 4,
  "d": {
    "guild_id": "1189375200000092608",
    "channel_id": "1189375200000092610",
    "self_mute": false,
    "self_deaf": false,
    "self_video": false,
    "self_stream": false
  }
}
```

`guild_id: null` 且 `channel_id: null` 并带 `connection_id` 会离开该私信或群组私信的通话连接。不带 `connection_id` 则会断开会话的所有语音成员关系。

加入或移动会向你发送 [Voice Server Update](/zh-cn/gateway/events/#voice-server-update)，并向每一个能看见该频道的会话发送 [Voice State Update](/zh-cn/gateway/events/#voice-state-update)。被拒绝的加入会以带拒绝码的[网关错误](/zh-cn/gateway/opcodes-and-close-codes/#gateway-error)返回。`channel_id` 为服务器中非语音、非舞台频道的更新会被丢弃。

在[舞台频道](/zh-cn/voice/#stage-channels)中，你作为观众时只有你自己会收到你的 Voice State Update，且 `self_video` 与 `self_stream` 保持 false。许多人同时加入时，ReOverChat 可能在发送放行之前等待最多 3 秒。等待更久的加入会收到 [Voice Join Queued](/zh-cn/gateway/events/#voice-join-queued)，再次发送相同的加入会以新的放行返回同一个观众房间。

超出 [Voice State Update 限制](/zh-cn/gateway/limits-and-rate-limits/#connection-and-command-rate-limits)的更新会排队，同一 `guild_id` 与 `connection_id` 的较新更新会替换仍在等待的那条。

<a id="voice-signal"></a>

## Voice Signal

操作码 `13` 向[对等](/zh-cn/gateway/events/#peer-to-peer-voice)语音频道或通话中的另一个连接发送一条信令消息。在带 `p2p: true` 的 [Voice Server Update](/zh-cn/gateway/events/#voice-server-update) 之后发送。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id? | ?snowflake | 语音频道所在的服务器；null 或省略表示私信与群组私信的通话上下文 |
| channel_id | snowflake | 两个连接都在其中的语音频道或通话频道 |
| to | string | 信令所发往的语音状态的 `connection_id` |
| data | object | 信令消息，ReOverChat 原样转发 |

```json
{
  "op": 13,
  "d": {
    "guild_id": "1189375200000092608",
    "channel_id": "1189375200000092610",
    "to": "b7f3c2a94e1d4c0f",
    "data": {
      "type": "offer",
      "sdp": "v=0..."
    }
  }
}
```

当发送者与 `to` 连接在该频道中都有 `p2p: true` 的语音状态时，ReOverChat 才转发该信令。只有目标连接的会话会收到 [Voice Signal](/zh-cn/gateway/events/#voice-signal)。其他任何信令都会被丢弃，不产生事件也不关闭连接。

<a id="request-guild-members"></a>

## Request Guild Members

操作码 `8` 请求一个或多个服务器的成员分块。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id?<sup>1</sup> | snowflake | 要查询的单个服务器 ID |
| guild_ids?<sup>1</sup> | array[snowflake] | 要查询的服务器 ID 的非空数组 |
| query?<sup>2</sup> | string | 要匹配的显示名前缀（默认空字符串） |
| limit?<sup>3</sup> | integer | 结果上限（0-100，默认 0） |
| user_ids?<sup>4</sup> | array[snowflake] | 要选中的显式用户 ID（最多 100 个，默认空） |
| presences?<sup>5</sup> | boolean | 结果是否包含在线状态（默认 false） |
| nonce? | string | 最多 32 字节的值，会在每个分块中原样回显 |

<sup>1</sup> 仅当 `guild_ids` 缺省或为空时才使用 `guild_id`。仅当请求只含一个服务器时才回显 nonce

<sup>2</sup> 依次与服务器昵称、全局显示名、用户名进行不区分大小写的匹配

<sup>3</sup> `limit` 为 `0` 且 `query` 非空时给出 25 条结果；`limit` 为 `0` 且 `query` 为空时请求完整成员列表，最多 100,000 条

<sup>4</sup> 非空数组会选中这些成员并忽略 `query` 与 `limit`。超过 100 项则放弃该请求

<sup>5</sup> 离线与隐身的在线状态会被省略

```json
{
  "op": 8,
  "d": {
    "guild_id": "1189375200000092608",
    "query": "ann",
    "limit": 50,
    "presences": true,
    "nonce": "a1b2c3"
  }
}
```

会话未连接的服务器会被跳过；没有任何已连接服务器的请求不会得到分块。用户会话请求完整成员列表需要同时具备 `MANAGE_ROLES`、`KICK_MEMBERS` 与 `BAN_MEMBERS`，所有者与 `ADMINISTRATOR` 自动满足。否则请求会被静默丢弃。机器人不需要权限。

机器人请求若在 `guild_ids` 中列出多个服务器会被丢弃且无分块。机器人请求完整列表时每个服务器每 30 秒只接受一次，该窗口内的其他请求会收到 [Rate Limited](/zh-cn/gateway/events/#rate-limited) 且无分块。

结果以 [Guild Members Chunk](/zh-cn/gateway/events/#guild-members-chunk) 分页到达，每页最多 1,000 名成员，并带 `chunk_index` 与 `chunk_count`。分块不会在 Resume 时重放。

<a id="lazy-request"></a>

## Lazy Request

操作码 `14` 设置按服务器划分的订阅，它们决定成员列表、输入状态、同步与[子区](/zh-cn/gateway/threads/#lazy-request-thread-options)流量。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| subscriptions<sup>1</sup> | map[snowflake, [服务器订阅](#guild-subscription-object)对象] | 每个服务器的订阅选项，以服务器 ID 为键 |

<sup>1</sup> 当会话稍后连接到某服务器时，ReOverChat 会再次应用该服务器的选项；对于会话尚未连接的服务器，最多保留 10 个服务器的选项

```json
{
  "op": 14,
  "d": {
    "subscriptions": {
      "1189375200000092608": {
        "active": true,
        "typing": true,
        "member_list_channels": {
          "1189375200000092610": [[0, 99]]
        }
      }
    }
  }
}
```

<a id="guild-subscription-object"></a>

### 服务器订阅对象

#### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| active?<sup>1</sup> | boolean | 该服务器是否对本会话活跃 |
| sync?<sup>1</sup> | boolean | 会话是否为该服务器请求 [Guild Sync](/zh-cn/gateway/events/#guild-sync) |
| typing? | boolean | 该服务器是否投递 [Typing Start](/zh-cn/gateway/events/#typing-start)，覆盖活跃标志 |
| member_list_channels?<sup>2</sup> | map[snowflake, array[array[integer]]] | 要订阅的成员列表窗口，以频道 ID 为键 |
| members? | array[snowflake] | 要订阅的显式成员 ID（最多 1,000 个） |
| focused_channel_id?<sup>3</sup> | ?snowflake 或 array[snowflake] | 访问会话已打开的频道或公开子区（最多 2 个） |
| stage_audience?<sup>4</sup> | map[snowflake, array[array[integer]]] | 要订阅的舞台观众列表窗口，以舞台频道 ID 为键 |
| stage_watch?<sup>5</sup> | array[snowflake] | 会话已打开的舞台频道 |

<sup>1</sup> 非布尔值会被忽略

<sup>2</sup> 每个范围是 `[start, end]`，`start` 至少为 0，`end` 至少为 `start` 且至多 100,000，`end - start` 至多 99。无效范围会被丢弃，每个频道保留前 10 个

<sup>3</sup> 只用于会话正在访问的服务器，且此时它是唯一生效的选项。null 清空它，不可读的频道会被丢弃。访问会话只收到这些频道的消息与表情回应，其他频道一概没有

<sup>4</sup> 一个舞台频道、最多 3 个范围，每个 `[start, end]` 的 `end - start` 至多 99。会话的用户必须在该舞台中，或是能查看它的[舞台主持人](/zh-cn/http-api/stage-instances/#stage-moderators)，否则该字段被忽略。ReOverChat 在每次更新前会再次检查，条件不再成立就丢弃该订阅。空 map 丢弃该订阅。没有 `STAGE_CHANNELS` 标志的会话不能使用它

<sup>5</sup> 最多 2 个会话能查看的舞台频道。每次请求替换列表，空数组清空它。在[大服务器](/zh-cn/gateway/event-filtering/#stages)中，舞台的发言者语音状态只发送给关注该舞台的会话，开始关注时会发送 [Stage Voice States Sync](/zh-cn/gateway/events/#stage-voice-states-sync)。没有 `STAGE_CHANNELS` 标志的会话不能使用它

在成员超过 250 人的服务器中，用户会话在该服务器的 `active` 为 `true` 之前是被动的（Identify 的 `initial_guild_id` 除外），而[被动会话只收到部分事件](/zh-cn/gateway/event-filtering/#active-and-passive-guilds)。

在被动与活跃之间切换服务器会发送 [Guild Sync](/zh-cn/gateway/events/#guild-sync)，除非会话已持有该服务器的同步。转为被动还会清除 [`threads`](/zh-cn/gateway/threads/#lazy-request-thread-options) 订阅，下一次切回活跃会再次同步。

只有当你在频道中同时拥有 `VIEW_CHANNEL` 与 `VIEW_CHANNEL_MEMBERS` 时，该频道才会收到 [Guild Member List Update](/zh-cn/gateway/events/#guild-member-list-update)。此处的子区 ID 不会订阅任何内容，请使用 [`thread_member_lists`](/zh-cn/gateway/threads/#lazy-request-thread-options)。把某个频道订阅到某个范围，会丢弃会话在其他频道或服务器中的成员列表。

<a id="request-guild-counts"></a>

## Request Guild Counts

操作码 `15` 请求服务器的成员数与在线数。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_ids | array[snowflake] | 要查询的服务器 ID，去重后截断到 100 个 |
| nonce? | string | 1-64 字节的值，会在结果中原样回显 |

```json
{
  "op": 15,
  "d": {
    "guild_ids": ["1189375200000092608"],
    "nonce": "counts-1"
  }
}
```

会话未连接的服务器会被跳过。结果以一个 [Guild Counts Update](/zh-cn/gateway/events/#guild-counts-update) 送达，2,000 毫秒内未响应的服务器会被略去。

<a id="request-channel-member-counts"></a>

## Request Channel Member Counts

操作码 `16` 请求某个服务器中各频道的成员数与在线数。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 要查询其频道的服务器 ID |
| channel_ids? | array[snowflake] | 要查询的频道 ID，去重后截断到 25 个 |
| channel_id?<sup>1</sup> | snowflake | 要查询的单个频道 ID |
| nonce? | string | 1-64 字节的值，会在结果中原样回显 |

<sup>1</sup> 仅当 `channel_ids` 缺省或不是数组时使用

```json
{
  "op": 16,
  "d": {
    "guild_id": "1189375200000092608",
    "channel_ids": ["1189375200000092610"],
    "nonce": "channel-counts-1"
  }
}
```

无效或未连接的服务器会给出空结果。结果以一个 [Channel Member Counts Update](/zh-cn/gateway/events/#channel-member-counts-update) 送达；只有非子区且你拥有 `VIEW_CHANNEL` 与 `VIEW_CHANNEL_MEMBERS` 的频道才会计数。

<a id="request-soundboard-sounds"></a>

## Request Soundboard Sounds

操作码 `31` 请求服务器的音板音效。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_ids | array[snowflake] | 要获取音板音效的服务器 ID |

```json
{
  "op": 31,
  "d": {
    "guild_ids": ["1189375200000092608"]
  }
}
```

你作为成员的每个服务器都会以一个 [Soundboard Sounds](/zh-cn/gateway/events/#soundboard-sounds) 事件应答。你不是成员的服务器（包括仅在访问的服务器）会被跳过，不含服务器 ID 的请求什么也不做。

操作码 `31` 仅在实例的 ReOverChat 语音配置中 `enabled` 与 `soundboard_enabled` 都为开时可用。任一为关时，网关会像处理未知操作码一样以 `4001` 关闭连接。未通过 [ReOverChat 语音推出](/zh-cn/admin-api/fluxer-voice/#soundboard)启用音板的服务器会以空列表应答。网关在数秒内应用变更。服务器开启音板约 30 秒后，ReOverChat 会以 [Guild Soundboard Sounds Update](/zh-cn/gateway/events/#guild-soundboard-sounds-update) 发送其存储的音效。

<a id="go-live-streams"></a>

## Go Live 流

操作码 `18` 至 `22` 在 ReOverChat 新语音系统上的语音频道与通话中开始、观看和结束 Go Live 流。仅在实例的 ReOverChat 语音配置中 `enabled` 为开时可用；为关时网关像处理未知操作码一样以 `4001` 关闭连接。开启时，旧语音系统上的语音连接改为通过 [Voice State Update](#voice-state-update) 的 `self_stream` 与 `viewer_stream_keys` 字段共享屏幕，网关对其流命令以原因 `unauthorized` 的 [Stream Delete](/zh-cn/gateway/events/#stream-delete) 应答。

流 key 标识一条流，因此每个用户在每个频道中最多一条流：

| 流 | 键 |
| --- | --- |
| 服务器语音频道 | `guild:{guild_id}:{channel_id}:{owner_id}` |
| 私信或群组私信通话 | `call:{channel_id}:{owner_id}` |

`d` 不是对象的命令会以 `4002` 关闭。格式不符的 key 会得到原因 `parse_failed` 的 Stream Delete。这五条命令共用每 10 秒 20 条的预算。

<a id="stream-create"></a>

### Stream Create

操作码 `18` 在会话所连接的语音频道或通话中开始你的流。服务器频道中你需要 `STREAM` 权限；在舞台上你必须是发言者。从另一台设备开始流会结束你在那里已有的流。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| type | string | `guild` 或 `call` |
| guild_id? | ?snowflake | `guild` 时为服务器，`call` 时为 `null` 或缺省 |
| channel_id | snowflake | 语音频道或通话 |
| preferred_region? | ?string | 接受但忽略。流运行在频道所属的语音服务器上 |

```json
{
  "op": 18,
  "d": {
    "type": "guild",
    "guild_id": "1189375200000092608",
    "channel_id": "1189375200000092610"
  }
}
```

你的语音状态会得到 `self_stream: true`，并收到 [Stream Create](/zh-cn/gateway/events/#stream-create) 与 [Stream Server Update](/zh-cn/gateway/events/#stream-server-update)。

<a id="stream-delete"></a>

### Stream Delete

操作码 `19` 结束你自己的流，或停止观看他人的流。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| stream_key | string | 流 key |

```json
{
  "op": 19,
  "d": {
    "stream_key": "guild:1189375200000092608:1189375200000092610:1189375200000092611"
  }
}
```

<a id="stream-watch"></a>

### Stream Watch

操作码 `20` 在会话所连接的语音频道或通话中开始观看一条流。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| stream_key | string | 流 key |

```json
{
  "op": 20,
  "d": {
    "stream_key": "call:1189375200000092620:1189375200000092611"
  }
}
```

你会收到 [Stream Create](/zh-cn/gateway/events/#stream-create) 与 [Stream Server Update](/zh-cn/gateway/events/#stream-server-update)，流主人与其他观看者会收到 [Stream Update](/zh-cn/gateway/events/#stream-update)。

<a id="stream-ping"></a>

### Stream Ping

操作码 `21` 以主人或观看者身份再次请求该流的语音服务器。你会得到带新 `token` 的 Stream Server Update，或在该服务器不可用时带 `endpoint: null`。在你的语音连接获得新服务器后，再发送一次该命令。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| stream_key | string | 流 key |

<a id="stream-set-paused"></a>

### Stream Set Paused

操作码 `22` 暂停或继续你自己的流。主人与观看者会收到带新 `paused` 的 [Stream Update](/zh-cn/gateway/events/#stream-update)。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| stream_key | string | 流 key |
| paused | boolean | 流是否已暂停 |

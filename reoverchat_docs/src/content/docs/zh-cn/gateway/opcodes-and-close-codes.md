---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 操作码与关闭码
description: 主网关发送与接受的操作码，以及它使用的关闭码与原因。
---

每个[网关负载](/zh-cn/gateway/overview/#gateway-payload)都有一个操作码，而[网关](/zh-cn/gateway/overview/)以关闭码结束连接。

<a id="opcodes"></a>

## 操作码

| Op | 名称 | 说明 |
| --- | --- | --- |
| 0 | Dispatch | 服务端→客户端。一个事件，其名称在 `t` 中、序号在 `s` 中。用于 Identify 的 [Rate Limited](/zh-cn/gateway/events/#rate-limited) 事件没有 `s` |
| 1 | Heartbeat | 双向。客户端在 `d` 中发送其最后一个序号或 `null`。收到服务端心跳时立即回复 |
| 2 | Identify | 客户端→服务端。用 [Identify 对象](/zh-cn/gateway/commands/#identify)启动会话 |
| 3 | Presence Update | 客户端→服务端。[Presence Update 对象](/zh-cn/gateway/commands/#presence-update) |
| 4 | Voice State Update | 客户端→服务端。[Voice State Update 对象](/zh-cn/gateway/commands/#voice-state-update) |
| 5 | Voice Server Ping | 保留。网关会关闭发送它的客户端 |
| 6 | Resume | 客户端→服务端。用 [Resume 对象](/zh-cn/gateway/commands/#resume)恢复会话 |
| 7 | Reconnect | 服务端→客户端，不带 `d`，随后以 `4000` 关闭。请 Reconnect 并[恢复](/zh-cn/gateway/commands/#resume)；如果套接字尚无会话则重新 Identify |
| 8 | Request Guild Members | 客户端→服务端。[Request Guild Members 对象](/zh-cn/gateway/commands/#request-guild-members) |
| 9 | Invalid Session | 服务端→客户端，始终带 `d: false`。请用 Identify 开始新会话 |
| 10 | Hello | 服务端→客户端，带 `heartbeat_interval`；WebSocket 打开后立即发送 |
| 11 | Heartbeat ACK | 服务端→客户端，不带 `d`；每接受一次心跳发送一条 |
| 12 | Gateway Error | 服务端→客户端。一个[被拒绝的语音加入或更新](#gateway-error) |
| 13 | Voice Signal | 客户端→服务端。发给另一个语音连接的 [Voice Signal 对象](/zh-cn/gateway/commands/#voice-signal) |
| 14 | Lazy Request | 客户端→服务端。[Lazy Request 对象](/zh-cn/gateway/commands/#lazy-request) |
| 15 | Request Guild Counts | 客户端→服务端。[Request Guild Counts 对象](/zh-cn/gateway/commands/#request-guild-counts) |
| 16 | Request Channel Member Counts | 客户端→服务端。[Request Channel Member Counts 对象](/zh-cn/gateway/commands/#request-channel-member-counts) |
| 18 | Stream Create | 客户端→服务端。[Stream Create 对象](/zh-cn/gateway/commands/#stream-create) |
| 19 | Stream Delete | 客户端→服务端。[Stream Delete 对象](/zh-cn/gateway/commands/#stream-delete) |
| 20 | Stream Watch | 客户端→服务端。[Stream Watch 对象](/zh-cn/gateway/commands/#stream-watch) |
| 21 | Stream Ping | 客户端→服务端。[Stream Ping 对象](/zh-cn/gateway/commands/#stream-ping) |
| 22 | Stream Set Paused | 客户端→服务端。[Stream Set Paused 对象](/zh-cn/gateway/commands/#stream-set-paused) |
| 28 | Request Forum Unreads | 客户端→服务端。[Request Forum Unreads 对象](/zh-cn/gateway/threads/#request-forum-unreads) |
| 31 | Request Soundboard Sounds | 客户端→服务端。[Request Soundboard Sounds 对象](/zh-cn/gateway/commands/#request-soundboard-sounds) |

不在上表中的服务端操作码请忽略。

<a id="gateway-error"></a>

## 网关错误

操作码 `12` 告知发送 [Voice State Update](/zh-cn/gateway/commands/#voice-state-update) 的会话：ReOverChat 拒绝了它。它没有 `s` 或 `t`，连接保持打开。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| code | string | 拒绝码 |
| message | string | 供日志使用的可读描述 |
| fluxer_voice? | boolean | 只有当拒绝针对 [ReOverChat 语音服务器](/zh-cn/voice/#fluxer-voice)时才以 `true` 发送。两个 `VOICE_E2EE_REQUIRED` 原因共用同一个码，请用该字段区分 |

```json
{
  "op": 12,
  "d": {
    "code": "VOICE_P2P_CONSENT_REQUIRED",
    "message": "This call is peer-to-peer and requires agreement to join"
  }
}
```

被拒绝的语音加入或更新会得到以下码之一。请向用户说明失败原因。

| 码 | 消息 | 起因 |
| --- | --- | --- |
| `VOICE_PERMISSION_DENIED` | 缺少语音权限 | 成员缺少 VIEW_CHANNEL 或 CONNECT |
| `VOICE_MEMBER_TIMED_OUT` | 语音成员处于禁言状态 | 该成员处于有效的禁言（timeout）中 |
| `VOICE_CHANNEL_FULL` | 语音频道已满 | 频道已达其 `user_limit`（在 [ReOverChat 语音服务器](/zh-cn/voice/#fluxer-voice)上的房间中，仅对无频道 `MOVE_MEMBERS` 权限且非舞台主持人的成员生效）；LiveKit 房间中有人开摄像头时已达 25 人；对等通话已满；或 ReOverChat 语音服务器上的房间已达到其服务器报告的连接或加密组上限 |
| `VOICE_CONNECTION_LIMIT_REACHED` | 已达语音连接上限 | 用户在该频道已有 `voice_connection_limit` 个连接 |
| `VOICE_CAMERA_USER_LIMIT` | 频道内用户过多，无法开启摄像头 | LiveKit 房间中已有 25 名成员开启摄像头。ReOverChat 语音服务器上的房间不会拒绝摄像头，而是降低视频质量 |
| `VOICE_UNCLAIMED_ACCOUNT` | 认领账号后才能加入语音 | 未认领账号加入一对一通话，或加入它并不拥有的服务器中的语音频道 |
| `VOICE_ACCOUNT_VERIFICATION_REQUIRED` | 确认邮箱地址后才能加入语音 | 实例的 `interaction_tier` 为 `enforced` 且账号未[验证](/zh-cn/http-api/users/#account-tiers) |
| `VOICE_AGE_RESTRICTED` | 必须年满 18 岁才能加入此频道 | 未满 18 岁的账号加入或被移入 18+ 的语音或舞台频道，或 18+ 服务器中的任何语音或舞台频道 |
| `VOICE_E2EE_REQUIRED` | 此语音频道采用端到端加密，需要支持 E2EE 的客户端 | 语音加密已开启，频道内所有人均 `e2ee_capable`，而该会话（非机器人）未在 Identify 中声明支持 |
| `VOICE_E2EE_REQUIRED` | 此通话使用 ReOverChat 的新语音系统，当前应用尚无法加入 | 频道或通话位于（或即将启动于）[ReOverChat 语音服务器](/zh-cn/voice/#fluxer-voice)，而加入时未发送 `fluxer_voice: true` |
| `VOICE_ENGINE_UNAVAILABLE` | 新语音系统当前不可用，请稍后重试。 | 加入时发送了 `fluxer_voice: true`，目标频道或通话位于（或即将启动于）ReOverChat 语音服务器，但当前没有可承接的 ReOverChat 语音服务器。规则见 [ReOverChat 语音](/zh-cn/gateway/events/#fluxer-voice) |
| `VOICE_NOT_CONFIGURED` | 此实例尚未配置语音。 | 通话将启动于 LiveKit，实例没有 LiveKit 服务器，且其 ReOverChat 语音配置中 `enabled` 为开。若 `enabled` 为关，此类加入会以 `VOICE_TOKEN_FAILED` 失败 |
| `VOICE_P2P_CONSENT_REQUIRED` | 此通话是对等通话，加入需征得同意 | 通话为对等通话且加入时未发送 `p2p: true`。询问用户后带 `p2p: true` 重新加入，参见[对等语音](/zh-cn/gateway/events/#peer-to-peer-voice) |
| `VOICE_P2P_UNAVAILABLE` | 本次加入无法使用对等语音 | 网关拒绝了本次加入的对等语音 |
| `VOICE_P2P_NATIVE_REQUIRED` | 此频道让大家直连，请使用桌面应用加入。 | 该语音频道具有 `rtc_p2p`，正在或将以直接网状（mesh）方式运行于 [ReOverChat 语音服务器](/zh-cn/voice/#fluxer-voice)上，且加入并非来自能打开直连的桌面应用。参见[对等频道](/zh-cn/admin-api/fluxer-voice/#peer-to-peer-channels) |
| `VOICE_TOKEN_FAILED` | 获取语音令牌失败 | ReOverChat 无法签发语音令牌。请稍后重试加入 |
| `STAGE_FULL` | 此舞台已满 | 舞台已达其 `user_limit` 或实例上限，或该服务器的舞台已达到实例的观众上限 |
| `STAGE_CLIENT_UNSUPPORTED` | 请更新应用后再加入舞台 | 会话加入舞台频道时未携带 `STAGE_CHANNELS` [会话标志](/zh-cn/gateway/commands/#session-flags) |
| `STAGE_CHANNELS_UNAVAILABLE` | 此社区不可用舞台频道 | 该服务器具有 `STAGE_CHANNELS_DISABLED` |

ReOverChat 会静默丢弃其他无效更新而不返回网关错误，例如未知或不属于你的 `connection_id`、与更新不匹配的 `viewer_stream_keys` 项，或不存在的频道/成员。

连接到 ReOverChat 语音服务器的连接是另一条独立的 WebSocket，有自己的操作码与关闭码，本页不涉及。

<a id="close-codes"></a>

## 关闭码

| 关闭码 | 名称 | 含义 |
| --- | --- | --- |
| 4000 | Unknown error | 紧接其前是操作码 7；会话创建失败；或 Resume 中的会话无响应 |
| 4001 | Unknown opcode | 未定义或仅服务端的操作码；不带 `d` 且非 Identify/Resume 的负载；操作码 28 但无[子区访问权限](/zh-cn/gateway/threads/#session-flag)或 `d` 不是对象；实例关闭 ReOverChat 语音时的操作码 18 至 22；或实例关闭音板时的操作码 31 |
| 4002 | Decode error | 负载大小、压缩、编码或命令字段无效 |
| 4003 | Not authenticated | 在 Identify 或 Resume 之前收到命令，或在 Hello 之后一个心跳间隔内未收到 Identify 或 Resume |
| 4004 | Authentication failed | 令牌无效，或在 Resume 中该令牌不拥有该会话 |
| 4005 | Already authenticated | 已附加会话时又收到 Identify 或 Resume，或缺少 `d` |
| 4007 | Invalid sequence | 心跳的 `d` 不是整数或 `null`，或 Resume 的 `seq` [超出范围](#invalid-sequence) |
| 4008 | Rate limited | 超出了连接、负载、源 IP 或会话预算 |
| 4009 | Session timeout | 在[心跳超时](/zh-cn/gateway/limits-and-rate-limits/#session-lifecycle)内未确认任何心跳 |
| 4010 | Invalid shard | Identify 的 `shard` 不是合法的 `[shard_id, shard_count]` 对<sup>1</sup> |
| 4011 | Sharding required | 单个机器人会话所属的服务器超过 2,500 个<sup>2</sup> |
| 4012 | Invalid API version | 缺少 `v` 连接参数，或它不是 `1` |

<sup>1</sup> `shard_count` 为 1 到 16,384，`shard_id` 是小于它的非负整数

<sup>2</sup> 网关在分片过滤后统计服务器数。请提高 `shard_count`，直到每个分片至多 2,500 个。

如果连接已有会话，在网络故障或除 `1000`、`1001` 以外的任何关闭之后 60,000 毫秒内都可以 [Resume](/zh-cn/gateway/commands/#resume)。客户端以 `1000` 或 `1001` 关闭会立即结束会话；计划恢复时请用其他关闭码（如 `4000`）。当 Resume 以 `4004` 或 `4007` 关闭时会话仍然保留，可以重试。Resume 只会重放仍在[重放缓冲区](/zh-cn/gateway/limits-and-rate-limits/#replay-and-backpressure)中的事件。

在收到 `4004`、`4010` 或 `4012` 之后，请在重新连接前修改令牌、分片对或版本。

<a id="invalid-sequence"></a>

### 无效序列

心跳只有在已附加会话之后才会以 `4007` 关闭。

Resume 在 `seq` 为负数、高于会话最后一个已派发序号或低于最后一个已确认序号时以 `4007` 关闭。`seq` 在这两个边界之内但早于重放缓冲区中最旧事件时，会得到 `d: false` 的操作码 9，会话仍可用。

<a id="close-reasons"></a>

## 关闭原因

每个 4000 段关闭码的关闭都有原因。请按关闭码分支处理，并把原因写入日志。以下原因比其关闭码说明了更多信息。其他关闭码以关闭码本身的名称作为原因。

| 原因 | 关闭码 | 起因 |
| --- | --- | --- |
| `Failed to start session` | 4000 | 会话创建因未归类的原因失败 |
| `Session unavailable` | 4000 | Resume 期间会话无响应 |
| `Session drain requested; reconnect to continue` | 4000 | 紧接关闭之前收到操作码 7 |
| `Compression failed: zstd-stream` | 4002 | zstd 连接上 Hello 无法被压缩 |
| `Payload too large` | 4002 | 消息超过 16,384 字节（线路传输或解压后） |
| `Decompression failed` | 4002 | 压缩消息无法解压 |
| `Decode failed` | 4002 | 负载不是合法 JSON 或不是对象 |
| `Invalid payload` | 4002 | 解码后的对象没有 `op` |
| `Invalid identify payload` | 4002 | Identify 缺少 `token` 或 `properties`，或 `properties`、`ignored_events`、`flags` 无效（例如 `ignored_events` 超过 256 个或 `flags` 为负） |
| `Invalid resume payload` | 4002 | Resume 缺少 `token`、`session_id` 或整数 `seq`，或字段类型错误 |
| `Invalid presence payload` | 4002 | Presence Update 不是对象、没有 `status`，或 `status` 为非空字符串但不在允许的集合内 |
| `Invalid voice payload` | 4002 | Voice State Update 的 `d` 不是对象 |
| `Invalid soundboard sounds payload` | 4002 | Request Soundboard Sounds 的 `d` 不是对象 |
| `Invalid token` | 4004 | Identify 的令牌不是 1 到 256 字节且至少含一个可见字符的字符串、被后端拒绝，或 Resume 的令牌不拥有该会话 |
| `Too many connections` | 4008 | 源 IP 已有 256 个并发连接 |
| `Rate limited` | 4008 | 超出 WebSocket、会话或源 IP 的负载预算，或在 Ready/Resumed 之前排队的命令超过 64 条 |
| `Too many sessions` | 4008 | 该用户已有 100 个活跃会话；机器人没有限制 |
| `Session starts rate limited, retry after <N>s` | 4008 | 该机器人在最近 60 秒内为此分片启动了 6 次会话。关闭前会先收到带有精确 `retry_after` 的 [Rate Limited](/zh-cn/gateway/events/#rate-limited) 事件 |
| `Identify rate limited` | 4008 | 源 IP 在 60 秒窗口内发送了超过 300 条 Identify 与 Resume 命令 |
| `Resume rate limited` | 4008 | 同一每 IP 预算被 Resume 耗尽 |
| `Heartbeat timeout` | 4009 | 在[心跳超时](/zh-cn/gateway/limits-and-rate-limits/#session-lifecycle)内未确认任何心跳 |

网关会静默丢弃[部分超出配额的命令](/zh-cn/gateway/commands/)（如 Presence Update 和 Voice Signal），而不会关闭连接。

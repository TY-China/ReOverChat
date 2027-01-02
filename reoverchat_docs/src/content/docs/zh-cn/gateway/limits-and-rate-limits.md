---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 限制与速率限制
description: 网关连接上的心跳、会话、速率、重放与负载限制。
---

每条网关连接在可发送的内容、会话持续时间以及 ReOverChat 向其重放的数据量上都有上限。超过限制会关闭连接、丢弃负载或把取值钳制到上限。

这些限制不适用于客户端向 LiveKit 或对等端打开的媒体连接，语音加入另有自己的[准入限制](#voice-admission)。因限制而被关闭的连接会得到[关闭码](/zh-cn/gateway/opcodes-and-close-codes/#close-codes)。客户端消息最多 [16,384 字节](/zh-cn/gateway/overview/#framing)。

<a id="session-lifecycle"></a>

## 会话生命周期

| 限制 | 取值 | 发生什么 |
| --- | --- | --- |
| 心跳间隔 | 41,250 毫秒 | 在 Hello 中发送 |
| 心跳检查 | 每 13,750 毫秒 | 网关检查心跳 |
| 心跳请求 | 距上次确认 37,125 毫秒 | 网发送操作码 `1`，你应立即回复一次心跳 |
| 心跳超时 | 45,000 毫秒无确认 | 在下一次心跳检查时以 `4009` 关闭连接，最迟在此后 13,750 毫秒内 |
| Identify 期限 | Hello 之后一个心跳间隔 | 未发送 Identify 或 Resume 的套接字会在下一次心跳检查时以 `4003` 关闭 |
| 恢复窗口 | 断开后 60,000 毫秒 | 一次 Resume 会恢复会话断开前的状态 |
| 离线在线状态 | 断开后 5,000 毫秒 | 在线状态显示为 `offline` |
| 每个用户的活跃会话数 | 100 | 再发送 Identify 会以 `4008` 关闭 |
| 每个机器人分片的会话启动次数 | 滚动 60 秒内 6 次 | 再发送 Identify 会收到带 `retry_after` 的 [Rate Limited](/zh-cn/gateway/events/#rate-limited) 事件，随后以 `4008` 关闭；以这种方式被拒绝的 Identify 不计入次数 |
| 分片数 | 1 到 16,384 | 不是合法 `[shard_id, shard_count]` 对的 `shard` 会以 `4010` 关闭 |
| 每个机器人分片的服务器数 | 2,500 | 服务器更多的机器人分片会以 `4011` 关闭 |

用户账号的会话没有服务器数量限制。

网关繁忙时，Identify 会保持排队，并在可以时启动会话。在 Ready 到达之前请保持发送心跳。60 秒窗口内来自同一 IP 地址的 Identify 与 Resume 命令超过 300 条会以 `4008` 关闭连接；请等到下一个窗口再重新连接。`GET /v1/gateway/bot` 返回的[会话启动限制](/zh-cn/http-api/gateway/#session-start-limit-object)是为客户端兼容而固定的值，网关并不执行它。

<a id="connection-and-command-rate-limits"></a>

## 连接与命令速率限制

每个客户端负载都计入前三个配额。

| 范围 | 配额 | 超出配额 |
| --- | --- | --- |
| WebSocket | 滚动 60 秒内 600 个负载 | 连接以 `4008` 关闭 |
| 会话 | 认证后每个固定 60 秒时间片内 600 个负载 | 连接以 `4008` 关闭 |
| IP 地址 | 每个固定 60 秒时间片内 6,000 个负载 | 连接以 `4008` 关闭 |
| 每个 IP 的打开连接数 | 256 个 WebSocket | 新连接在 Hello 之前以 `4008` 关闭 |
| 每个 IP 的 Identify 与 Resume | 每个固定 60 秒窗口内 300 次尝试 | 连接以 `4008` 关闭，原因为 `Identify rate limited` 或 `Resume rate limited` |
| Identify 与 Ready 之间、Resume 与 Resumed 之间排队等待的命令 | 64 条 | 连接以 `4008` 关闭 |
| Presence Update | 每个 WebSocket 滚动 20 秒内 5 次 | 丢弃该命令 |
| Request Forum Unreads | 每个 WebSocket 滚动 5 秒内 5 次 | 丢弃该命令 |
| Voice Signal | 每个 WebSocket 滚动 10 秒内 240 次 | 丢弃该命令 |
| Request Guild Members | 每个账号滚动 10 秒内 12 次，每个服务器 40 次 | 丢弃该命令 |
| Request Soundboard Sounds | 每个账号滚动 10 秒内 12 次 | 丢弃该命令 |

ReOverChat 会在滚动的一秒内应用每个 WebSocket 的前两条 Voice State Update。之后的有序排队，队列最多 64 条，每 500 毫秒应用一条。同一 `guild_id` 与 `connection_id` 的较新更新会替换仍在队列中的那条；队列满时会丢弃最旧的那条。

机器人每个服务器每 30 秒可以请求一次该服务器的完整成员列表（Request Guild Members，空的 `query`、`limit` 为 0 且不带 `user_ids`）。过早的请求会收到 [Rate Limited](/zh-cn/gateway/events/#rate-limited)，重新连接不会重置计时器。

<a id="count-timeouts"></a>

## 计数超时

Request Guild Counts 与 Request Channel Member Counts 会忽略 2,000 毫秒内没有响应的服务器。

<a id="replay-and-backpressure"></a>

## 重放与背压

重放缓冲区最多保留 4,096 个 Dispatch 事件和约 16 MiB 的事件数据，任一上限超出时丢弃最旧的事件。单个超过约 2 MiB 的 Dispatch 会被发送但不会保留，此时若 Resume 的 `seq` 低于该事件，会得到 `d: false` 的操作码 `9`。部分事件[永远不会被重放](/zh-cn/gateway/events/#dispatch-delivery)，重放会跳过它们的序号。

网关会丢弃序号不高于心跳中该序号的已保留事件。只有处理完某事件后才发送该事件的序号。当 `seq` 低于已被移出缓冲区或从未保留的事件时，你会得到 `d: false` 的操作码 `9`，需要重新 Identify。

<a id="command-payload-limits"></a>

## 命令负载限制

| 命令 | 限制 |
| --- | --- |
| Identify | 最多 256 个 `ignored_events` |
| Request Guild Members | 最多 100 个 `user_ids`，`limit` 取 0 到 100，nonce 最多 32 字节 |
| Lazy Request | 每个频道最多 10 个范围、每个范围最多 100 名成员，每个服务器最多 1,000 个成员 ID，以及单个舞台中最多 3 个各 100 人的舞台受众范围 |
| Request Guild Counts | 最多 100 个服务器 ID，nonce 为 1 到 64 字节 |
| Request Channel Member Counts | 最多 25 个频道 ID，nonce 为 1 到 64 字节 |
| Request Forum Unreads | 最多 40 个帖子 |

超过 Identify 的限制会以 `4002` 关闭连接。[客户端命令](/zh-cn/gateway/commands/)中其他越界值会视字段而被钳制或丢弃。

<a id="voice-admission"></a>

## 语音准入

被拒绝的语音加入不会关闭连接，而是发送带有拒绝码的[网关错误](/zh-cn/gateway/opcodes-and-close-codes/#gateway-error)。

[服务器语音频道](/zh-cn/voice/#capacity)最多接纳 `user_limit` 名用户，`0` 表示不限制。被管理员移入的成员可以超过 `user_limit` 进入。在 [ReOverChat 语音服务器](/zh-cn/voice/#fluxer-voice)上的房间中，拥有频道 `MOVE_MEMBERS` 权限的成员也可以超过该限制进入。在 LiveKit 房间中，一旦有人打开摄像头，最多接纳 25 名用户，第 26 个摄像头会以 `VOICE_CAMERA_USER_LIMIT` 被拒绝。ReOverChat 语音服务器上的房间没有这两个限制：任何成员都可以打开摄像头，而当观看者的连接或设备跟不上时，其视频质量会降低或看到的实时视频数会减少。对等通话音最多有 [`max_participants`](/zh-cn/admin-api/instance/#peer-to-peer-voice-configuration-object) 个参与者，默认 2 个，最多 4 个；超过时会以 `VOICE_CHANNEL_FULL` 拒绝。ReOverChat 语音服务器上的房间按其服务器报告的可承载量接纳连接，加密组中最多约 3,000 名成员，超出时会以 `VOICE_CHANNEL_FULL` 拒绝。单个用户在同一个服务器语音频道中最多有 `voice_connection_limit` 个连接（默认 5，范围 1-100）。

[舞台频道](/zh-cn/voice/#stage-capacity)最多接纳 `user_limit` 名参与者；当其为 `0` 时按实例上限（默认 10,000）。拥有 `MOVE_MEMBERS` 权限的成员与舞台主持人可以超过 `user_limit` 加入，但不能超过实例上限。舞台每秒最多接纳 400 次观众加入，超过该速率时会收到 [Voice Join Queued](/zh-cn/gateway/events/#voice-join-queued) 而不返回网关错误。

---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 网关概览
description: 如何连接网关、保持连接存活、恢复会话以及对机器人分片。
---

网关（Gateway）是一个 WebSocket，向你发送账号与[服务器](/zh-cn/http-api/guilds/)事件，并接受少量[命令](/zh-cn/gateway/commands/)。其余操作都是 [HTTP API](/zh-cn/http-api/) 调用。

<a id="connecting"></a>

## 连接

1. 从[实例发现文档](/zh-cn/http-api/instance/#get-instance-discovery)获取 `endpoints.gateway`，并带上[连接参数](#connection-parameters)向它打开 WebSocket。
2. 等待操作码 10 [Hello](#hello)，然后每隔 `heartbeat_interval` 毫秒发送一次[心跳](#heartbeats)。
3. 用你的令牌和 `properties` 发送操作码 2 [Identify](/zh-cn/gateway/commands/#identify)。
4. 保存 [Ready](/zh-cn/gateway/events/#ready) 中的 `session_id`，以供之后的 [Resume](#resuming-a-session) 使用。

```json
{
  "op": 2,
  "d": {
    "token": "YOUR_TOKEN",
    "properties": {
      "os": "Linux",
      "browser": "Fluxer Client",
      "device": "desktop"
    }
  }
}
```

只有 `token` 和 `properties` 是必填的。发送不带任何前缀的原始令牌。机器人可以调用 [`GET /v1/gateway/bot`](/zh-cn/http-api/gateway/#get-gateway-information) 获取 URL 和建议的[分片](#sharding)数量。

<a id="connection-parameters"></a>

## 连接参数

把这些参数加到发现的 URL 的查询串中，并保留它原有的查询参数。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| v | integer | 网关协议版本，当前为 `1` |
| encoding? | string | 负载编码，始终为 `json` |
| compress? | string | `zstd-stream` 表示压缩，任何其他值都会关闭压缩 |
| stream? | string | `1` 或 `true`；`compress=zstd-stream` 需要它才会生效 |

`v` 缺失或不同会在 Hello 之前以 `4012` 关闭连接，原因为 `Invalid API version`。参考客户端使用如下查询串连接。

```text
?v=1&encoding=json&compress=zstd-stream&stream=1
```

<a id="gateway-payload"></a>

## 网关负载

每条 WebSocket 消息都是一个 UTF-8 JSON 负载。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| op | integer | [网关操作码](/zh-cn/gateway/opcodes-and-close-codes/#opcodes) |
| d? | any | 该操作码的数据；Heartbeat ACK 与 Reconnect 会省略它 |
| s? | integer | 会话序号，只在 Dispatch 中给出 |
| t? | string | 事件名，只在 Dispatch 中给出 |

不是带 `op` 的 JSON 对象的负载会以某个[关闭码](/zh-cn/gateway/opcodes-and-close-codes/#close-codes)关闭连接。

Ready 的 `s` 为 1，之后每次实时 Dispatch 都会把 `s` 加一。重放的 Dispatch 保持其原序号，而 [Resumed](/zh-cn/gateway/events/#resumed) 携带当前序号且不会递增它。部分事件[永远不会被重放](/zh-cn/gateway/events/#dispatch-delivery)。

<a id="framing"></a>

## 帧格式

客户端消息在线路上最多 16,384 字节，解压后也最多 16,384 字节。更大的消息会以 `4002` 关闭。

[雪花 ID](/zh-cn/snowflakes/) 是十进制字符串，其余数字都是 JSON 数字。

使用 `zstd-stream` 时，从 Hello 开始的每个服务端帧都是二进制帧。整个连接的所有帧要按顺序交给同一个解压器处理，并且每个客户端消息都要经过同一个持续整个连接的压缩器。

<a id="hello"></a>

## Hello

服务端一旦接受套接字就会发送 Hello。间隔以毫秒为单位。

```json
{
  "op": 10,
  "d": {
    "heartbeat_interval": 41250
  }
}
```

超过[每个 IP 的打开连接数](/zh-cn/gateway/limits-and-rate-limits/#connection-and-command-rate-limits)限制的连接会在 Hello 之前以 `4008` 关闭。

<a id="identify"></a>

## Identify

Identify 会创建一个会话，网关以 Ready 响应。以下失败会关闭连接。

| 关闭码 | 原因 | 起因 |
| --- | --- | --- |
| 4004 | `Invalid token` | 令牌无效 |
| 4008 | `Too many sessions` | 该用户已有 100 个活跃会话（机器人没有限制） |
| 4008 | `Identify rate limited` | 你的 IP 地址在 60 秒内发送了超过 300 条 Identify 与 Resume 命令 |
| 4010 | `Invalid shard` | `shard` 对格式错误 |
| 4011 | `Sharding required` | 一个机器人分片拥有超过 2,500 个服务器 |
| 4000 | `Failed to start session` | 因其他原因无法创建会话 |

网关繁忙时，Identify 可能保持待处理而无回复。在 Ready 到达之前请保持发送心跳。超出[每个 IP 的配额](/zh-cn/gateway/limits-and-rate-limits/#connection-and-command-rate-limits)的 Identify 或 Resume 会以 `4008` 关闭连接。在 Identify 或 Resume 之前发送 Heartbeat、Identify、Resume 以外的任何命令都会以 `4003` 关闭。在 Identify 之后、Ready 之前发送的命令会排队等待会话启动，最多 64 条，超出的会以 `4008` 关闭。在 Hello 之后一个心跳间隔内没有发送 Identify 或 Resume 的套接字会以 `4003` 关闭；在已有会话的套接字上再发送 Identify 或 Resume 会以 `4005` 关闭。

<a id="heartbeats"></a>

## 心跳

发送操作码 1，携带你已处理的最后一个 Dispatch 的序号；在收到第一个 Dispatch 之前为 `null`。

```json
{
  "op": 1,
  "d": 42
}
```

服务端以操作码 11 Heartbeat ACK 回复。一旦会话存在，`d` 既不是 `null` 也不是整数时会以 `4007` 关闭。如果在间隔的 90% 时间内没有收到确认，服务端会自行发送一条 `d: null` 的操作码 1，此时你应立即回复一次心跳。若在[心跳超时](/zh-cn/gateway/limits-and-rate-limits/#session-lifecycle)时间内仍未确认，连接会以 `4009` 关闭。

网关会丢弃序号不高于你心跳中该序号的、可重放的 Dispatch。只发送你已处理完成的序号。

<a id="resuming-a-session"></a>

## 恢复会话

操作码 6 可在旧套接字关闭后的 60,000 毫秒内，于新套接字上恢复会话——除非客户端以 `1000` 或 `1001` 主动关闭。发送原始令牌、Ready 中的 `session_id` 以及你处理过的最后一个序号。缺少任意一项的负载会以 `4002` 关闭。

```json
{
  "op": 6,
  "d": {
    "token": "YOUR_TOKEN",
    "session_id": "6f1d0b7c9a2e4f83b5c1d9e7a4f20b13",
    "seq": 42
  }
}
```

网关会按顺序重放序号大于 `seq` 的每个 Dispatch，然后发送 [Resumed](/zh-cn/gateway/events/#resumed)。套接字断开 5,000 毫秒后，你的在线状态显示为 `offline`；Resume 会恢复你之前的在线状态。[重放缓冲区](/zh-cn/gateway/limits-and-rate-limits/#replay-and-backpressure)最多保留 4,096 个 Dispatch 事件和约 16 MiB 的事件数据。

| 情况 | 结果 |
| --- | --- |
| 会话未知或已过期，或 `seq` 低于重放下限 | [无效会话](#invalid-session)，套接字可重新 Identify |
| `seq` 为负数、高于会话序号或低于已确认的序号 | 关闭码 `4007`，原因 `Invalid sequence` |
| 令牌不拥有该会话 | 关闭码 `4004`，原因 `Invalid token` |
| 会话无响应 | 关闭码 `4000`，原因 `Session unavailable` |

<a id="reconnect"></a>

## Reconnect

操作码 7 要求你打开新的 WebSocket 并[恢复](#resuming-a-session)。当网关迁移你的会话或有另一个套接字恢复了同一会话时，它会发送该操作码，随后以关闭码 `4000` 关闭旧套接字。发往正在排空的节点的 Identify 也会收到操作码 7 和 `4000` 关闭，此时你需要在新套接字上重新 Identify。

<a id="invalid-session"></a>

## 无效会话

`d: false` 的操作码 9 表示会话无法恢复：在 [Resume](#resuming-a-session) 失败之后，或在连接期间会话结束时。套接字保持打开，你可以在其上发送 Identify。ReOverChat 从不发送 `d: true`。

<a id="sharding"></a>

## 分片

Identify 接受可选的 `shard`，形如 `[shard_id, shard_count]`。`shard_id` 小于 `shard_count`，`shard_count` 取 1 到 16,384。一个服务器属于分片 `(guild_id >> 22) % shard_count`。

一个会话只接收其分片拥有的服务器。Ready 在 `guilds` 中列出它们，并把该对原样回显为 `shard`。机器人收到的每个服务器先是不可用的，随后出现一条 [Guild Create](/zh-cn/gateway/events/#guild-create) 或 [Guild Delete](/zh-cn/gateway/events/#guild-delete)。单个机器人分片最多拥有 2,500 个服务器；未发送 `shard` 的机器人按全部服务器计数。

不属于任何服务器的事件（例如账号级事件）只会发送给分片 0 以及未发送 `shard` 的会话，但 Rate Limited、Guild Counts Update 与 Channel Member Counts Update 除外。

<a id="ordering"></a>

## 顺序

事件只在单个会话内有序。收到 [Guild Create](/zh-cn/gateway/events/#guild-create) 或 [Guild Sync](/zh-cn/gateway/events/#guild-sync) 时，替换你为该服务器缓存的角色、频道、表情、贴纸、语音状态与子区，并把其他每个 Dispatch 都当作对该缓存的变更。

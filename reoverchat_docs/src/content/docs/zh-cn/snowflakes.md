---
# SPDX-License-Identifier: AGPL-3.0-or-later
# 基于 Fluxer 文档修改（AGPL-3.0-or-later）——本文件为简体中文译文
title: 雪花 ID
description: ReOverChat 为每个资源分配的 64 位 ID，以及如何获取其创建时间、如何用它进行分页。
---

雪花 ID（snowflake）是 ReOverChat 资源的 64 位 ID，例如用户、服务器、频道、消息或角色。HTTP API、管理 API 与网关都使用同一套 ID，并且一个 ID 只在签发它的实例内唯一。

:::caution[切勿把雪花 ID 解析为 JSON 数字]
ReOverChat 将所有雪花 ID 作为十进制数字字符串发送，因为 JSON 数字无法精确表示每一个 64 位整数。在比较两个雪花 ID 或对列表排序之前，先把它们解析为 64 位整数。
:::

<a id="format"></a>

## 格式

雪花 ID 将时间戳、工作节点 ID 与序列号打包进 64 位。第 63 位始终为 0。

| 字段 | 位 | 说明 |
| --- | --- | --- |
| 时间戳 | 62 至 22 | 自 ReOverChat 纪元 `2015-01-01T00:00:00.000Z` 起的毫秒数 |
| 工作节点 ID | 21 至 12 | 签发该 ID 的工作节点，取值 `0` 到 `1023` |
| 序列号 | 11 至 0 | 每个工作节点的计数器，取值 `0` 到 `4095` |

所有实例使用同一纪元。不要依赖工作节点 ID 或序列号。

<a id="timestamps"></a>

## 时间戳

要获取创建时间的 Unix 毫秒数，把雪花 ID 右移 22 位并加上纪元。要为某个时间构造游标，反推即可得到该时间对应的最小雪花 ID。

```text
timestamp_ms = (snowflake >> 22) + 1420070400000
snowflake = (timestamp_ms - 1420070400000) << 22
```

雪花 ID 覆盖的时间范围为 `2015-01-01T00:00:00.000Z` 至 `2084-09-06T15:47:35.551Z`。

从消息创建的子区沿用该消息的 ID，因此它的时间戳就是该消息的时间戳。子区自身的创建时间是其[子区元数据](/zh-cn/http-api/threads/#thread-metadata-object)中的 `create_timestamp`。

<a id="wire-format"></a>

## 传输格式

发送雪花 ID 时也使用字符串。HTTP API 与网关同时也接受 JSON 整数。

| 接口 | 接受 |
| --- | --- |
| HTTP 请求 | `0` 到 `9223372036854775807` 的字符串或 JSON 整数，且无前导零 |
| 网关命令 | 同上，但拒绝 `0` |

HTTP API 会把格式错误的值报告为 [`INVALID_SNOWFLAKE_FORMAT`](/zh-cn/http-api/errors/#validation-error-codes)，把过大的值报告为 [`SNOWFLAKE_OUT_OF_RANGE`](/zh-cn/http-api/errors/#validation-error-codes)。

<a id="pagination"></a>

## 分页

按整数排序的雪花 ID 即创建顺序，列表端点用它们作游标。你也可以[用时间戳构造游标](#timestamps)。

| 游标 | 选择 |
| --- | --- |
| `before` | 小于游标的 ID |
| `after` | 大于游标的 ID |
| `around` | 以游标为中心（含游标）的窗口 |

只有[列出频道消息](/zh-cn/http-api/messages/#list-channel-messages)和[列出多个频道的消息](/zh-cn/http-api/messages/#list-messages-from-multiple-channels)接受 `around`。各端点会列出它接受的游标，少数端点使用非雪花 ID 的游标。

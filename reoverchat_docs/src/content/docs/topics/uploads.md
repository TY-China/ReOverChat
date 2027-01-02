---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: 附件上传
description: 在使用前上传消息附件与直播预览。
---

您可以在 [多段消息](/http-api/#request-body-formats) 中将附件作为 `files[n]` 部件发送，或者先上传，并按其上传密钥( `upload_filename` ) 附加它们。要先上传，请遵循这些步骤：

1. 国家请求上传计划。2. 国家将字节发送到它的上传 URL。3个如果上传为多部分，则完成上传。4,第4条。将上传的按键附加到新信件、已编辑的信件或新子区上。

上传首个需要 `presigned_attachment_uploads` 设置为 [实例特性](/http-api/instance/#instance-features-object) 的正则。当它关闭时，计划和完成请求返回403 `FEATURE_TEMPORARILY_DISABLED` ,您在多段信件中发送文件。

<a id="choose-how-to-upload"></a>

## 选择如何上传

每个文件可以达到[`max_attachment_file_size`](/http-api/instance/#limit-keys)的限制。一个bot得到该限制和[`max_bot_attachment_file_size`](/http-api/instance/#limit-keys)的下限，默认为52428800字节(50 MiB). 在ReOverChat自己的案例中，一个没有溢价的账户默认拥有2621400字节(25个米B)的`max_attachment_file_size`,一个bot在那里得到25个米B. 自发托管实例默认允许500个米B,而一瓶得到50个米B.

在多段信件中，ReOverChat 在文件到达时检查每个文件部分。当部分超过限制时，请求以400 `FILE_SIZE_TOO_LARGE`失败。当`Content-Length`大于每个允许的文件外加其他信件时，请求会以413 `FILE_SIZE_TOO_LARGE`失败，而ReOverChat则不保存其中任何一款。在这两种情况下，ReOverChat在回复前最多得到身体其余部分的64个MiB. 如果剩下更多，它会立即响应并关闭连接，一些HTTP客户端然后报告连接重置，从不显示响应。在发送前对照限制检查每个文件的大小。

当实例已经流出许多文件时，一个文件部分可以等到10秒后再以503和`Retry-After`头来失败。多部分请求还必须在实例的请求超时内完成，默认超时为120秒。

网页和桌面应用程序在实例上存在`presigned_attachment_uploads`时首先上传文件，bots应该为大文件上传。字节直接去存储或上传中继，在一个请求中或部分中，用于一个高于10 MiB的文件。API请求超时不适用于它们。

<a id="request-an-upload-plan"></a>

## 请求上传计划

调用 [请求附件上传 URL](/http-api/messages/#request-attachment-upload-urls) 最多可有10个文件，每个文件都有精确的字节数。

计划中的每个文件都有一个`upload_mode`,决定它得到的字段。

| 数值 | 何时 | 已添加字段 |
| --- | --- | --- |
| singlepart | 最多为10485760字节的`file_size`( 10 MiB) | `upload_url` |
| multipart | 10485760 字节以上的 a `file_size` | `upload_id` , `part_size` 和 `parts` 相接点 |

每个`parts`条目有一个`part_number`从1起，并有自己的`upload_url`.

<a id="upload-the-bytes"></a>

## 上传字节

按返回的准确方式向每个`upload_url`发送一个`PUT`,没有`Authorization`头。ReOverChat从文件名中选择了`content_type`,一个单段上传必须将整个文件作为`Content-Type`发送。一个多段上传将每个部分发送到自己的URL. ,每个部分中除最后一个部分外，都有准确的`part_size`字节。

上传的URL指向存储或[上传中继](/media-proxy/upload-relay/),在下面的时间后失效。

| 上传 URL | 终身 |
| --- | --- |
| 储存，单部分 | 5分钟 |
| 多部分储存 | 1小时 |
| 上传中继 | 15分钟的默认，实例可以改变它 |

继续上传日志中的 URL。任何拥有一个的人都可以上传到它，直到它过期。当一个URL过期时，请求一个新的上传计划，然后再次发送整个文件。

<a id="complete-a-multipart-upload"></a>

## 完成多段上传

在每个部分上传后，用最多10个上传的`upload_filename`和`upload_id`调用[完整附件上传](/http-api/messages/#complete-attachment-upload). 重新检查权限和文件大小限制。如果由于没有部件到达而完成失败，部件太大或者存储无法完成上传，ReOverChat取消，需要一个新的计划。

<a id="attach-the-upload"></a>

## 附加上传

在论坛或媒体频道中将`upload_filename`放入[预装附件](/http-api/messages/#pre-uploaded-attachment-object)为[创建信件](/http-api/messages/#create-message),[修改信件](/http-api/messages/#modify-message)或[开始线程](/http-api/threads/#start-thread).

上传密钥一次，用于用户和要求它使用的频道。使用属于他人的密钥，请求用于另一个信道，或是已经使用 `UPLOADED_ATTACHMENT_NOT_FOUND` 返回 400 `INVALID_FORM_BODY`。

键，其字节从未上传到 `FILE_NOT_FOUND` 中返回同样的错误。

<a id="stream-previews"></a>

## 流预览

流预览是最多为1000000字节的JPEG,用于显示语音流。上传其中两个 [流出 API](/http-api/streams/) 端点：

- [上传流预览](/http-api/streams/#upload-stream-preview)将图像取作JSON中的cononical base64,使用有平板字的标准字母。其他编码返回 400 `INVALID_STREAM_THUMBNAIL_PAYLOAD`。- [创建流预览上传 URL](/http-api/streams/#create-stream-preview-upload-url)返回一个URL. 将JPEG与`PUT`一起发送到它，并将返回的`content_type`在`expires_at`之前，并保留在`max_bytes`上或下。

预览在您上传或请求上传URL后一天会过期，之后[获取流预览](/http-api/streams/#get-stream-preview)返回404 Not Found.

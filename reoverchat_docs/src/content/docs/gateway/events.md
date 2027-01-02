---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: 网关事件
description: 所有网关 Dispatch 事件、其负载以及谁会收到这些事件。
---

一个调度告诉一个[网关](/gateway/overview/)会话，某个东西会改变或响应它的命令之一。它拥有[代码](/gateway/opcodes-and-close-codes/#opcodes) 0,一个事件名称用`t`,事件负载用`d`.

<a id="dispatch-envelope"></a>

## 调度信封

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| op | integer | 数值 0 |
| t | string | 大写事件名称 |
| s | integer | 非负会话顺序 |
| d | any | `t` 为事件定义的负载 |

```json
{
  "op": 0,
  "t": "MESSAGE_CREATE",
  "s": 17,
  "d": { }
}
```

[准备](#ready)有1个序列，每个直播调度在它添加了1个之后。重播的调度保持了原有的序列，并可能存在漏洞。序列计算一个会话的调度，并且不说秩序跨越shards或HTTP请求。

<a id="dispatch-delivery"></a>

## 调度

[事件过滤](/gateway/event-filtering/)决定每个调度接收哪个会话。一个没有[`CHANNEL_THREADS`](/gateway/threads/#session-flag)旗的用户会话也会得到被减少的负载，没有线程事件。

大部分的行会都有一个`guild_id`. [关联创建](#guild-create).,[关节同步](#guild-sync)和[关节删除](#guild-delete)使用`id`.,而[关节计数更新](#guild-counts-update)和[频道成员数更新](#channel-member-counts-update)在每个条目上都有`guild_id`.

作出更改的会议与任何其他会议一样，都收到调度。其中一个例外是"盾"-通道回应，请求的`session_id`将该会话从[信件回应添加](#message-reaction-add)和[信件回应删除](#message-reaction-remove)中排除。

[继续](/gateway/commands/#resume)重放除[准备](#ready)以外的每个调度以及以下仅限直播的事件：

-  [关节同步](#guild-sync) 
-  [会员名单更新](#guild-member-list-update) 
-  [会员春克](#guild-members-chunk) 
-  [子区列表同步](/gateway/threads/#thread-list-sync) 
-  [成员列表更新](/gateway/threads/#thread-member-list-update) 
-  [阶段听众名单更新](#stage-audience-list-update) 
-  [语音加入队列](#voice-join-queued) 

大约2个米B的单个调度是发送的，但[从未保存用于重播](/gateway/limits-and-rate-limits/#replay-and-backpressure)。

<a id="dispatch-events"></a>

## 调度活动

| 活动 | 说明 |
| --- | --- |
| [准备](#ready) | 初始会话状态在成功识别后 |
| [续会](#resumed) | 恢复完成后重放 |
| [会话替换](#sessions-replace) | 账户的直播会变了 |
| [认证会话更改](#auth-session-change) | 密码更改取代认证会话 |
| [费率有限](#rate-limited) | 一个机器人经常要一份完整的成员名单 |
| [用户更新](#user-update) | 当前用户的账户记录更改 |
| [用户设置更新](#user-settings-update) | 当前用户的全账户设置变化 |
| [用户关联设置更新](#user-guild-settings-update) | 1行通知记录更改 |
| [用户注释更新](#user-note-update) | 当前用户写出或清除私人笔记 |
| [用户 Pinned DMs 更新](#user-pinned-dms-update) | 替换当前用户的被绑定的私有频道集 |
| [用户连接更新](#user-connections-update) | 替换当前用户的外部连接集 |
| [WebAuthn 证书更新](#webauthn-credentials-update) | 替换当前用户的 WebAuthn 证书集 |
| [关系添加](#relationship-add) | 当前用户获得关系 |
| [关系更新](#relationship-update) | 当前用户关系的一个变化 |
| [关系删除](#relationship-remove) | 当前用户失去关系 |
| [已保存信件创建](#saved-message-create) | 当前用户保存信件 |
| [已保存信件已删除](#saved-message-delete) | 当前用户解冻信件 |
| [最近提及删除](#recent-mention-delete) | 当前用户删除最近提及 |
| [最爱的 meme 创建](#favorite-meme-create) | 当前用户保存一个 meme |
| [最爱的 Meme 更新](#favorite-meme-update) | 当前用户的元件中有一个变化 |
| [最爱的 meme 删除](#favorite-meme-delete) | 当前用户删除一个meme |
| [操作员通过更新](#operator-pass-update) | 当前用户的运算符通道会更改，仅在通量器。com上 |
| [关联创建](#guild-create) | 届会可得到一个盾 |
| [关节同步](#guild-sync) | 订阅的会话再次收到荷兰盾的全部当前状态 |
| [关节更新](#guild-update) | 盾的配置变化 |
| [关节删除](#guild-delete) | 一个盾会让会话的能见度消失或无法见识 |
| [服务器最新保健情况](#guild-health-update) | 连接的盾会慢下来或恢复 |
| [关节角色创建](#guild-role-create) | 角色是在盾中创建的 |
| [关节角色更新](#guild-role-update) | 一个角色改变 |
| [关节角色更新批量](#guild-role-update-bulk) | 几个角色一并改变 |
| [关节角色删除](#guild-role-delete) | 从盾中删除一个角色 |
| [Guild Emojis 最新消息( 爱莫吉斯)](#guild-emojis-update) | 一个盾的情感改变 |
| [关节贴纸更新](#guild-stickers-update) | 一个盾的贴纸变了 |
| [Guild 声音板声音创建](#guild-soundboard-sound-create) | 在一个盾中创建了音板声音 |
| [关节声板声音更新](#guild-soundboard-sound-update) | 盾形音板声音变化 |
| [关节音板声音删除](#guild-soundboard-sound-delete) | 从盾牌上删除一个音板声音 |
| [关节音板声音更新](#guild-soundboard-sounds-update) | 数个盾形音板一时变了 |
| [声音板](#soundboard-sounds) | 请求声音板的答案为 1 盾 |
| [频道创建](#channel-create) | 会话可见频道 |
| [频道更新](#channel-update) | 可见的频道变化 |
| [频道更新批量](#channel-update-bulk) | 一个操作一起改变多个频道 |
| [频道删除](#channel-delete) | 一个频道离开会话的能见度 |
| [频道收件人添加](#channel-recipient-add) | 用户加入会话所属的组直接消息 |
| [频道收件人删除](#channel-recipient-remove) | 用户会给会话留下一个组直接消息 |
| [Webhooks 更新](#webhooks-update) | 可观看的行道的网游更改 |
| [请创建](#invite-create) | 创建邀请 |
| [请删除](#invite-delete) | 请柬被删除 |
| [子区创建](/gateway/threads/#thread-create) | 创建子区或将会话添加到其中 |
| [子区更新](/gateway/threads/#thread-update) | 可见线程变化 |
| [删除子区](/gateway/threads/#thread-delete) | 删除子区 |
| [子区列表同步](/gateway/threads/#thread-list-sync) | 会话活动线程集被替换 |
| [成员更新](/gateway/threads/#thread-member-update) | 届会本身的线性成员变化 |
| [子区成员更新](/gateway/threads/#thread-members-update) | 用户加入或留下子区 |
| [成员列表更新](/gateway/threads/#thread-member-list-update) | 已订阅的线程成员列表已更改 |
| [论坛未读](/gateway/threads/#forum-unreads) | 论坛员额的未读数被退回 |
| [会员加盟](#guild-member-add) | 用户成为连接的盾的成员 |
| [会员最新情况](#guild-member-update) | 成员盾的状态或公共用户代表变化 |
| [成员删除](#guild-member-remove) | 用户停止成为连接的盾的成员 |
| [会员春克](#guild-members-chunk) | 要求会员的答案 |
| [会员名单更新](#guild-member-list-update) | 已订阅成员名单已更改 |
| [关节审计日志条目创建](#guild-audit-log-entry-create) | 审计日志条目以盾写 |
| [关节封禁添加](#guild-ban-add) | 创建了盾牌禁入 |
| [关节禁忌删除](#guild-ban-remove) | 盾牌禁令被删除 |
| [存在最新情况](#presence-update) | 一个明显的存在变化 |
| [被动更新](#passive-updates) | 频道 `last_message_id` 值或语音状态更改为一个被动会话 |
| [信件创建](#message-create) | 创建可见信件 |
| [信件更新](#message-update) | 一个消息已更改 |
| [信件删除](#message-delete) | 一个可见消息被删除 |
| [信件删除批量](#message-delete-bulk) | 一个频道的多条消息一起被删除 |
| [信件 ACK](#message-ack) | 当前用户读取的频道状态推进 |
| [信件回应添加](#message-reaction-add) | 用户对消息添加回应 |
| [信件回应添加多](#message-reaction-add-many) | 将若干回应归入一个事件 |
| [信件回应删除](#message-reaction-remove) | 一个用户的回应从消息中删除 |
| [信件回应全部删除](#message-reaction-remove-all) | 每一次回应都会立刻从信息中移除 |
| [信件回应删除 Emoji](#message-reaction-remove-emoji) | 使用一个emoji的每一个回应都从信息中移除 |
| [邮件投出票数添加](#message-poll-vote-add) | 民意调查答案的用户投票 |
| [信件投出票后添加许多](#message-poll-vote-add-many) | 一些民意测验的选票被分成一个事件 |
| [信件投票删除](#message-poll-vote-remove) | 用户从民意测验的答案中删除选票 |
| [信件投票删除多](#message-poll-vote-remove-many) | 数起删除的民意调查选票被分成一个事件 |
| [打入开始](#typing-start) | 可见用户开始在频道中输入 |
| [频道便因更新](#channel-pins-update) | 一个频道最近的针时间变化 |
| [频道平板电脑](#channel-pins-ack) | 当前用户确认频道的指针 |
| [语音状态更新](#voice-state-update) | 一个盾或呼叫参与者的语音状态变化 |
| [语音服务器更新](#voice-server-update) | 届会收到或取代自己的语音赠款 |
| [语音信号](#voice-signal) | 另一个对等连接的信号 |
| [输入声音播放](#entrance-sound-play) | 参与者的入场声在语音频道播放 |
| [语音频道效果发送](#voice-channel-effect-send) | 有人在您的语音频道播放一个音板的声音或者他们的入口声音，而音板在打开 |
| [语音加入队列](#voice-join-queued) | 晚点再送上舞台 |
| [阶段实例创建](#stage-instance-create) | 一个舞台开始直播 |
| [阶段实例更新](#stage-instance-update) | 现场舞台改变 |
| [阶段实例删除](#stage-instance-delete) | 阶段结束 |
| [阶段计数更新](#stage-counts-update) | 演讲者、观众或提高手数的舞台变化 |
| [阶段听众名单更新](#stage-audience-list-update) | 已订阅的舞台观众名单已更改 |
| [调用创建](#call-create) | 私人频道呼叫开始或可见 |
| [调用更新](#call-update) | 电话铃声、参与者名册或呼叫区域的变化 |
| [调用删除](#call-delete) | 呼叫结束或无法使用 |
| [关节计数更新](#guild-counts-update) | 成员数和在线数被退回，以获取连接的盾数 |
| [频道成员数更新](#channel-member-counts-update) | 每个通道成员和在线计数都退回到一个盾 |

<a id="session-and-current-user"></a>

## 会话和当前用户

<a id="ready"></a>

###  <span id="ready-object">  </span>  READY 

该会话的初始状态，在成功 [识别](/gateway/commands/#identify) 之后发送一次。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| session_id | string | [继续](/gateway/commands/#resume) 的标识符 |
| version | integer | 网关 API 版本的连接商谈，总是`1` |
| user | [用户](/http-api/users/#user-object)   object | 其私人代理中经认证的账户 |
| 兹克克0兹克1兹克1兹克1兹克 | array  [[guild ready object](#guild-ready-object) ] | 会议的盾牌 |
| private_channels | array  [[channel](/http-api/channels/#channel-object)   object ] | 直接消息和分组直接消息通道 |
| 关系 <sup> 2 </sup> | array  [[relationship](/http-api/users/relationships/#relationship-object)   object ] | 账户的关系 |
| 存在 <sup> 3 </sup> | array  [[presence object](#presence-object) ] | 连接时可见的存在 |
| 用户 <sup> 2 </sup> | array  [[partial user](/http-api/users/#partial-user-object)   object ] | 负载参考用户 |
| sessions | array  [[session presence object](#session-presence-object) ] | 账户的每个活会话，在合并 `all` 条目后 |
| read_states | array  [[read state](/http-api/read-states/#read-state-object)   object ] | 每道读取状态 |
| user_settings | ? [用户设置](/http-api/users/#user-settings-object)   object | 全账户设置 |
| user_guild_settings | array  [[user guild settings](/http-api/users/settings/#user-guild-settings-object)   object ] | 按盾计的通知设置 |
| notes | 地图 [snowflake., string] | 由用户 ID 键入的私人笔记 |
| pinned_dms | array [ snowflake ] | 被绑定的私人频道ID |
| favorite_memes? | array  [[meme](/http-api/memes/#meme-object)   object ] | 保存了最新出自 1000 的 memes, 并空出 `FAVORITES` [会话旗](/gateway/commands/#session-flags) 的会话。无法装入时丢失 |
| favorites? | [最爱状态](/http-api/favorites/#favorites-state-object)   object | 仅用于带有`FAVORITES`会话旗的会话。如果无法被装入，则丢失，客户端用 [获得最爱状态](/http-api/favorites/#get-favorites-state) 获取它 |
| webauthn_credentials | array  [[WebAuthn credential object](#webauthn-credential-object) ] | 注册的WebAuthn 证书 |
| rtc_regions | array  [[RTC region object](#rtc-region-object) ] | 您可以选择的语音区域，从 `automatic` 开始，不使用 [隐藏区域](/admin-api/voice/#hidden-regions)。 |
| country_code | string | 连接地址的国家，未知时为 `US` |
| geoip_country_code | ?string | 连接地址的国家，未知时为 null |
| latitude? | string | 连接地址的纬度为 decimal string |
| longitude? | string | 连接地址的经度为decimal string |
| auth_session_id_hash? | string | Base64url 散列识别认证会话 |
| static_client_session_id? | string | 一个小写 UUID 来源于认证会话，当会话不是bot 时发送，而实例在其 ReOverChat 语音配置中 `enabled` 上 |
| shard? | array [ integer ] | 当识别符发送时，接受的`[shard_id, shard_count]`对 |
| stage_channels | boolean | 总是`true`, 网关支持[舞台频道](/voice/#stage-channels) |
| stage_channels_everyone | boolean | 总是`true` , 每个没有`STAGE_CHANNELS_DISABLED`的盾都有舞台频道 |
| stage_voice_states? | boolean | `true` 当 Gateway 为本次会话纪念 `STAGE_VOICE_STATES` [会话旗](/gateway/commands/#session-flags) 时。见[舞台语音状态](/gateway/event-filtering/#stage-voice-states) |
| 时间？ | object | HTTP -- -- 附带时间安排明细表，仅用于工作人员账户 |
| 时间轴： | object | 仅针对工作人员账户的网关侧时间细目 |

<sup> 1 </sup> 在一个bot会话上，每个条目为`{"id": "...", "unavailable": true}`,每个条目的[关联创建](#guild-create)或[关节删除](#guild-delete)都跟着就绪。

<sup> 2 </sup> 关系在备战中没有`user` ,每个行会会员的`user`只有`id` . 全部账号为`users`. 一个机器人得到一个空的`users`, 它的Guild Create在 Ready 拥有相同 `{"id": "..."}` 用户的成员后爆发，它用 [请求会员](/gateway/commands/#request-guild-members) 获取账户。 一个后来的Guild Create和每个Guild Sync都有正式成员。

<sup> 3 </sup> 总是空的，用于一个bot会话

准备就绪后不久，会话会得到每个私人频道的[调用创建](#call-create)并带有一个呼叫。

<a id="guild-ready-object"></a>

#### 联合准备 object

准备状态 [关联创建](#guild-create)和[关节同步](#guild-sync)。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | snowflake | 团体 ID |
| properties | [盾](/http-api/guilds/#guild-object)   object | 社团记录，没有角色、频道、情感、贴纸或成员 |
| roles | array  [[guild role](/http-api/permissions/#guild-role-object)   object ] | 在荷兰盾的每个角色 |
| channels | array  [[channel](/http-api/channels/#channel-object)   object ] | 频道会话可以查看 |
| emojis | array  [[guild emoji](/http-api/guild-emojis/#guild-emoji-object)   object ] | 盾牌里的每一个情感 |
| stickers | array  [[guild sticker](/http-api/guild-stickers/#guild-sticker-object)   object ] | 盾上的每一张贴纸 |
| soundboard? | boolean | `true` 当通过[重覆的语音演示](/admin-api/fluxer-voice/#soundboard)为盾打开音板时，否则不在此限 |
| soundboard_sounds? | array  [[soundboard sound](/http-api/soundboard/#soundboard-sound-object)   object ] | 吉德语中的每个音板声音，只在 `soundboard` 为 `true` 且吉德语有声音时发出 |
| 成员 <sup> 1 </sup> | array  [[guild member](/http-api/guild-members/#guild-member-object)   object ] | 届会需要的委员 |
| member_count | integer | 成员总数 |
| online_count | integer | 具有现场会议和`offline`或`invisible`之字段位的委员 |
| 存在 <sup> 2 </sup> | array  [[presence object](#presence-object) ] | 总是空的array |
| voice_states  <sup> 4 </sup> | array  [[voice state object](#voice-state-object) ] | 在会话可查看的频道中语音状态 |
| joined_at | ? ? ? ! ! ! ! ! ! ! ! ! ! ! ! ISO8601 乘以时标 | 当账户加入盾时，null 当它不是成员时 |
| unavailable? | boolean | 是否无法使用盾牌 |
| visiting? | boolean | 账户是否是 [来访](/http-api/guilds/#visiting-guilds) 盾，而非成员 |
| unavailable_hidden? | boolean | 是否隐藏客户端的不可用盾牌 |
| 线？<sup> 3个</sup> 时间轴： | array  [[thread](/http-api/threads/#thread-object)   object ] | [活动线程](/gateway/threads/#guild-threads) 用户可以加入并查看，或者每个机器人都可以查看 |
| stage_instances ? <sup> 5 </sup> | array  [[stage instance](/http-api/stage-instances/#stage-instance-object)   object ] | 会话可查看的频道中的直播阶段 |
| stage_counts ? <sup> 5 </sup> | array  [[stage count object](#stage-count-object) ] | 观众可以观看的舞台频道数 |

<sup> 1 </sup> 仅限会本会会籍成员及会籍成员以`voice_states`. 使用 [请求会员](/gateway/commands/#request-guild-members) 或 [懒惰请求](/gateway/commands/#lazy-request) 成员列表进行剩余

<sup> 2 </sup> 现场到达 [存在最新情况](#presence-update)

<sup> 3 </sup> 只用于与[线程访问](/gateway/threads/#session-flag)的会话

<sup> 4 </sup> 为舞台频道，只收发声和会话本身的语音状态。[舞台主持人](/http-api/stage-instances/#stage-moderators) 也可以让观众手举高或公开邀请

<sup> 5 </sup> 仅与 `STAGE_CHANNELS` [会话旗](/gateway/commands/#session-flags) 或 bot 相会，当 guild 没有活台时空出

无法获取的盾只有 `id` , `unavailable: true` , 当隐藏时，`unavailable_hidden: true`。

<a id="session-presence-object"></a>

#### 会话出席量 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| session_id | string | 组合条目的会话标识符，或 `all` |
| status | string | 克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克克。 |
| afk | boolean | 会话是否不在 |
| mobile | boolean | 会话是否移动 |

第一个条目总是`all` , 账户的综合状态。

<a id="webauthn-credential-object"></a>

#### WebAuthn 证书

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 证书 ID |
| name | string | 证书名称 |
| created_at | ISO8601 乘以时标 | 证书注册时 |
| last_used_at | ? ? ? ! ! ! ! ! ! ! ! ! ! ! ! ISO8601 乘以时标 | 证书最后一次使用时 |
| rp_id | string | 密码的域是创建的，如 [WebAuthn 证书对象](/http-api/users/mfa/#webauthn-credential-object) |

<a id="rtc-region-object"></a>

#### RTC 区域 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 地区 ID |
| name | string | 人类可读区域名 |
| emoji | string | 地区emoji |

第一个条目总是`automatic` ,它让ReOverChat选择区域。其余的被排序为与`latitude`和`longitude`在[识别属性](/gateway/commands/#identify-properties-object)中的相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相去相相去相去相去相去相去相去相去相去相去相去相去相去相相去相去相去相去相去相去相去相相去相去相去相去相去相去相去相相相相相相相相相相

<a id="resumed"></a>

###  RESUMED 

在成功 [继续](/gateway/commands/#resume) 重放丢失的调度后发送。它的`s`是当前序列，而下个直播调度会增加一个。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| 时间轴： | object | 仅针对工作人员账户的网关侧时间细目 |

<a id="sessions_replace"></a>

###  <span id="sessions-replace">  </span>  SESSIONS_REPLACE 

账户的直播会变了负载为每个[会话存在对象](#session-presence-object)中的array,并取代了[准备](#ready)中的`sessions`列表。

<a id="auth_session_change"></a>

###  <span id="auth-session-change">  </span>  AUTH_SESSION_CHANGE 

密码更改取代了账户的认证会话。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| old_auth_session_id_hash | string | 替换认证会话的 Base64url 散列 |
| new_auth_session_id_hash | string | 新认证会话的 Base64url 散列 |

ReOverChat 在旧认证会话发送此事件之前关闭其Gateway会话，他们从未收到它。

<a id="rate_limited"></a>

###  <span id="rate-limited">  </span>  RATE_LIMITED 

网关因速率限制拒绝命令。只有发送它的连接收到这个。

- Opcode `8` :一个机器人发送了[请求会员](/gateway/commands/#request-guild-members),用于30秒内超过一次的荷兰盾完整成员名单。届会继续开放。- Opcode `2`: 一个机器人识别器在[会话起始限制](/gateway/limits-and-rate-limits/#session-lifecycle)上空。尚未存在会话，因此负载没有`s` ,随即与`4008`相接而来。在下一个身份识别之前至少等待 `retry_after`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| opcode | integer | 拒绝的 opcode, `8` 或 `2` |
| retry_after | number | 秒直到您可以重试 |
| meta | object | 对于opcode `8` , `guild_id` , 当请求有 `nonce` 时，+ `nonce`。空用于 `2` 代码 |

<a id="user_update"></a>

###  <span id="user-update">  </span>  USER_UPDATE 

当前用户的账户已更改。负载是其私人代表作中的[用户对象](/http-api/users/#user-object).

<a id="user_settings_update"></a>

###  <span id="user-settings-update">  </span>  USER_SETTINGS_UPDATE 

当前用户的设置已更改。负载为[用户设置对象](/http-api/users/#user-settings-object).

<a id="user_guild_settings_update"></a>

###  <span id="user-guild-settings-update">  </span>  USER_GUILD_SETTINGS_UPDATE 

一个盾的通知设置已更改。负载是荷兰盾的[用户盾设置对象](/http-api/users/settings/#user-guild-settings-object).

<a id="user_note_update"></a>

###  <span id="user-note-update">  </span>  USER_NOTE_UPDATE 

当前的用户写出或清除了私人笔记。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | snowflake | 使用该便条 |
| note | string | 注释文本，清除后为空 |

<a id="user_pinned_dms_update"></a>

###  <span id="user-pinned-dms-update">  </span>  USER_PINNED_DMS_UPDATE 

被封住的私人频道变了负载按顺序为每个被固定信道ID的array,并取而代之从[准备](#ready)取出`pinned_dms`.

<a id="user_connections_update"></a>

###  <span id="user-connections-update">  </span>  USER_CONNECTIONS_UPDATE 

目前用户的外部连接已更改。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| connections | array [连接object] (中文(简体) ). | 账户上的每一个连接 |

<a id="webauthn_credentials_update"></a>

###  <span id="webauthn-credentials-update">  </span>  WEBAUTHN_CREDENTIALS_UPDATE 

目前用户的密码已经更改。负载为每个[WebAuthn 证书对象](#webauthn-credential-object)的array,并用[准备](#ready)来取代`webauthn_credentials`.

<a id="relationship_add"></a>

###  <span id="relationship-add">  </span>  RELATIONSHIP_ADD 

当前用户有新关系。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | snowflake | 另一个用户的ID |
| type | integer | [关系类型](/http-api/users/relationships/#relationship-types) |
| user | [部分用户](/http-api/users/#partial-user-object)   object | 另一个用户 |
| since? | ISO8601 乘以时标 | 建立关系时 |
| nickname | ?string | 其他用户的私昵称 |
| share_voice_activity | boolean | 当前用户是否与这个朋友共享语音活动 |
| friend_shares_voice_activity  <sup> 1 </sup> | boolean | 其他用户是否与当前用户共享语音活动 |

<sup> 1 </sup> 仅在[修改语音活动共享](/http-api/users/settings/#modify-voice-activity-sharing)发送的"关系更新"中准确。[列表关系](/http-api/users/relationships/#list-relationships)总是有真实价值。

<a id="relationship_update"></a>

###  <span id="relationship-update">  </span>  RELATIONSHIP_UPDATE 

一个关系改变了。该负载的场与[关系添加](#relationship-add)相同。

<a id="relationship_remove"></a>

###  <span id="relationship-remove">  </span>  RELATIONSHIP_REMOVE 

关系结束了

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | snowflake | 另一个用户的ID |

<a id="saved_message_create"></a>

###  <span id="saved-message-create">  </span>  SAVED_MESSAGE_CREATE 

当前用户保存了信件。负载为[信件对象](/http-api/messages/#message-object).

<a id="saved_message_delete"></a>

###  <span id="saved-message-delete">  </span>  SAVED_MESSAGE_DELETE 

当前用户未保存信件。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| message_id | snowflake | 不再保存的信息 |

<a id="recent_mention_delete"></a>

###  <span id="recent-mention-delete">  </span>  RECENT_MENTION_DELETE 

目前用户从他们最近提到的地方删除了一条消息。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| message_id | snowflake | 从最近删除的信息提到 |

<a id="favorite_meme_create"></a>

###  <span id="favorite-meme-create">  </span>  FAVORITE_MEME_CREATE 

当前用户保存了 meme。负载为[Meme 对象](/http-api/memes/#meme-object).

<a id="favorite_meme_update"></a>

###  <span id="favorite-meme-update">  </span>  FAVORITE_MEME_UPDATE 

目前用户的元件之一已更改。负载为[Meme 对象](/http-api/memes/#meme-object).

<a id="favorite_meme_delete"></a>

###  <span id="favorite-meme-delete">  </span>  FAVORITE_MEME_DELETE 

目前用户删除了一个meme.

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| meme_id | snowflake | 被删掉的meme |

<a id="favorite_item_create"></a>

###  <span id="favorite-item-create">  </span>  FAVORITE_ITEM_CREATE 

目前用户喜欢的东西。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| item | [最喜欢的项目](/http-api/favorites/#favorite-item-object)   object | 新项目 |
| version | snowflake | 更改后的收藏版本 |
| nonce | ?string | 与 [最喜欢项目](/http-api/favorites/#favorite-an-item) 一起发送的 `nonce` |

<a id="favorite_item_update"></a>

###  <span id="favorite-item-update">  </span>  FAVORITE_ITEM_UPDATE 

一个最喜欢的改变。负载有`item`和`version`.

<a id="favorite_items_update"></a>

###  <span id="favorite-items-update">  </span>  FAVORITE_ITEMS_UPDATE 

最多100个最爱瞬间就变了，例如，旧被保存的物品被带入。负载有`items`和`version`.

<a id="favorite_item_delete"></a>

###  <span id="favorite-item-delete">  </span>  FAVORITE_ITEM_DELETE 

当前的用户不喜爱的项目。该载荷有`item_ids`和`version`.

对于[书签信件](/http-api/favorites/#bookmarked-messages),负载已设定为`kind`,而未设定为`version`:

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| kind | string | `message` |
| item_ids | array [ snowflake ] | 被移除的书签 |
| message_ids | array [ snowflake ] | 那些不再被书签的信息。仅删除旧的已标为书签的信件副本时空出 |
| resync | boolean | 当真实时，太多的书签被同时删除，两个列表都是空的。重新装入您的书签并忘记您知道要给哪些信件做书签 |

[最爱项目创建](#favorite-item-create)和[最爱项目更新](#favorite-item-update)在`item`中有一个[书签信件](/http-api/favorites/#bookmarked-message-object) object,当项目是书签时没有`version`.

<a id="favorites_state_update"></a>

###  <span id="favorites-state-update">  </span>  FAVORITES_STATE_UPDATE 

[最爱状态](/http-api/favorites/#favorites-state-object)变了，增加了`resync`. 当`resync`属实时，再次取出[获得最爱的靴子](/http-api/favorites/#get-favorites-boot-items),并用结果来替换您收藏的拷贝。

<a id="operator_pass_update"></a>

###  <span id="operator-pass-update">  </span>  OPERATOR_PASS_UPDATE 

目前用户的接线员通行证或按报价传递更改。只有通量器。com发送此事件。负载与`GET /v1/operator-pass/passes`返回的object相同，有账户的通行证及其开放报价。

<a id="guilds-and-channels"></a>

## 社团和频道

<a id="guild_create"></a>

###  <span id="guild-create">  </span>  GUILD_CREATE 

届会可使用一个盾，例如加入后或无法使用的盾恢复时。负载为[已准备好的盾形对象](#guild-ready-object).

将您存储的 `roles` , `channels` , `emojis` , `stickers` , `soundboard_sounds` , `voice_states` 和 `threads` 替换为新的数组。`members`是部分的，你添加或更新这些成员并保留其他成员。

后期的Guild Create, 不使用`visiting`, 表示账户加入。

<a id="guild_sync"></a>

###  <span id="guild-sync">  </span>  GUILD_SYNC 

被发送的 [懒惰请求](/gateway/commands/#lazy-request) 请求同步或切换 [主动和被动](/gateway/event-filtering/#active-and-passive-guilds) 之间的 guild。负载为[已准备好的盾形对象](#guild-ready-object),处理方式为[关联创建](#guild-create).

<a id="guild_update"></a>

###  <span id="guild-update">  </span>  GUILD_UPDATE 

盾的设置已更改。负载为[盾形对象](/http-api/guilds/#guild-object)并加上`guild_id`,而`soundboard`则通过[重覆的语音演示](/admin-api/fluxer-voice/#soundboard)和`false`在为吉德而安装音板时使用`true`。带有`UNAVAILABLE_FOR_EVERYONE`或`UNAVAILABLE_FOR_EVERYONE_BUT_STAFF`特性的盾不会发出其他事件。

<a id="guild_delete"></a>

###  <span id="guild-delete">  </span>  GUILD_DELETE 

会话损失了一盾，或者无法使用一盾。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | snowflake | 团体 ID |
| guild_id ? <sup> 1 </sup> | snowflake | 重复 `id` 时 |
| unavailable? | boolean | 当盾暂时无法使用时为真 |
| unavailable_hidden? | boolean | 隐藏客户端的不可用盾时为真 |

<sup> 1 </sup> 仅在盾本身被删除时

没有`unavailable`,删除您为盾储存的所有文件。使用`unavailable: true`,在[关联创建](#guild-create)到达前保持不可用。

<a id="guild_health_update"></a>

###  <span id="guild-health-update">  </span>  GUILD_HEALTH_UPDATE 

连接的盾启动或停止缓慢响应。虽然一个盾退化，但其事件可能来得较晚。准备了所有已经退化的盾后，重新发送它。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 联系更新是有关 |
| degraded | boolean | 盾是否退化。恢复后，ReOverChat 发送 `false` |

<a id="guild_role_create"></a>

###  <span id="guild-role-create">  </span>  GUILD_ROLE_CREATE 

建立了一个角色。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 这个角色属于 |
| role | [盾牌角色](/http-api/permissions/#guild-role-object)   object | 创建的角色 |

<a id="guild_role_update"></a>

###  <span id="guild-role-update">  </span>  GUILD_ROLE_UPDATE 

一个角色改变了。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 这个角色属于 |
| role | [盾牌角色](/http-api/permissions/#guild-role-object)   object | 二。更新后的作用 |

<a id="guild_role_update_bulk"></a>

###  <span id="guild-role-update-bulk">  </span>  GUILD_ROLE_UPDATE_BULK 

有几个角色一时变了，通常在重排中。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 这些角色属于 |
| roles | array  [[guild role](/http-api/permissions/#guild-role-object)   object ] | 每个改变的角色 |

<a id="guild_role_delete"></a>

###  <span id="guild-role-delete">  </span>  GUILD_ROLE_DELETE 

一个角色被删除。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 这个角色属于 |
| role_id | snowflake | 被删除的角色 |

<a id="guild_emojis_update"></a>

###  <span id="guild-emojis-update">  </span>  GUILD_EMOJIS_UPDATE 

一个盾的emojis改变了。用 array 替换您存储的 emojis。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 爱莫吉人属于我们 |
| emojis | array  [[guild emoji](/http-api/guild-emojis/#guild-emoji-object)   object ] | 盾牌里的每一个情感 |

<a id="guild_stickers_update"></a>

###  <span id="guild-stickers-update">  </span>  GUILD_STICKERS_UPDATE 

一个盾的贴纸变了。用 array 替换所存储的标签。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | {\fn黑体\fs22\bord1\shad0\3aHBE\4aH00\fscx67\fscy66\2cHFFFFFF\3cH808080}那贴纸是属于我们的 |
| stickers | array  [[guild sticker](/http-api/guild-stickers/#guild-sticker-object)   object ] | 盾上的每一张贴纸 |

<a id="guild_soundboard_sound_create"></a>

###  <span id="guild-soundboard-sound-create">  </span>  GUILD_SOUNDBOARD_SOUND_CREATE 

在一个盾中创建了声板声音。数据为新[声音板声音](/http-api/soundboard/#soundboard-sound-object) object有`guild_id`和`user_id` ,没有`user`.

<a id="guild_soundboard_sound_update"></a>

###  <span id="guild-soundboard-sound-update">  </span>  GUILD_SOUNDBOARD_SOUND_UPDATE 

一个盾形的音板音变了。数据为更新后[声音板声音](/http-api/soundboard/#soundboard-sound-object) object有`guild_id`和`user_id` ,而无`user`.

<a id="guild_soundboard_sound_delete"></a>

###  <span id="guild-soundboard-sound-delete">  </span>  GUILD_SOUNDBOARD_SOUND_DELETE 

一个声音板的声音被从一个盾被删除。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 歌声属于 |
| sound_id | snowflake | 删除的声音 |

<a id="guild_soundboard_sounds_update"></a>

###  <span id="guild-soundboard-sounds-update">  </span>  GUILD_SOUNDBOARD_SOUNDS_UPDATE 

几个盾音板的声音立刻变了。ReOverChat在某盾的[音效限制](/http-api/soundboard/#sound-limits)改变后发送，并给一些声音提供`available`翻转，在音板打开后约30秒后或以[重覆的语音演示](/admin-api/fluxer-voice/#soundboard)的`forced_guild_ids`后再添加出该盾的每个音。只有有声板的盾牌才能获得"Guild"声板事件，因此将此事件作为"盾牌"的声板。更新您存储列表中列出的音效，并保留其它音效。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 声音属于我们 |
| soundboard_sounds | array  [[soundboard sound](/http-api/soundboard/#soundboard-sound-object)   object ] | 改变的声音 |

<a id="soundboard_sounds"></a>

###  <span id="soundboard-sounds">  </span>  SOUNDBOARD_SOUNDS 

对 [请求声音板声音](/gateway/commands/#request-soundboard-sounds) 的回答，您是每个请求的 guild 的成员。`soundboard_sounds` 是一个没有音板的盾为空。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 声音属于我们 |
| soundboard_sounds | array  [[soundboard sound](/http-api/soundboard/#soundboard-sound-object)   object ] | 吉德的每个音板声音 |

<a id="channel_create"></a>

###  <span id="channel-create">  </span>  CHANNEL_CREATE 

一个频道被创建，或者会话第一次可以看到它。负载为[频道对象](/http-api/channels/#channel-object).

<a id="channel_update"></a>

###  <span id="channel-update">  </span>  CHANNEL_UPDATE 

可见频道更改。负载为[频道对象](/http-api/channels/#channel-object).

<a id="channel_update_bulk"></a>

###  <span id="channel-update-bulk">  </span>  CHANNEL_UPDATE_BULK 

有几个频道一次改变，通常在重排中。每次会话只获得它能查看的频道。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 联系频道属于 |
| channels | array  [[channel](/http-api/channels/#channel-object)   object ] | 每个更改的频道 |

<a id="channel_delete"></a>

###  <span id="channel-delete">  </span>  CHANNEL_DELETE 

一个频道被删除，或者会话无法再看到它。负载是[频道对象](/http-api/channels/#channel-object),和以前一样。ReOverChat 为频道的线程发送无[删除子区](/gateway/threads/#thread-delete). 移除每个 `parent_id` 是频道的线程。

<a id="channel_recipient_add"></a>

###  <span id="channel-recipient-add">  </span>  CHANNEL_RECIPIENT_ADD 

一个用户加入了会话所在的组直接消息。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 分组直接消息通道 |
| user | [部分用户](/http-api/users/#partial-user-object)   object | 加入的用户 |

<a id="channel_recipient_remove"></a>

###  <span id="channel-recipient-remove">  </span>  CHANNEL_RECIPIENT_REMOVE 

一个用户留下了会话所在的组直接消息。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 分组直接消息通道 |
| user | [部分用户](/http-api/users/#partial-user-object)   object | 离开的用户 |

<a id="webhooks_update"></a>

###  <span id="webhooks-update">  </span>  WEBHOOKS_UPDATE 

一个盾形频道的webhooks已经改变，包括当一个频道开始或结束时。该事件没有 Webhook 数据。用 [列表频道webhooks](/http-api/webhooks/#list-channel-webhooks) 获取列表。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 频道属于我们 |
| channel_id | snowflake | 改变网络呼声的频道 |

<a id="invite_create"></a>

###  <span id="invite-create">  </span>  INVITE_CREATE 

创建了邀请。负载为[请访问对象](/http-api/invites/#invite-object)及其[请输入元数据](/http-api/invites/#invite-metadata-object). 一个行会邀请会与其频道上`MANAGE_CHANNELS`的会话，一个团体直接消息邀请会前往每个收件人。

<a id="invite_delete"></a>

###  <span id="invite-delete">  </span>  INVITE_DELETE 

一份邀请被删除。与[请创建](#invite-create)相同，

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| code | string | 删除的邀请码 |
| channel_id? | snowflake | 把邀请函指向的频道 |
| guild_id? | snowflake | 被邀请者属于我们，缺席一个团体的直接信息邀请 |

<a id="members-and-moderation"></a>

## 成员和节制

<a id="guild_member_add"></a>

###  <span id="guild-member-add">  </span>  GUILD_MEMBER_ADD 

一个用户加入了一个盾。负载为[成员对象](/http-api/guild-members/#guild-member-object)并加上`guild_id`.

<a id="guild_member_update"></a>

###  <span id="guild-member-update">  </span>  GUILD_MEMBER_UPDATE 

一个成员或其公众形象发生了变化。负载为[成员对象](/http-api/guild-members/#guild-member-object)并加上`guild_id`.

<a id="guild_member_remove"></a>

###  <span id="guild-member-remove">  </span>  GUILD_MEMBER_REMOVE 

用户不再是盾的成员。ReOverChat还为他们所加入的每个线程发送了[子区成员更新](/gateway/threads/#thread-members-update).

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 将左侧的用户绑定 |
| user | object | 用户，仅使用 `id` |

<a id="guild_members_chunk"></a>

###  <span id="guild-members-chunk">  </span>  GUILD_MEMBERS_CHUNK 

对[请求会员](/gateway/commands/#request-guild-members)的回答。与无人匹配的请求仍然得到一个块与空的`members`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 成员属于 |
| members | array  [[guild member](/http-api/guild-members/#guild-member-object)   object ] | 最多1 000名成员 |
| chunk_index | integer | 此块的零基索引 |
| chunk_count | integer | 本答复的块总数 |
| presences? | array  [[presence object](#presence-object) ] | 当请求设置为 `presences` 时可见存在 |
| nonce? | string | 请求是非斯，当它要求一个盾 |

<a id="guild_member_list_update"></a>

###  <span id="guild-member-list-update">  </span>  GUILD_MEMBER_LIST_UPDATE 

成员列表中包含与 [懒惰请求](/gateway/commands/#lazy-request) 订阅的会话已更改，活动会重新发送订阅范围。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 联系到名单属于 |
| id | string | 列出标识符，即频道 ID |
| channel_id | snowflake | 频道列表所属，与 `id` 相同 |
| member_count | integer | 名单中的成员总数 |
| online_count | integer | 名单中的在线成员 |
| groups | array  [[member list group object](#member-list-group-object) ] | 按列表顺序排列的组头 |
| ops | array  [[member list operation object](#member-list-operation-object) ] | 拟应用的业务 |

<a id="member-list-group-object"></a>

#### 成员列表组 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 一个被升起的角色 ID , `online` 或 `offline` |
| count | integer | 小组成员 |

被抱住的角色先来后去`online`. 空出团体被排除在外，而`offline`团体及其成员在拥有1000多名成员时，也遭到忽略。

<a id="member-list-operation-object"></a>

#### 成员列表操作 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| op | string | 操作类型，总是`SYNC` |
| range | array [ integer ] | 包含 `[start, end]` 范围 |
| items | array  [[member list item object](#member-list-item-object) ] | 区域替换项目 |

<a id="member-list-item-object"></a>

#### 成员名单项目object

每个项目都有一个字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| group? | [成员列表组对象](#member-list-group-object) | 一个列表位置的组头 |
| 成员？<sup> 1 个</sup> | [盾成员](/http-api/guild-members/#guild-member-object)   object | 名单成员 |

<sup> 1 </sup> 带有`presence`字段，当成员不明显在线时为`{"status": "offline", "mobile": false, "afk": false}`

<a id="guild_audit_log_entry_create"></a>

###  <span id="guild-audit-log-entry-create">  </span>  GUILD_AUDIT_LOG_ENTRY_CREATE 

已写出审计记录条目。每与`VIEW_AUDIT_LOG`的会话都会得到。负载为[审计记录条目](/http-api/guild-audit-logs/#guild-audit-log-entry-object)并加有`guild_id`并被从`changes`中遗漏出的任何`ip`条目。将缺失的`options`或`changes`视为空。

<a id="guild_ban_add"></a>

###  <span id="guild-ban-add">  </span>  GUILD_BAN_ADD 

一个用户被禁止。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 将禁忌设定在 |
| user | object | 禁用用户，仅使用 `id` |

<a id="guild_ban_remove"></a>

###  <span id="guild-ban-remove">  </span>  GUILD_BAN_REMOVE 

一项禁令被取消了。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 禁忌被取消 |
| user | object | 未禁用用户，只使用 `id` |

<a id="presence_update"></a>

###  <span id="presence-update">  </span>  PRESENCE_UPDATE 

可见的存在发生了变化。负载为[存在对象](#presence-object). 您可以得到 [存在](/gateway/event-filtering/#presence-subscriptions) 给朋友，组直接信件收件人和您在 `members` 中列出的 guild 成员。

<a id="presence-object"></a>

#### 出席情况

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user | [部分用户](/http-api/users/#partial-user-object)   object | 显示的用户属于 |
| status | string | `online` , `idle` , `dnd` 或 `offline` |
| mobile | boolean | `status`是否为`online`,用户在线会话之一是否为可移动 |
| afk | boolean | 用户的会话是否都离去，当`mobile`属实时总是虚假 |
| custom_status | ? [自定义状态对象](#custom-status-object) | 用户的自定义状态，null 当 `offline` |
| guild_id? | snowflake | 联系到这里 |

`status`是任何活的会话中第一个`dnd`. `online`和`idle`. 隐形用户，或无活会话的用户，显示为`offline`. 失去连接的会话在5秒后停止计数。

<a id="custom-status-object"></a>

#### 自定义状态 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| text | ?string | 自定义状态文本 |
| expires_at | ? ? ? ! ! ! ! ! ! ! ! ! ! ! ! ISO8601 乘以时标 | 习惯状态到期时 |
| emoji_id | ?snowflake | 自定义 emoji ID |
| emoji_name | ?string | Unicode emoji, 或自定义的 emoji 名称 |
| emoji_animated | boolean | 定制的emoji是否为动画 |

<a id="passive_updates"></a>

###  <span id="passive-updates">  </span>  PASSIVE_UPDATES 

当事物改变时，ReOverChat每30秒发送一次，一个超过250名会员的盾，

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 联系更新是有关 |
| channels | 地图 [snowflake., snowflake] | 每个更改的频道新建 `last_message_id` , 会话可以查看 |
| voice_states? | array  [[voice state object](#voice-state-object) ] | 更改了语音状态，给离开的人带了 null `channel_id` |
| stage_counts? | array  [[stage count object](#stage-count-object) ] | 更改会话可查看的舞台频道的计数 |

<a id="messages-and-reactions"></a>

## 信息和回应

<a id="message_create"></a>

###  <span id="message-create">  </span>  MESSAGE_CREATE 

创建了一条消息。负载是[信件对象](/http-api/messages/#message-object)并加上了这些场。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_type | integer | 消息频道的[频道类型](/http-api/channels/#channel-types) |
| nicks? | 地图 [snowflake., string] | 当组有直接消息昵称时 |
| mention_here? | boolean | 当信件在此提及时 `true` |
| guild_id? | snowflake | 频道属于我们 |
| member? | [盾成员](/http-api/guild-members/#guild-member-object)   object | 作者的会员object没有`user`,在一个盾道上。 |

一个[已发布消息](/http-api/messages/#crosspost-message)也作为Message Create在之后的每个频道中到达，并有`IS_CROSSPOST`旗。

<a id="message_update"></a>

###  <span id="message-update">  </span>  MESSAGE_UPDATE 

一个消息改变了。负载是完整的[信件对象](/http-api/messages/#message-object),在一吉德通道中，`guild_id`和`member`如同[信件创建](#message-create). 会话需要`READ_MESSAGE_HISTORY`,除非消息比行长消息的历史断接要新。

<a id="message_delete"></a>

###  <span id="message-delete">  </span>  MESSAGE_DELETE 

一条信息被删除。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | snowflake | 删除的消息 |
| channel_id | snowflake | 频道消息在 |
| 内容？<sup> 1 个</sup> | ?string | 信件的内容在删除之前 |
| author_id ? <sup> 2 </sup> | snowflake | 写信件的账户 |
| guild_id? | snowflake | 频道属于我们 |
| member? | [盾成员](/http-api/guild-members/#guild-member-object)   object | 提交人的委员object没有`user`,当时提交人仍然是委员 |

<sup> 1 </sup> 当一个实例管理员或 ReOverChat 本身删除信件时缺席

<sup> 2 </sup> 当一个实例管理员或 ReOverChat 本身删除信件时缺席，除非 ReOverChat 删除账户信件时

<a id="message_delete_bulk"></a>

###  <span id="message-delete-bulk">  </span>  MESSAGE_DELETE_BULK 

一个频道的多条消息被一并删除。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| ids | array [ snowflake ] | 已删除的信件 |
| channel_id | snowflake | 频道中的信息 |
| guild_id? | snowflake | 频道属于我们 |

<a id="message_ack"></a>

###  <span id="message-ack">  </span>  MESSAGE_ACK 

当前用户的读取状态在一个频道中向前移动，通常是从他们的另一会话中前进。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 读取状态移动的频道 |
| message_id | snowflake | 信件读取状态现在指向 |
| mention_count | integer | 频道的剩余引用数 |
| manual? | boolean | 用户是否用手标出 |
| version? | string | 读取状态版本为 decimal string |
| flags? | integer | [读取州旗](/http-api/read-states/#read-state-flags) ,用于线程、论坛或媒体频道 |

<a id="message_reaction_add"></a>

###  <span id="message-reaction-add">  </span>  MESSAGE_REACTION_ADD 

用户对消息的回应。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user_id | snowflake | 回应的用户 |
| channel_id | snowflake | 频道消息在 |
| message_id | snowflake | 被回应到的信件 |
| emoji | [回应emoji对象](#reaction-emoji-object) | 爱莫吉 |
| guild_id? | snowflake | 频道属于我们 |
| member? | [盾成员](/http-api/guild-members/#guild-member-object)   object | 回应用户成员 object , 在一个行道中 |
| session_id? | string | 以私人频道提出要求的会议 |

<a id="reaction-emoji-object"></a>

#### 回应emoji object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| name | string | Unicode emoji, 或自定义的 emoji 名称 |
| id? | snowflake | 自定义 emoji ID , Unicode emoji 缺席 |
| 动画？<sup> 1 个</sup> | boolean | 定制的emoji是否为动画 |

<sup> 1 </sup> 只在第一个回应上与消息上的emoji相接，而缺一的`animated` 并不意味着`false` .

<a id="message_reaction_add_many"></a>

###  <span id="message-reaction-add-many">  </span>  MESSAGE_REACTION_ADD_MANY 

与`DEBOUNCE_MESSAGE_REACTIONS` [会话旗](/gateway/commands/#session-flags) 的届会，会议收到的回应，分组650多毫秒。每个窗口只保留了最新的512个回应，并放下了更古老的回应。每个活动包含一个信息。只有一个回应在窗口中的信息得到[信件回应添加](#message-reaction-add).

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 频道消息在 |
| message_id | snowflake | 被回应到的信件 |
| guild_id? | snowflake | 频道属于我们 |
| reactions | array  [[reaction addition object](#reaction-addition-object) ] | 回应，最古老的第一 |

<a id="reaction-addition-object"></a>

#### 回应添加 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user_id | snowflake | 回应的用户 |
| emoji | [回应emoji对象](#reaction-emoji-object) | 爱莫吉 |
| member? | [盾成员](/http-api/guild-members/#guild-member-object)   object | 回应用户成员 object , 在一个行道中 |

<a id="message_reaction_remove"></a>

###  <span id="message-reaction-remove">  </span>  MESSAGE_REACTION_REMOVE 

一个用户的回应被移除了。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user_id | snowflake | 回应被移除的用户 |
| channel_id | snowflake | 频道消息在 |
| message_id | snowflake | 消息，回应在 |
| emoji | [回应emoji对象](#reaction-emoji-object) | 爱莫吉 |
| guild_id? | snowflake | 频道属于我们 |
| member? | [盾成员](/http-api/guild-members/#guild-member-object)   object | 用户成员 object , 在一个行道 |
| session_id? | string | 以私人频道提出要求的会议 |

<a id="message_reaction_remove_all"></a>

###  <span id="message-reaction-remove-all">  </span>  MESSAGE_REACTION_REMOVE_ALL 

一个消息上的每一回回应都被删除了。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 频道消息在 |
| message_id | snowflake | 处理完毕的信息 |
| guild_id? | snowflake | 频道属于我们 |

<a id="message_reaction_remove_emoji"></a>

###  <span id="message-reaction-remove-emoji">  </span>  MESSAGE_REACTION_REMOVE_EMOJI 

与一个emoji的每一个回应都被从一个消息中移除。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 频道消息在 |
| message_id | snowflake | 回应在留言上 |
| emoji | [回应emoji对象](#reaction-emoji-object) | 被移除回应的爱莫吉 |
| guild_id? | snowflake | 频道属于我们 |

<a id="message_poll_vote_add"></a>

###  <span id="message-poll-vote-add">  </span>  MESSAGE_POLL_VOTE_ADD 

一个用户投票支持[民意调查](/http-api/polls/)答案。ReOverChat为每个改变的答案发送一个事件。在[大圆盾](/gateway/event-filtering/#active-and-passive-guilds)中，Gateway可以举办最多一秒钟的投票活动，当两者在同一窗口中时，会放弃一次投票并删除。与`DEBOUNCE_MESSAGE_REACTIONS` [会话旗](/gateway/commands/#session-flags)的会话，

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user_id? | snowflake | 投票、在 [匿名民意调查](/http-api/polls/#anonymous-polls) 上被忽略和数被隐藏的用户 |
| channel_id | snowflake | 频道消息在 |
| message_id | snowflake | 与民意调查相关的信息 |
| answer_id? | integer | 投票的答案，在数数被隐藏时被忽略 |
| guild_id? | snowflake | 频道属于我们 |
| session_id? | string | 以私人频道提出要求的会议。在匿名投票中被抛出而那些罪名却被隐藏 |

此次活动在[成果可见度](/http-api/polls/#results-visibility)不是`ALWAYS`的民意调查中，

<a id="message_poll_vote_remove"></a>

###  <span id="message-poll-vote-remove">  </span>  MESSAGE_POLL_VOTE_REMOVE 

一个用户从民意调查的答案中删除了投票。球场与[邮件投出票数添加](#message-poll-vote-add)相同。

<a id="message_poll_vote_add_many"></a>

###  <span id="message-poll-vote-add-many">  </span>  MESSAGE_POLL_VOTE_ADD_MANY 

投票以一列大盾举行，每一场活动都是为了一个信息。在窗口中只有一票的讯息获得[邮件投出票数添加](#message-poll-vote-add).

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 频道消息在 |
| message_id | snowflake | 与民意调查相关的信息 |
| guild_id? | snowflake | 频道属于我们 |
| votes | array  [[poll vote object](#poll-vote-object) ] | 选票，最老的第一 |

<a id="poll-vote-object"></a>

#### 投票票数 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user_id? | snowflake | 投票、在 [匿名民意调查](/http-api/polls/#anonymous-polls) 上被忽略和数被隐藏的用户 |
| answer_id? | integer | 答案，在数数被隐藏时被忽略 |

<a id="message_poll_vote_remove_many"></a>

###  <span id="message-poll-vote-remove-many">  </span>  MESSAGE_POLL_VOTE_REMOVE_MANY 

以同样方式取消一并持有的选票。字段与[信件投出票后添加许多](#message-poll-vote-add-many)相同，只有一票被删除的讯息在窗口获得[信件投票删除](#message-poll-vote-remove).

<a id="message_poll_own_votes_update"></a>

###  <span id="message-poll-own-votes-update">  </span>  MESSAGE_POLL_OWN_VOTES_UPDATE 

你对[匿名民意调查](/http-api/polls/#anonymous-polls)的投票或对[成果可见度](/http-api/polls/#results-visibility)不是`ALWAYS`的民意调查的投票都改变了每届选民都会得到它与投票活动，以任一顺序，它不会改变任何计数。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 频道消息在 |
| message_id | snowflake | 与民意调查相关的信息 |
| answer_ids | array [ integer ] | 你现在投的每个答覆，空的当你没有选票 |
| guild_id? | snowflake | 频道属于我们 |

<a id="typing_start"></a>

###  <span id="typing-start">  </span>  TYPING_START 

一个用户开始打字。[懒惰请求](/gateway/commands/#lazy-request) `typing` 的值，用于 guild 决定哪个会话得到它，而没有一个它遵循 [活动状态](/gateway/event-filtering/#active-and-passive-guilds)。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 频道用户正在输入 |
| user_id | snowflake | 开始打字的用户 |
| timestamp | integer | 输入开始时解开九秒 |
| guild_id? | snowflake | 频道属于我们 |
| member? | [盾成员](/http-api/guild-members/#guild-member-object)   object | 输入用户成员 object , 在一个 guild 频道 |

<a id="channel_pins_update"></a>

###  <span id="channel-pins-update">  </span>  CHANNEL_PINS_UPDATE 

一个频道最近的收视时间变了

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 换了针的频道 |
| last_pin_timestamp | ? ? ? ! ! ! ! ! ! ! ! ! ! ! ! ISO8601 乘以时标 | 最新针头的时间，null, 当没有钉住时 |
| guild_id? | snowflake | 频道属于我们 |

<a id="channel_pins_ack"></a>

###  <span id="channel-pins-ack">  </span>  CHANNEL_PINS_ACK 

目前用户在可见的频道的针上打上标记。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 被确认的频道 |
| timestamp | ISO8601 乘以时标 | 记录的确认时间 |

<a id="voice-and-calls"></a>

## 语音和电话

<a id="voice_state_update"></a>

###  <span id="voice-state-update">  </span>  VOICE_STATE_UPDATE 

一个参与者的语音状态发生了变化。负载为[语音状态对象](#voice-state-object) ,而null `channel_id` 表示它们已经离开。

<a id="voice-state-object"></a>

#### 语音状态 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | ?snowflake | 语音频道是属于的，null 在电话中 |
| channel_id | ?snowflake | 语音频道，null 当参与者离开时 |
| user_id | ?snowflake | 参加者 |
| connection_id | ?string | 语音连接ID |
| session_id | ?string | 拥有连接的网关会话 |
| member | ? [盾成员](/http-api/guild-members/#guild-member-object)   object | 参与者的会员object. |
| mute | boolean | 主持人是否使参与者变音 |
| deaf | boolean | 主持人是否使参与者耳聋 |
| self_mute | boolean | 本地麦克风哑声 |
| self_deaf | boolean | 本地输出聋哑 |
| self_video | boolean | 参与者是否发送相机视频 |
| self_stream  <sup> 1 </sup> | boolean | 连接是否共享屏幕 |
| is_mobile | boolean | 参与者是否在移动应用程序上 |
| suppress | boolean | 参与者是否被压制，在舞台频道中表示[在观众中](/http-api/guild-voice-states/#stage-roles) |
| request_to_speak_timestamp | ? ? ? ! ! ! ! ! ! ! ! ! ! ! ! ISO8601 乘以时标 | 当参与者举起一只手或被邀请在舞台频道发言时，null别处 |
| viewer_stream_keys | array [ string ] | 流出此连接正在监视 |
| e2ee_capable | boolean | 参与者的应用程序是否支持加密调用媒体 |
| p2p | boolean | 此连接是否发送媒体 [对等者](#peer-to-peer-voice) |
| fluxer_voice? | boolean | 仅在连接在[ReOverChat 语音服务器](#fluxer-voice)上的房间时， |
| version | integer | 此参与者语音状态的版本，它只会上升 |

<sup> 1 </sup> 当参与者缺少 `STREAM` 时，总是在 guild 语音频道中作假

<a id="voice_server_update"></a>

###  <span id="voice-server-update">  </span>  VOICE_SERVER_UPDATE 

会议获得语音赠款，只发给要求的会议。LiveKit赠款和ReOverChat语音服务器赠款有`token`和`endpoint`。对等赠款有`p2p: true`和`ice_servers`,你也有[通过 WebRTC 连接到每个端点](#peer-to-peer-voice)。[连接到 LiveKit](/voice/) 拥有LiveKit的赠款。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| 标志？<sup> 1 个</sup> | string | LiveKit 访问令牌，或 ReOverChat 语音服务器连接令牌 |
| 端点？<sup> 1 个</sup> | ?string | LiveKit `ws://` 或 `wss://` URL 或 ReOverChat 语音服务器 `ws://` 或 `wss://` 信号 URL . 当服务器消失时，在 ReOverChat 语音服务器上取消 |
| p2p(英语：<sup> 2 </sup> 时间轴： | boolean | 常在时为 `true` |
| ice_servers ? <sup> 2 </sup> | array  [[ICE server object](#ice-server-object) ] | 对等连接的STUN服务器，当实例无时为空 |
| connection_id | string | 捐赠的语音连接 |
| channel_id | snowflake | 补助金的频道 |
| guild_id? | ?snowflake | 频道所属的盾。无法拨打 LiveKit 或对等者赠款，null 无法拨打 ReOverChat 语音服务器赠款 |
| e2ee_键？<sup> 3个</sup> 时间轴： | string | 由服务器发布的频道呼叫媒体房间密钥 |
| 房间？<sup> 4 </sup> 时间轴： | string | 给LiveKit房间的补助金 |
| 硬吗？<sup> 4 </sup> 时间轴： | ?integer | 舞台上的观众室号，为正房的null |
| fluxer_voice ? <sup> 5 </sup> | boolean | 常在时为 `true` |
| region_id ? <sup> 5 </sup> | string | ReOverChat 语音服务器的语音区域，赠款用于 |
| native_desktop ? <sup> 6 </sup> | boolean | 常在时为 `true` |

使用 LiveKit 或 ReOverChat 语音服务器的 <sup> 1 </sup>

对等补助金

<sup> 3 </sup> On a LiveKit Grant for a channel 有加密呼叫媒体的频道。服务器创建此密钥

<sup> 4 </sup> 用于吉德语音或舞台频道的 LiveKit 赠款

<sup> 5 </sup> On a ReOverChat语音服务器授权，该授权也为ReOverChat语音服务器提供`token`和`endpoint`,从未提供`p2p` ,`ice_servers`或`e2ee_key`.

<sup> 6 </sup> 在 ReOverChat 语音服务器上授权使用，只有当 ReOverChat 允许此连接的桌面应用使用其内置语音引擎时才会使用

新的补助金是在连接打开、移动到另一个频道或改变区域时，以及当成员成为演讲人或移动到观众时，在舞台频道中。一个连接的LiveKit赠款，拥有对等对等的赠款，意味着电话切换到LiveKit. 关闭您的对等连接，并与新赠款连接。

专注：专注：专注：

在频道或呼叫ReOverChat语音服务器中，您自己的语音状态在获得赠款前以VOICE_STATE_UPDATE的形式到达。能够看到频道的其他会话，在那一刻都会得到相同的语音状态，除了在舞台频道，其他人在连接后会看到。如果加入在完成之前就放弃了，语音状态再次以null `channel_id`来到。拥有null `endpoint`的赠款意味着您连接的 ReOverChat 语音服务器已消失。与它断开连接，等待下一个赠款，然后再连接。在舞台频道中，只开始接收，除非您自己的语音状态是扬声器(`suppress` false and no `request_to_speak_timestamp`.

<a id="ice-server-object"></a>

#### ICE 服务器 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| urls | array [ string ] | 一个服务器的 `stun:` URL |

ReOverChat从未给出TURN服务器。无法直接连接到彼此的同伴不能互相调用。

<a id="peer-to-peer-voice"></a>

#### 对等声音

当每个语音状态都有`p2p: true`时，一个语音频道或呼叫是对等的。然后每对连接都有自己的WebRTC对等连接，没有媒体通过LiveKit. 同行交换会话描述和ICE 具有[语音信号](/gateway/commands/#voice-signal)命令的候选人。

ReOverChat从频道状态和[语音状态更新](/gateway/commands/#voice-state-update)命令中的`p2p`值决定每个加入。一个机器人总是算不上是发送了`p2p: true`.

| 频道或电话 | 命令发送了 `p2p: true` | 任何其他`p2p`值 |
| --- | --- | --- |
| 参与者上限以下的对等者 | 对等者加入<sup> 1 </sup> | 拒绝使用`VOICE_P2P_CONSENT_REQUIRED` |
| 参与者上限对等 | 拒绝使用`VOICE_CHANNEL_FULL` | 拒绝使用`VOICE_P2P_CONSENT_REQUIRED` |
| 空 | 当 ReOverChat 下降时，同伴对同伴加入，或是 LiveKit 加入 | 加入 LiveKit 游戏 |
| 其他各州 | 加入 LiveKit 游戏 | 加入 LiveKit 游戏 |

<sup> 1 </sup> 拒绝使用 `VOICE_P2P_UNAVAILABLE` 当 ReOverChat 拒绝此加盟的对等对等

一个 LiveKit 加入到这个表格中跟随 [重播语音](#fluxer-voice) , 转而出现在已经存在于 ReOverChat 语音服务器上的一个房间，以及一个空频道或呼叫中，ReOverChat 将从 ReOverChat 语音服务器上开始。那儿有ReOverChat的声音加入或拒绝。

拒绝以[网关出错](/gateway/opcodes-and-close-codes/#gateway-error)的形式出现，不会改变任何东西。在`VOICE_P2P_CONSENT_REQUIRED`上，如果用户同意，请询问用户，并再次与`p2p: true`发送加入。参与者上限为`max_participants` 从[对等语音配置](/admin-api/instance/#peer-to-peer-voice-configuration-object),数字从2到4.

一个对等语音通道或呼叫开关只当参与者为自己的连接发送`p2p: false`,或通过[修改呼叫区域](/http-api/calls/#modify-call-region)或[修改频道](/http-api/channels/#modify-channel)来改变区域时，才能向LiveKit发送。它一直留在LiveKit上直到空出。一个有 `rtc_p2p` 设置的盾形语音频道从不开关。

`FLUXER_VOICE`的特性和ReOverChat的收录从未将`rtc_p2p`频道移动到ReOverChat语音服务器。一个要求启动对等对等的呼叫只有在实例设置 `fluxer_voice.scope_p2p` 属实且注册选中时，才会在 ReOverChat 语音服务器上启动。当ReOverChat 语音服务器无法接听该呼叫时，它开始对等对等。转换为标准调用的一个对等调用到LiveKit.

<a id="reoverchat-voice"></a>

#### 重播语音

一个语音频道或呼叫是在[ReOverChat 语音服务器](/voice/#fluxer-voice)上，当它每个语音状态都有`fluxer_voice: true`. 连接到ReOverChat语音服务器是一个独立的WebSocket,没有媒体通过LiveKit.

ReOverChat 处理每个加盟，基于频道状态和[语音状态更新](/gateway/commands/#voice-state-update)命令中的`fluxer_voice`值。

| 频道或电话 | 命令发送了 `fluxer_voice: true` | 任何其他`fluxer_voice`值 |
| --- | --- | --- |
| 在 ReOverChat 语音服务器上 | ReOverChat 语音加入 <sup> 1 </sup> | 拒绝使用`VOICE_E2EE_REQUIRED` |
| 空出，以 `FLUXER_VOICE` 或 guild ReOverChat 的入读量选择 <sup> 2 </sup> | ReOverChat 语音加入 <sup> 1 </sup> | 拒绝使用`VOICE_E2EE_REQUIRED` |
| 空的，在ReOverChat的电话或频道中为其成员选择的注册人数 <sup> 2 </sup> | ReOverChat 语音加入 <sup> 1 </sup> | LiveKit 或同行加入 |
| 空的，其他的都一样 | LiveKit 或同行加入 | LiveKit 或同行加入 |
| 在 LiveKit 上或对等端 | LiveKit 或同行加入 | LiveKit 或同行加入 |

<sup> 1 </sup> 拒绝使用 `VOICE_ENGINE_UNAVAILABLE` 当没有 ReOverChat 语音服务器可以带入加盟时，或者当房间满了时与 `VOICE_CHANNEL_FULL` 拒绝使用 `VOICE_ENGINE_UNAVAILABLE`

<sup> 2 </sup> 仅当实例设置 `fluxer_voice.enabled` 是真实的。 否则，每一起案子的合唱都跟随一行

拒绝以[网关出错](/gateway/opcodes-and-close-codes/#gateway-error)的形式到达，不会改变任何东西。ReOverChat语音服务器上的一个房间从不切换到LiveKit,而LiveKit上的一个房间从不切换到ReOverChat语音服务器。一个拥有`rtc_p2p`的频道从不从"ReOverChat"语音服务器上开始。一个空频道或呼叫，ReOverChat可以启动对等对等的`p2p: true`命令在ReOverChat语音服务器上启动，只有当设置`fluxer_voice.scope_p2p`的实例是真实的，注册者选中它。

<a id="voice_signal"></a>

###  <span id="voice-signal">  </span>  VOICE_SIGNAL 

[对等者](#peer-to-peer-voice)呼叫中的另一个连接向此会话发送了带有[语音信号](/gateway/commands/#voice-signal)命令的信号信息。只有拥有目标连接的会话才能收到。忽略一个已经不在您名册上的 `from` 的信号。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id? | snowflake | 频道所属的盾牌，没有通话 |
| channel_id | snowflake | 语音频道或呼叫频道 |
| from | string | 发送者的 `connection_id` |
| user_id | snowflake | 拥有发送连接的用户 |
| data | object | 信箱发送的信号 |

```json
{
  "guild_id": "1189375200000092608",
  "channel_id": "1189375200000092610",
  "from": "9a41d07c5be2f318",
  "user_id": "1189375200000092700",
  "data": {
    "type": "answer",
    "sdp": "v=0..."
  }
}
```

<a id="entrance_sound_play"></a>

###  <span id="entrance-sound-play">  </span>  ENTRANCE_SOUND_PLAY 

一位参与者在他们所在的语音频道播放了他们的入场声。频道里有语音状态的其他人都会收到。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user_id | snowflake | 声音演奏的参与者 |
| channel_id | snowflake | 语音频道 |
| guild_id | ?snowflake | 联系频道所属的，null 一个电话 |
| sound_id | snowflake | 入门声音 |
| hash | string | 声音文件的内容散列 |
| url | string | 获取声音的 URL |
| duration_ms | integer | 声音持续时间( 毫秒) |
| content_type | string | 声音文件的MIME类型 |

<a id="voice_channel_effect_send"></a>

###  <span id="voice-channel-effect-send">  </span>  VOICE_CHANNEL_EFFECT_SEND 

仅在每个连接都在ReOverChat语音服务器上的呼叫中发送，而声音板则通过[重覆的语音演示](/admin-api/fluxer-voice/#soundboard) 打开。有人在您连接的语音频道中用[发送音板声音](/http-api/soundboard/#send-soundboard-sound)或[发送自定义调用声音](/http-api/soundboard/#send-custom-call-sound)播放了声音。频道里每个有语音状态的人都收到，包括发送者。从 `/soundboard-sounds/{sound_id}` 的 Media 代理服务器取取出剪辑并在当地播放，除非你聋了。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 语音频道，效果已发送到 |
| guild_id | ?snowflake | 联系频道所属的，null 一个电话 |
| user_id | snowflake | 发送效果的用户 |
| animation_type | ?integer | 动画类型，0 为`PREMIUM` 或 1 为 `BASIC` , null 为一个音板声音 |
| animation_id | integer | 动画中的ID (0-20) |
| emoji | * 部分[爱莫吉](/http-api/guild-emojis/#guild-emoji-object) object 时间 | 声音的emoji有`id` , `name` 和 `animated` , 或 null . |
| sound_id | snowflake | 音板声音 |
| sound_volume | float | 音量，从 0 到 1 |

<a id="voice_join_queued"></a>

###  <span id="voice-join-queued">  </span>  VOICE_JOIN_QUEUED 

因为许多人都加入，只有发送它的会话才收到这个。用户现在在该阶段有排行位置，`retry_after_ms`随该地生长。在`retry_after_ms`后再次发送同一种加入，随机延迟可达250毫秒。一旦轮到及时发送的加入，或用更短的等待时间再次得到这个事件，这个地方保存了30秒超过`retry_after_ms`, 所以一个用户放弃它。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 舞台属于 |
| channel_id | snowflake | 舞台频道 |
| retry_after_ms | integer | 毫秒后再发送加盟 |

<a id="stream_create"></a>

###  <span id="stream-create">  </span>  STREAM_CREATE 

发送到开始或开始观看 [继续直播](/gateway/commands/#go-live-streams) 的会话。负载是一流object.

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| stream_key | string | 流键 |
| rtc_server_id  <sup> 1 </sup> | snowflake | 一个ID用于流媒体连接，每个浏览器都一样 |
| rtc_channel_id  <sup> 1 </sup> | snowflake | 溪流的语音频道或呼叫 |
| region | string | 溪流的语音区域 |
| viewer_ids | array [ snowflake ] | 用户观看溪流 |
| paused | boolean | 所有者是否暂停了溪流 |

仅在流中创建 <sup> 1 </sup>

<a id="stream_server_update"></a>

###  <span id="stream-server-update">  </span>  STREAM_SERVER_UPDATE 

流的语音服务器，发送于 Stream Create 之后，并发送于 [流线平](/gateway/commands/#stream-ping) 之后。`null`的`endpoint`表示服务器已消失。从流中断开，一旦语音连接有新服务器，就会发送流平。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| token | string | 串流连接符号，以 `null` 结尾为空 |
| stream_key | string | 流键 |
| guild_id | ?snowflake | 吉德，`null` 一个电话 |
| endpoint | ?string | 语音服务器 |

<a id="stream_update"></a>

###  <span id="stream-update">  </span>  STREAM_UPDATE 

一溪取景者或作停相而变。寄给所有者和已经观看的观众。负载是没有`rtc_server_id`和`rtc_channel_id`的溪流object.

<a id="stream_delete"></a>

###  <span id="stream-delete">  </span>  STREAM_DELETE 

一条溪流为你结束了，或者一条溪流命令被拒绝。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| stream_key | string | 流键 |
| reason | string | 为什么流结束 |
| unavailable? | boolean | 当语音服务器或Gateway断绝时，`true` |
| 原因 | 含义 |
| --- | --- |
| `user_requested` | 你结束了你的溪流或停止观看 |
| `stream_ended` | 主人结束了溪流或离开频道，或者你离开了频道 |
| `stream_full` | 溪流没有其他观众的空间 |
| `unauthorized` | 你不能开始或看这条溪流 |
| `safety_guild_rate_limited` | 盾限制流流 |
| `parse_failed` | 无法读取流密钥或命令 |
| `invalid_channel` | 频道不符合溪流类型 |

<a id="stage_instance_create"></a>

###  <span id="stage-instance-create">  </span>  STAGE_INSTANCE_CREATE 

一个舞台开始直播。负载为[阶段实例对象](/http-api/stage-instances/#stage-instance-object). 能够查看频道并有`STAGE_CHANNELS` [会话旗](/gateway/commands/#session-flags)的会话，和 bots, 接收它，阶段实例更新和阶段实例删除也是如此。

<a id="stage_instance_update"></a>

###  <span id="stage-instance-update">  </span>  STAGE_INSTANCE_UPDATE 

现场舞台变了负载为[阶段实例对象](/http-api/stage-instances/#stage-instance-object).

<a id="stage_instance_delete"></a>

###  <span id="stage-instance-delete">  </span>  STAGE_INSTANCE_DELETE 

一个阶段结束了。负载是[阶段实例对象](/http-api/stage-instances/#stage-instance-object),和以前一样。当舞台频道被删除时，它出现在[频道删除](#channel-delete).

<a id="stage_counts_update"></a>

###  <span id="stage-counts-update">  </span>  STAGE_COUNTS_UPDATE 

舞台频道的计数改变。舞台频道在有现场舞台或观众时，都算数，所以也算一个尚未开始的舞台。活动会话可以查看频道并让`STAGE_CHANNELS`旗最多每2秒收到一次，或者每10秒以[大圆盾](/gateway/event-filtering/#active-and-passive-guilds)得到一次，并且只有在一个值被改变时才会收到。被动会话得到[被动更新](#passive-updates)中的计数。负载为[阶段计数对象](#stage-count-object)并添加了`guild_id`.

<a id="stage-count-object"></a>

#### 阶段数 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 舞台频道 |
| listener_count | integer | 听众 |
| speaker_count | integer | 发言者 |
| request_count | integer | 观众举起手来 |
| video_enabled | boolean | 演讲者是否可以分享视频，这在舞台上参与者多于荷兰盾的`max_stage_video_channel_users`的同时是虚假的 |

每个计数都是准确的，`video_enabled`使用准确的参与者计数。

<a id="stage_voice_states_sync"></a>

###  <span id="stage-voice-states-sync">  </span>  STAGE_VOICE_STATES_SYNC 

一个会话的舞台的声音状态，一个会话在它开始用`stage_watch`在[懒惰请求](/gateway/commands/#guild-subscription-object)观看一个舞台或者加入它不观看的舞台的观众时接收到它，在它停止观看或离开时用空的`voice_states`接收。以 `voice_states` 替换频道的每个语音状态，

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 舞台属于 |
| channel_id | snowflake | 舞台频道 |
| voice_states | array  [[voice state](#voice-state-object)   object ] | 发言者和舞台主持人由手举起或公开邀请的成员们发言。 |

<a id="stage_audience_list_update"></a>

###  <span id="stage-audience-list-update">  </span>  STAGE_AUDIENCE_LIST_UPDATE 

与[懒惰请求](/gateway/commands/#guild-subscription-object)的`stage_audience`共通的会场的观众列表有所改变。ReOverChat 一旦会话订阅到一个窗口，就发送第一个，以后的会话最多每秒发送一次。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 舞台属于 |
| channel_id | snowflake | 舞台频道 |
| count | integer | 听众 |
| ops | array  [[stage audience list operation object](#stage-audience-list-operation-object) ] | 按先后顺序适用的业务 |

名单在观众中先有舞台主持人，再举起手来邀请最年长者出道，再由其他人按他们加入的顺序进行。以手相提并论者，其手相提并论。

<a id="stage-audience-list-operation-object"></a>

#### 舞台观众列表操作 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| op | string | 总是`SYNC` |
| range | array [ integer ] | 包含的 `[start, end]` 范围 |
| items | array  [[stage audience list item object](#stage-audience-list-item-object) ] | 范围项目，少于列表中短时的幅度 |

<a id="stage-audience-list-item-object"></a>

#### 舞台观众列表项目 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user_id | snowflake | 观众成员 |
| connection_id | string | 成员的声音连接 |
| suppress | boolean | `false`,而成员有公开的演讲邀请，如[阶段角色](/http-api/guild-voice-states/#stage-roles) |
| request_to_speak_timestamp? | ISO8601 乘以时标 | 当该成员举起一只手或被邀请时，另当别论 |
| moderator? | boolean | `true` 表示[舞台主持人](/http-api/stage-instances/#stage-moderators) , 省略其他 |
| user | object | `username`.,`discriminator`.,`global_name`.,`avatar`.,`avatar_color`.,`bot`.和`flags`. [部分用户](/http-api/users/#partial-user-object).的球场，每场被被放出是null.,0或假。成员没有被缓存的时候是空的 |
| nick? | string | 成员在荷兰盾的外号 |
| avatar? | string | 成员汉字 |

<a id="call_create"></a>

###  <span id="call-create">  </span>  CALL_CREATE 

一个电话是从一个私人频道开始的，或者在[准备](#ready)或一个已丢失的连接后得知一个活动频道的会话。频道的每个接收者都会收到，[调用更新](#call-update)和[调用删除](#call-delete)也一样。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 联系电话在 |
| message_id | snowflake | 启动呼叫的呼叫信息 |
| region | ?string | 呼叫的语音区域，null 直至选择一个 |
| ringing | array [ snowflake ] | 正在运行的收件人 |
| voice_states | array  [[voice state object](#voice-state-object) ] | 与会者 |
| 收件人吗？<sup> 1 个</sup> | array [ snowflake ] | 频道的每个收听者 |
| created_at ? <sup> 1 </sup> | integer | 呼叫开始时 Unix 毫秒 |

仅待准备或失去连接后，<sup> 1 </sup>

<a id="call_update"></a>

###  <span id="call-update">  </span>  CALL_UPDATE 

谁在响，谁在呼叫中，或呼叫所在区域发生了变化。负载与[调用创建](#call-create)没有`recipients`和`created_at`的同域。

<a id="call_delete"></a>

###  <span id="call-delete">  </span>  CALL_DELETE 

电话结束或无法接通。在新 [调用创建](#call-create) 到达之前，请保持不可用电话。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | snowflake | 电话在频道里 |
| unavailable? | boolean | 当电话无法接通时，当电话结束时就缺席时，确实如此 |

<a id="count-response-events"></a>

## 计数响应事件

<a id="guild_counts_update"></a>

###  <span id="guild-counts-update">  </span>  GUILD_COUNTS_UPDATE 

对[请求单位数](/gateway/commands/#request-guild-counts)的回答。一个没有连接或没有及时回复的盾没有入内。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| counts | array  [[guild count entry object](#guild-count-entry-object) ] | 每盾一个条目 |
| nonce? | string | 请求是非ce |

<a id="guild-count-entry-object"></a>

#### 关节计数项 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 罪过是用来 |
| member_count | integer | 成员共计 |
| online_count | integer | 共享频道的在线成员，或全部为`ADMINISTRATOR` |

<a id="channel_member_counts_update"></a>

###  <span id="channel-member-counts-update">  </span>  CHANNEL_MEMBER_COUNTS_UPDATE 

对[请求频道成员数](/gateway/commands/#request-channel-member-counts)的回答。您只获得一个不是线程的频道的条目，其中您有 `VIEW_CHANNEL` 和 `VIEW_CHANNEL_MEMBERS`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| counts | array  [[channel count entry object](#channel-count-entry-object) ] | 每个频道一个条目 |
| nonce? | string | 请求是非ce |

<a id="channel-count-entry-object"></a>

#### 频道计数条目 object

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | snowflake | 频道属于我们 |
| channel_id | snowflake | 数数的通道 |
| member_count | integer | 可以查看频道的会员 |
| online_count | integer | 可以浏览频道的在线成员 |
| listener_count? | integer | 舞台频道的观众规模，如[阶段计数更新](#stage-counts-update) |

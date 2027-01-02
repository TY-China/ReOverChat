---
mtDraft: true
# 机器翻译初稿（本地 Argos 模型翻译，待人工校对）
# SPDX-License-Identifier: AGPL-3.0-or-later
title: 用户设置 Protobuf
description: 用户设置中 synced_preferences 字段的 Protobuf 消息与枚举。
---

[用户设置对象](/http-api/users/#user-settings-object)的`synced_preferences`字段是一个基础64-encoded `fluxer.user.preferences.v1.SyncedPreferences`消息，客户端偏好在其设备间共享一个账户。API存储了快照，除了将已退休的[最喜欢的GIF](#favorite-gif-settings-object)条目丢出外，不会在其中的任何一字段上行动。计划位于ReOverChat仓库的这个文件夹中。

```text
fluxer_common/js/fluxer-schema/proto/fluxer/user/preferences/v1
```

<a id="reading-and-writing-the-snapshot"></a>

## 阅读和写快照

[修改当前用户设置](/http-api/users/settings/#modify-current-user-settings)取代了整个快照。要改变一个偏好，解码所储存的快照，更改后将全部发回。发送null或空取的string清除后，API返回空取的string,当空取被存储时。每一次更改都以[用户设置更新](/gateway/events/#user-settings-update)表示账户的每次会话。

API接受标准或URL - safe base64,有或无被垫入，并用被垫入返回标准base64. API 重新编码您发送的并保留未知字段。一个只有默认值的快照会以空的string 返回。

一个无效的快照返回了 400 , 路径 `synced_preferences` 错误。

| 条件 | 状况和代码 | 元素代码 |
| --- | --- | --- |
| 编码后长于699052字符的string | 400  `INVALID_FORM_BODY` | `CONTENT_EXCEEDS_MAX_LENGTH` 和 `INVALID_FORMAT` 时间 |
| 在基数64字母表外编码为string | 400  `INVALID_FORM_BODY` | `INVALID_FORMAT` |
| 524288字节以上的解码消息( 512 KiB) | 400  `VALIDATION_ERROR` | `TOO_LARGE` |
| 不解码为`SyncedPreferences`的字节 | 400  `VALIDATION_ERROR` | `INVALID_FORMAT` |

<a id="synced-preferences-object"></a>

## 同步首选项 object

一个标记为`?`的字段在客户端设置之前是缺席的。其它的平板球场为0,不设时为假或空。一个计数字段有 `int32` 类型并与其值链接。

`SyncedPreferences`为根信息。

<a id="structure"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| accessibility? | [无障碍设置](#accessibility-settings-object)   object | 显示、移动、媒体和其他无障碍偏好 |
| accessibility_overrides? | [访问权限](#accessibility-overrides-object)   object | 媒体设置脏旗 |
| textual_preview? | [文本预览设置](#textual-preview-settings-object)   object | 文本附件预览偏好 |
| emoji_picker? | [爱莫吉采摘器状态](#emoji-picker-state-object)   object | Emoji 拾取器的用法和最爱 |
| sticker_picker? | [贴子拾取状态](#sticker-picker-state-object)   object | 贴纸取用和最爱 |
| memes_picker? | [拾取墨斯状态](#memes-picker-state-object)   object | 金属拾取器的用法和最爱 |
| emoji? | [emoji状态](#emoji-state-object)   object | Emoji 皮肤色调 |
| emoji_sticker_layout? | [emoji 和贴纸布局设置](#emoji-and-sticker-layout-settings-object)   object | Emoji和贴纸取纸布局 |
| favorite_gifs? | [最喜欢的 GIF 设置](#favorite-gif-settings-object)   object | 退休最爱的GIF列表 |
| favorites? | [最爱状态](#favorites-state-object)   object | 优惠频道及其类别 |
| recent_mentions? | [最近提及设置](#recent-mentions-settings-object)   object | 最近提及过滤器 |
| sidebar? | [侧边栏首选项](#sidebar-preferences-object)   object | 直接消息侧边栏状态 |
| member_list? | [成员列表状态](#member-list-state-object)   object | 成员名单可见度 |
| unread_channels? | [未读频道状态](#unread-channels-state-object)   object | 折叠未读通道 |
| mention_frecency? | [提及风寒状态](#mention-frecency-state-object)   object | 提及每个盾的自动完成排名 |
| nagbars? | [纳格巴解雇](#nagbar-dismissals-object)   object | 解除通知 |
| dismissed_upsells? | [开除的升职](#dismissed-upsells-object)   object | 解除销售 |
| guild_nsfw_agreements? | [盾成熟内容协议](#guild-mature-content-agreements-object)   object | 已接受的成熟内容通知 |
| whats_new? | [新状态是什么](#whats-new-state-object)   object | 上次驳回的更新条目 |
| privacy? | [隐私偏好](#privacy-preferences-object)   object | 客户隐私偏好 |
| local_spam_overrides? | [本地用户垃圾邮件覆盖](#local-user-spam-overrides-object)   object | 本地垃圾邮件覆盖 |
| sanitize_urls | bool | 是否从发送信件的 URL 中剥离跟踪参数 |
| sound? | [声音设置](#sound-settings-object)   object | 声音偏好 |
| spellcheck? | [拼写检查设置](#spellcheck-settings-object)   object | 拼写检查偏好 |
| search_engines? | [搜索引擎设置](#search-engine-settings-object)   object | 搜索和翻译提供者 |
| permission_layout? | [权限布局设置](#permission-layout-settings-object)   object | 权限编辑器布局 |
| guild_member_layout? | [成员布局设置](#guild-member-layout-settings-object)   object | 会员视图布局 |
| guild_folders? | [盾形文件夹扩展状态](#guild-folder-expanded-state-object)   object | 已扩展的盾形文件夹 |
| hidden_guild_buttons? | [隐藏盾牌列表按钮](#hidden-guild-list-buttons-object)   object | 隐藏盾牌列表按钮 |
| keyboard_mode_intro? | [键盘模式内入状态](#keyboard-mode-intro-state-object)   object | 键盘模式引入状态 |
| input_monitoring? | [输入监测提示状态](#input-monitoring-prompts-state-object)   object | 输入监测快速状态 |
| voice_prompts? | [语音提示状态](#voice-prompts-state-object)   object | 语音确认跳过 |
| sudo_prompt? | [sudo 提示状态](#sudo-prompt-state-object)   object | 最后一个 sudo 验证方法 |
| keybinds? | [密钥连接设置](#keybind-settings-object)   object | 自定义密钥连接和传输模式 |
| chat_input? | [聊天输入设置](#chat-input-settings-object)   object | 信件撰写偏好 |
| save_camera_uploads_to_device? | bool | 是否将相机上传保存到设备 |
| double_tap_reaction? | [回应emoji](#reaction-emoji-object)   object | Emoji,一个双音响在一条消息上加 |
| channel_frecency? | [频道节能状态](#channel-frecency-state-object)   object | 排名频道搜索所用的频道 |
| announcement_prompts? | [通知提示状态](#announcement-prompts-state-object)   object | 隐藏通知频道提示 |
| double_tap_action | int32 | 消息上的 [双拍动作](#double-tap-actions) 语句 |
| swipe_right_to_left_action | int32 | 频道中的[右向左移动动作](#swipe-right-to-left-actions) |

<a id="accessibility-settings-object"></a>

## 无障碍环境object

显示，移动，消息，媒体，语音和交互偏好。

<a id="structure-1"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| saturation_factor? | double | 颜色饱和乘数，1 不变 |
| always_underline_links | bool | 链接是否总是被下划线 |
| enable_text_selection? | bool | 是否可以选择信件文本 |
| show_message_send_button? | bool | 编曲是否显示发送按钮 |
| show_textarea_focus_ring? | bool | 编曲是否显示焦点环 |
| hide_keyboard_hints | bool | 是否隐藏键盘快捷键提示 |
| escape_exits_keyboard_mode? | bool | 是否退出键盘导航模式 |
| sync_reduced_motion_with_system? | bool | 是否遵循操作系统 |
| reduced_motion_override? | bool | 减少运动起动，不遵循操作系统时使用 |
| message_group_spacing? | double | 以 CSS 像素显示的消息组之间的间隔 |
| message_gutter? | double | 以 CSS 像素表示的消息沟宽 |
| font_size? | double | 以 CSS 像素表示的信件字体大小 |
| show_user_avatars_in_compact_mode? | bool | 压缩模式是否显示外观 |
| mobile_sticker_animation_overridden | bool | 是否使用移动贴纸动画值 |
| mobile_gif_autoplay_overridden | bool | 是否使用移动 GIF 自动播放值 |
| mobile_animate_emoji_overridden | bool | 是否使用移动的 emoji 动画值 |
| mobile_sticker_animation_value? | int32 | 移动 [贴纸动画设置](/http-api/users/#sticker-animation-settings) |
| mobile_gif_autoplay_value? | bool | 移动 GIF 自动播放 |
| mobile_animate_emoji_value? | bool | 移动情感动画 |
| auto_send_klipy_gifs | bool | 是否选择 GIF 立即发送 |
| show_gif_button? | bool | 编曲是否显示 GIF 按钮 |
| show_memes_button? | bool | 编曲是否显示元音按钮 |
| show_stickers_button? | bool | 编曲是否显示标签按钮 |
| show_emoji_button? | bool | 编曲是否显示 emoji 按钮 |
| show_media_favorite_button? | bool | 媒体是否显示最喜欢的按钮 |
| show_media_download_button? | bool | 媒体是否显示下载按钮 |
| show_media_delete_button? | bool | 媒体是否显示删除按钮 |
| show_suppress_embeds_button? | bool | 信件是否显示抑制嵌入按钮 |
| show_gif_indicator? | bool | GIFs 是否显示 GIF 指标 |
| show_attachment_expiry_indicator? | bool | 附件是否显示过期指标 |
| channel_typing_indicator_mode | int32 | [频道打字指示模式](#channel-typing-indicator-modes) |
| show_selected_channel_typing_indicator? | bool | 选中的频道是否显示其打字指标 |
| show_message_action_bar? | bool | 信件是否显示动作栏 |
| show_message_action_bar_quick_reactions? | bool | 动作栏是否显示快速回应 |
| show_message_action_bar_shift_expand? | bool | 是否持有 Shift 扩展动作栏 |
| show_message_action_bar_only_more_button? | bool | 动作栏是否只显示更多按钮 |
| show_default_emojis_in_autocomplete? | bool | 自动完成是否包含标准 emoji |
| show_custom_emojis_in_autocomplete? | bool | 自动完成是否包括自定义的 emoji |
| show_stickers_in_autocomplete? | bool | 自动补全是否包含标签 |
| show_memes_in_autocomplete? | bool | 自动补全是否包含元件 |
| voice_channel_join_requires_double_click? | bool | 加入语音频道是否需要双击 |
| custom_theme_css? | string | 同步自定义主题的 CSS |
| show_favorites? | bool | 是否显示首选部分 |
| zoom_level? | double | 应用缩放乘数，其中 1 未缩放 |
| dm_message_preview_mode | int32 | [直接消息预览模式](#direct-message-preview-modes) |
| enable_tts_command? | bool | 文本对语音命令是否打开 |
| tts_rate? | double | 文字对语音的乘以，1 是正常的 |
| show_faded_unread_on_muted_channels? | bool | 变声频道是否显示已淡出未读指示器 |
| show_context_menu_shortcuts? | bool | 上下文菜单是否显示键盘快捷键 |
| confirm_before_starting_calls? | bool | 是否启动呼叫请求确认 |
| hdr_display_mode | int32 | [HDR 显示模式](#hdr-display-modes) |
| preserve_edit_draft? | bool | 是否取消编辑保留其草稿 |
| stay_interactive_when_unfocused? | bool | 动画和互动是否在应用程序无重点时继续 |
| confirm_before_joining_voice_channels? | bool | 加入语音频道是否要求确认 |
| screen_reader_announce_new_messages? | bool | 屏幕阅读器是否宣布新信件 |
| first_click_pass_through_when_unfocused? | bool | 点击未聚焦的应用程序是否也激活控制 |
| compact_message_group_spacing? | double | 以 CSS 像素显示的紧凑消息组之间的间距 |
| scroll_to_bottom_on_message_send? | bool | 是否向下方发送信件滚动 |
| dim_strikethrough_text? | bool | 是否通过文本删除 |
| sequential_file_send? | bool | 多个文件是否一次发送一个消息 |
| mobile_splash_zoom_animation? | bool | 移动溅射屏幕是否播放其缩放动画 |
| message_double_click_actions? | bool | 双击消息是编辑您自己的消息还是回复他人 |
| announce_call_joins_and_leaves? | bool | 屏幕阅读器是否宣布人们加入并离开电话。客户端在未设置时就当是 |
| animate_gif_picker? | bool | GIF采取器中的GIFs是否在不盘旋的情况下进行游戏。客户端在未设置时就当是 |

<a id="channel-typing-indicator-modes"></a>

### 频道打字指标模式

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | CHANNEL_TYPING_INDICATOR_MODE_UNSPECIFIED | 未设置模式 |
| 1 | CHANNEL_TYPING_INDICATOR_MODE_AVATARS | 将用户显示为外观 |
| 2 | CHANNEL_TYPING_INDICATOR_MODE_INDICATOR_ONLY | 显示该指示器，不显示外观 |
| 3 | CHANNEL_TYPING_INDICATOR_MODE_HIDDEN | 隐藏指示器 |

<a id="direct-message-preview-modes"></a>

### 直接消息预览模式

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | DM_MESSAGE_PREVIEW_MODE_UNSPECIFIED | 未设置模式 |
| 1 | DM_MESSAGE_PREVIEW_MODE_ALL | 预览所有直接信件 |
| 2 | DM_MESSAGE_PREVIEW_MODE_UNREAD_ONLY | 只预览未读直接信件 |
| 3 | DM_MESSAGE_PREVIEW_MODE_NONE | 隐藏预览 |

<a id="hdr-display-modes"></a>

### HDR 显示模式

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | HDR_DISPLAY_MODE_UNSPECIFIED | 未设置模式 |
| 1 | HDR_DISPLAY_MODE_FULL | 在全程显示 HDR 介质 |
| 2 | HDR_DISPLAY_MODE_STANDARD | 将 HDR 介质限制在标准动态范围内 |

<a id="accessibility-overrides-object"></a>

## 无障碍覆盖 object

<a id="structure-2"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| gif_autoplay_dirty | bool | GIF 自动播放脏旗 |
| animate_emoji_dirty | bool | Emoji动画下流旗子 |
| animate_stickers_dirty | bool | 贴纸动画下流旗子 |

<a id="textual-preview-settings-object"></a>

## 文本预览设置 object

在文本附件的内含预览中行包。

<a id="structure-3"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| wrap_text | bool | 长行是否包 |

<a id="usage-stat-object"></a>

## 使用量 object

多久一次，最近多久一次使用一种情感、贴纸或迷因。

<a id="structure-4"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| count | uint32 | 用途数量 |
| last_used_ms | int64 | 将时间解开，以最后一次使用的毫秒计 |
| score | double | 最近的使用重量为`last_used_ms`,四舍五入。ReOverChat 客户端为年长的客户端撰写并读取时忽略它 |
| recent_uses_ms | array [int64] (韩语). | 以毫秒为单位的Unix倍数最多为10个最新用途，最古老的先用。ReOverChat 客户端按这些和 `count` 排序，当为空时使用 `last_used_ms` |

<a id="emoji-picker-state-object"></a>

## Emoji 拾取器状态 object

爱莫吉的用法，最喜欢的和崩溃的类别。ReOverChat客户端的关键emoji为`unicode: <name> `或`custom: <guild id> : <emoji id> `.

<a id="structure-5"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| usage | 地图 [string, [usage stat](#usage-stat-object) object ] | 用 Emoji 键 |
| favorite_emoji_ids | array [ string ] | 按显示顺序排列的最爱的 emoji 密钥 |
| collapsed_category_ids | array [ string ] | 折叠的类别ID |
| reaction_usage | 地图 [string, [usage stat](#usage-stat-object) object ] | 使用emoji作为回应添加，由emoji键键来键入。ReOverChat 客户端在空出时以 `usage` 的副本开始 |

<a id="sticker-picker-state-object"></a>

## 粘贴采取器状态 object

粘贴的使用，最喜欢和崩溃的类别。

<a id="structure-6"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| usage | 地图 [string, [usage stat](#usage-stat-object) object ] | 由标签 ID 键入 |
| favorite_sticker_ids | array [ string ] | 按显示顺序排列的首选标签标识 |
| collapsed_category_ids | array [ string ] | 折叠的类别ID |

<a id="memes-picker-state-object"></a>

## 梅斯采摘器状态 object

记忆的使用，最喜欢的和崩溃的类别。元音在帐号的[缩略语](/http-api/memes/)中。

<a id="structure-7"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| usage | 地图 [string, [usage stat](#usage-stat-object) object ] | 用法由 meme ID 键入 |
| favorite_meme_ids | array [ string ] | 按显示顺序喜好 meme 标识 |
| collapsed_category_ids | array [ string ] | 折叠的类别ID |

<a id="emoji-state-object"></a>

## Emoji 状态 object

<a id="structure-8"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| skin_tone | string | Unicode 外观色调修饰( U+1F3FB 为 U+1F3FF), 或默认为空 |

<a id="emoji-and-sticker-layout-settings-object"></a>

## Emoji 和贴子布局设置 object

<a id="structure-9"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| emoji_layout | int32 | [Emoji 拾取器布局](#emoji-picker-layouts) |
| sticker_view_mode | int32 | [粘贴取景模式](#sticker-picker-view-modes) |

<a id="emoji-picker-layouts"></a>

### Emoji 拾取器布局

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | EMOJI_PICKER_LAYOUT_UNSPECIFIED | 没有设置布局 |
| 1 | EMOJI_PICKER_LAYOUT_LIST | 列表布局 |
| 2 | EMOJI_PICKER_LAYOUT_GRID | 网格布局 |

<a id="sticker-picker-view-modes"></a>

### 粘贴取景模式

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | STICKER_PICKER_VIEW_MODE_UNSPECIFIED | 未设定视图模式 |
| 1 | STICKER_PICKER_VIEW_MODE_COZY | 房间布局 |
| 2 | STICKER_PICKER_VIEW_MODE_COMPACT | 压缩布局 |


 <a id="favorite-gif-settings-object">  </a> 


<a id="favourite-gif-settings-object"></a>

## 最喜欢的 GIF 设置 object

退会。最受欢迎的GIFs居住在[爱好](/http-api/favorites/). API忽略了`entries`,并在账户的GIFs在Favorites后从存储快照中将其从快取出。老年客户仍然可以发送出场。

 <a id="favorite-gif-settings-object-structure">  </a> 


<a id="structure-10"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| entries | array  [[favourite GIF entry](#favorite-gif-entry-object)   object ] | 被忽略了，我被忽略了，我被忽略了，我被忽略了老年客户最喜爱的GIF |
| save_as_saved_media | bool | 是否偏向 GIF 保存为meme |
| seen_first_time_prompt | bool | 是否显示第一次最喜欢的提示 |


 <a id="favorite-gif-entry-object">  </a> 


<a id="favourite-gif-entry-object"></a>

## 最爱的GIF条目为object

一个最受欢迎的GIF, 格式与[解析的 GIF 条目](/http-api/memes/#resolved-gif-entry-object)相同。

 <a id="favorite-gif-entry-object-structure">  </a> 


<a id="structure-11"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| url | string | GIF的出处 |
| proxy_url | string | 预览的[媒体代理](/media-proxy/overview/) URL |
| width | uint32 | 以像素预览宽度，如果未知，则为 0 |
| height | uint32 | 以像素预览高度，如果未知，则为 0 |
| media | 地图 [string, [favourite GIF media format](#favorite-gif-media-format-object) object ] | 由 [格式名称](/http-api/memes/#gif-media-format-names) 键入的格式 |
| content_type | string | 预览的媒体类型，或`image/gif`的空 |
| placeholder | string | 缩略图占位符，或为空 |


 <a id="favorite-gif-media-format-object">  </a> 


<a id="favourite-gif-media-format-object"></a>

## 最喜欢的GIF 媒体格式为object

一个最爱的GIF的编码，格式与[GIF 媒体格式](/http-api/memes/#gif-media-format-object)相同。

 <a id="favorite-gif-media-format-object-structure">  </a> 


<a id="structure-12"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| src | string | 此格式的直接 URL |
| proxy_src | string | 此格式的[媒体代理](/media-proxy/overview/) URL |
| width | uint32 | 像素宽度 |
| height | uint32 | 高度( 像素) |


 <a id="favorites-state-object">  </a> 


<a id="favourites-state-object"></a>

## 喜好状态 object

喜欢的频道和他们分类他们不是荷兰人

 <a id="favorites-state-object-structure">  </a> 


<a id="structure-13"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channels | array  [[favourite channel](#favorite-channel-object)   object ] | 喜好频道 |
| categories | array  [[favourite category](#favorite-category-object)   object ] | 喜好类别 |
| collapsed_category_ids | array [ string ] | 折叠的首选类别ID |
| hide_muted_channels | bool | 是否隐藏了哑声频道 |
| muted | bool | 喜好是否变音 |


 <a id="favorite-channel-object">  </a> 


<a id="favourite-channel-object"></a>

## 最喜欢的频道 object


 <a id="favorite-channel-object-structure">  </a> 


<a id="structure-14"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| channel_id | string | 频道的 ID |
| guild_id | string | 吉德的ID 符号 |
| parent_id? | string | [最爱的类别](#favorite-category-object)的`id` 它位于 |
| position | int32 | 在最爱列表中的位置 |
| nickname? | string | 用户给频道的昵称 |


 <a id="favorite-category-object">  </a> 


<a id="favourite-category-object"></a>

## 喜好类别 object


 <a id="favorite-category-object-structure">  </a> 


<a id="structure-15"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 客户选择的类别为ID,而非snowflake |
| name | string | 类别名称 |
| position | int32 | 职类职位 |

<a id="recent-mentions-settings-object"></a>

## 最近提及设置 object

<a id="structure-16"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| include_everyone? | bool | 是否包含 `@everyone` 提及( 缺席时为真实) |
| include_roles? | bool | 是否包含角色提及( 缺席时为真实) |
| include_guilds? | bool | 是否在盾形频道中包含提及( 缺席时为真实) |

<a id="sidebar-preferences-object"></a>

## 侧边栏偏好object

<a id="structure-17"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| inline_dms_collapsed | bool | 内置直接信件部分是否崩溃 |
| show_collapsed_unread_dms_badge? | bool | 崩溃的部分是否显示未读的徽章( 缺席时为正文) |
| show_incoming_friend_request_badge? | bool | 侧边栏是否显示朋友请求徽章( 缺席时为真) |

<a id="member-list-state-object"></a>

## 成员列表国家 object

<a id="structure-18"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| members_open? | bool | 成员列表是否打开 |

<a id="unread-channels-state-object"></a>

## 未读频道状态 object

<a id="structure-19"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| collapsed_channel_ids | array [ string ] | 未读视图中已倒闭频道的ID |

<a id="mention-frecency-state-object"></a>

## 提到节俭状态object

账户中有多少次和最近提到每个用户，按荷兰盾计算，用于自动完成排名。

<a id="structure-20"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| scopes | array  [[mention frecency scope](#mention-frecency-scope-object)   object ] | 每荷兰盾的参考记录 |

<a id="mention-frecency-scope-object"></a>

## 提到节俭范围object

被宣布为`MentionFrecencyState.Scope`的一行行记

<a id="structure-21"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| guild_id | string | 吉德的ID 符号 |
| entries | array  [[mention frecency entry](#mention-frecency-entry-object)   object ] | 印尼盾的参考记录 |

<a id="mention-frecency-entry-object"></a>

## 提到节俭条目object

提到一个用户，被宣布为`MentionFrecencyState.Entry`.

<a id="structure-22"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| user_id | string | 上述用户的ID |
| count | uint32 | 提及次数 |
| last_at_ms | int64 | 将时间以最后一次提及数以毫秒计 |

<a id="channel-frecency-state-object"></a>

## 频道节能状态 object

该账户多久和多久才打开每个频道。

<a id="structure-23"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| usage | 地图 [string, [channel frecency entry](#channel-frecency-entry-object) object ] | 频道 ID 用法 |

<a id="channel-frecency-entry-object"></a>

## 频道节能条目 object

<a id="structure-24"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| total_uses | uint32 | 用途数量 |
| recent_uses_ms | array [int64] (韩语). | 以毫秒为单位的最近用途解离九次 |

<a id="nagbar-dismissals-object"></a>

## 纳格巴尔解雇

当账户驳回该通知时，每个字段都是真实的。在地图字段中，一个缺失的密钥表示通知没有被解除。

<a id="structure-25"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| ios_install | bool | iOS 安装通知 |
| pwa_install | bool | 渐进的网络应用程序安装通知 |
| push_notification | bool | 推动通知 |
| desktop_notification | bool | 桌面通知通知 |
| premium_grace_period | bool | 优等宽限期通知 |
| premium_expired | bool | 过期通知 |
| premium_onboarding | bool | 入职通知 |
| premium_trial_expiring | bool | 通知期满的预审 |
| gift_inventory | bool | 礼品库存通知 |
| desktop_download | bool | 桌面下载通知 |
| guild_membership_cta | bool | 会员通知 |
| pending_bulk_deletion | 地图 [string, bul] | 等待批量删除通知，以删除 ID键 |
| invites_disabled | 地图 [string, bul] | 已禁用邀请通知，由 guild ID 键入 |
| guild_mfa_requirement | 地图 [string, bul] | Guild MFA 要求通知，由 guild ID 键入 |

<a id="dismissed-upsells-object"></a>

## 解职上市object

<a id="structure-26"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| picker_premium | bool | 拾取器的溢价涨价是否解除 |

<a id="guild-mature-content-agreements-object"></a>

## 普通成熟内容协议 object

账户接受成熟内容通知的盾、类别和频道，各自接受。

<a id="structure-27"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| agreed_channel_ids | array [ string ] | 频道标识 |
| agreed_guild_ids | array [ string ] | 关节雪花 ID |
| agreed_category_ids | array [ string ] | 类别标识 |

<a id="whats-new-state-object"></a>

## 新状态是什么？object

<a id="structure-28"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| last_dismissed_entry_id? | string | 最后一个已删除的更新条目的ID |

<a id="privacy-preferences-object"></a>

## 隐私偏好object

这些偏好不会改变[用户设置对象](/http-api/users/#user-settings-object)的隐私域。

<a id="structure-29"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| disable_stream_previews | bool | 客户端是否停止上传流预览框架 |
| show_active_now? | bool | 现在是否显示活动视图 |
| preupload_message_attachments? | bool | 信件发送前是否上传附件 |

<a id="local-user-spam-overrides-object"></a>

## 本地用户垃圾邮件覆盖 object

覆盖客户端显示 [SPAMMER 公共用户旗](/http-api/users/#public-user-flags) 的方式。他们只更改了显示，而`not_spammer_user_ids`胜过其他列表和标志。

<a id="structure-30"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| spammer_user_ids | array [ string ] | 显示为垃圾邮件的用户ID |
| not_spammer_user_ids | array [ string ] | 显示为非垃圾邮件的用户ID |

<a id="sound-settings-object"></a>

## 声音设置 object

量是0到200的百分比，其中100是默认值。

<a id="structure-31"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| all_sounds_disabled | bool | 是否关闭所有声音 |
| master_volume? | double | 主音量 |
| disabled_sounds | 地图 [string, bul] | 由 [声音标识符](#sound-identifiers) 键入的已禁用声音 |
| sound_overrides | 映射 [string, 双 | 每个声音的音量，按[声音标识符](#sound-identifiers)键 |

<a id="sound-identifiers"></a>

### 声音标识符

API接受任意密钥。ReOverChat客户端使用这些。

| 数值 | 说明 |
| --- | --- |
| deaf | 聋人 |
| undeaf | 无聋 |
| mute | 静音 |
| unmute | 解密( E) |
| message | 信件通知 |
| 直接消息 | 直接信息通知 |
| 同声道消息 | 您正在收看的频道中的消息 |
| 接环 | 来电了 |
| 用户连接 | 有人加入声音 |
| 用户页 | 有人留下声音 |
| 用户移动 | 有人在声音中移动 |
| 查看器连接 | 串流视图器加入 |
| 视图- 叶 | 流出取景器叶 |
| 语音断开连接 | 语音断开 |
| 相机启动 | 摄像头打开 |
| 相机关闭 | 关闭相机 |
| 屏幕共享启动 | 屏幕共享开始 |
| 屏幕共享停止 | 屏幕共享停止 |

<a id="spellcheck-settings-object"></a>

## 拼写检查设置 object

<a id="structure-32"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| enabled? | bool | 拼写检查是否打开 |
| languages | array [ string ] | 拼写检查语言 |
| personal_dictionary | array [ string ] | 个人词典中的单词 |
| auto_detect? | bool | 语言是否被自动检测 |
| engine? | string | 拼写检查引擎 (`auto` , `system` 或 `hunspell` ) |

<a id="search-engine-settings-object"></a>

## 搜索引擎设置 object

客户端定义的提供方ID.

<a id="structure-33"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| text_search_engine_id? | string | 文本搜索引擎 |
| reverse_image_search_engine_id? | string | 反向图像搜索引擎 |
| translation_provider_id? | string | 翻译提供者 |

<a id="permission-layout-settings-object"></a>

## 权限布局设置 object

[权限](/http-api/permissions/) 编辑器的布局。

<a id="structure-34"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| layout | int32 | [权限布局模式](#permission-layout-modes) |
| grid | int32 | [权限网格模式](#permission-grid-modes) |

<a id="permission-layout-modes"></a>

### 权限布局模式

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | PERMISSION_LAYOUT_MODE_UNSPECIFIED | 没有设置布局 |
| 1 | PERMISSION_LAYOUT_MODE_COMFY | 房间布局 |
| 2 | PERMISSION_LAYOUT_MODE_DENSE | 深层布局 |

<a id="permission-grid-modes"></a>

### 权限网格模式

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | PERMISSION_GRID_MODE_UNSPECIFIED | 没有设置网格模式 |
| 1 | PERMISSION_GRID_MODE_SINGLE | 一次一个类别 |
| 2 | PERMISSION_GRID_MODE_GRID | 网格中的类别 |

<a id="guild-member-layout-settings-object"></a>

## 成员布局设置 object

<a id="structure-35"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| mode | int32 | [会员视图模式](#guild-member-view-modes) |

<a id="guild-member-view-modes"></a>

### 会员视图模式

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | GUILD_MEMBER_VIEW_MODE_UNSPECIFIED | 未设定视图模式 |
| 1 | GUILD_MEMBER_VIEW_MODE_TABLE | 图表 |
| 2 | GUILD_MEMBER_VIEW_MODE_GRID | 网格 |

<a id="guild-folder-expanded-state-object"></a>

## Guild 文件夹扩展状态 object

文件夹本身为`guild_folders` 在[用户设置对象](/http-api/users/#user-settings-object)上。

<a id="structure-36"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| expanded_folder_ids | array [固定64] (中文(简体) ). | 扩展后 [盾形文件夹](/http-api/users/#guild-folder-object) 的标识 |

<a id="hidden-guild-list-buttons-object"></a>

## 隐藏盾牌列表按钮 object

<a id="structure-37"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| download_button | bool | 是否隐藏下载按钮 |
| help_button | bool | 是否隐藏帮助按钮 |

<a id="keyboard-mode-intro-state-object"></a>

## 键盘模式内置状态 object

<a id="structure-38"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| seen | bool | 是否显示键盘导航介绍 |

<a id="input-monitoring-prompts-state-object"></a>

## 输入监测提示状态 object

<a id="structure-39"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| seen_cta | bool | 是否显示输入监测提示 |

<a id="voice-prompts-state-object"></a>

## 语音提示状态 object

声音确认账户选择跳过。

<a id="structure-40"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| skip_hide_own_camera_confirm | bool | 在隐藏相机前先跳过确认 |
| skip_hide_own_screenshare_confirm | bool | 在隐藏您的屏幕共享前先跳过确认 |
| skip_p2p_join_confirm | bool | 在加入对等呼叫前跳过确认 |

<a id="announcement-prompts-state-object"></a>

## 通知提示状态 object

<a id="structure-41"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| hide_publish_nudge | bool | 是否隐藏要在 [宣布频道](/topics/announcement-channels/) 中发布的提示 |

<a id="sudo-prompt-state-object"></a>

## Sudo 提示状态 object

最后一次用于[sudo 模式](/http-api/users/mfa/#sudo-mode)的校验方法，客户端在下次预选。

<a id="structure-42"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| last_used_mfa_method? | int32 | [外交部方法](#mfa-methods) |

<a id="mfa-methods"></a>

### MFA 方法

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | MFA_METHOD_UNSPECIFIED | 没有记录方法 |
| 1 | MFA_METHOD_TOTP | 认证程序 (`totp`) |
| 3 | MFA_METHOD_WEBAUTHN | 安全密钥或密码(`webauthn`) |

<a id="keybind-settings-object"></a>

## 键位设置 object

<a id="structure-43"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| custom_keybinds | array  [[custom keybind](#custom-keybind-object)   object ] | 自定义密钥框 |
| transmit_mode | string | `voice_activity`( 默认) 或 `voice_push_to_talk` |
| push_to_talk_release_delay_ms? | uint32 | 按毫秒( 20-2000) 推- 对讲器释放延迟 |

<a id="custom-keybind-object"></a>

## 自定义密钥宾德 object

<a id="structure-44"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 客户端选择的 keybind ID |
| action? | string | 动作客户端运行 |
| combo? | [密钥宾德组合](#keybind-combo-object)   object | 输入组合 |
| enabled | bool | 键盘是否打开 |

<a id="keybind-combo-object"></a>

## 键宾克组合 object

键，调制和按钮会触发键边。

<a id="structure-45"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| key | string | 键值 |
| code? | string | 物理密钥代码 |
| ctrl_or_meta | bool | 是否需要在 macOS 上使用 Meta 或控制其它处 |
| ctrl | bool | 是否需要控制 |
| alt | bool | 是否需要 Alt |
| shift | bool | 是否需要移动 |
| meta | bool | 是否需要元数据 |
| global? | bool | 当应用程序不突出重点时组合是否有效 |
| enabled? | bool | 忽略了自定义密钥宾，它使用密钥宾的 `enabled` |
| modifier_only | bool | 组合是否只是修改键 |
| both_sides | bool | 配对修饰器的两边是否有效 |
| mouse_button? | uint32 | 鼠标按钮编号 |
| gamepad_button? | uint32 | 游戏板按钮号 |

<a id="chat-input-settings-object"></a>

## 聊天输入设置 object

<a id="structure-46"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| convert_emoticons? | bool | 表情是否变成emoji |

<a id="reaction-emoji-object"></a>

## 回应emoji object

与 [回应emoji对象](/gateway/events/#reaction-emoji-object) 格式相同。

<a id="structure-47"></a>

### 结构

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id? | string | 一个自定义的 emoji 的 ID , 一个 Unicode emoji 缺席 |
| name | string | Unicode emoji, 或自定义的 emoji 名称 |

<a id="double-tap-actions"></a>

## 双击动作

手机上对消息的双回放有多管用

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | DOUBLE_TAP_ACTION_UNSPECIFIED | 没有设定动作，ReOverChat 客户端视其为回应 |
| 1 | DOUBLE_TAP_ACTION_REACT | 与 `double_tap_reaction` 回应 |
| 2 | DOUBLE_TAP_ACTION_EDIT | 如果是你自己的，请编辑信件 |
| 3 | DOUBLE_TAP_ACTION_NONE | 无所事事 |

<a id="swipe-right-to-left-actions"></a>

## 右向左移动动作

在频道里左转的右转在手机上会怎样

| 数值 | 名称 | 说明 |
| --- | --- | --- |
| 0 | SWIPE_ACTION_UNSPECIFIED | 没有设定动作 |
| 1 | SWIPE_ACTION_CHANNEL_DETAILS | 打开频道细节 |
| 2 | SWIPE_ACTION_REPLY | 对信息的答复 |

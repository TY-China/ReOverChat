// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Context-reviewed Chinese titles and descriptions for machine-translated
// pages. Machine translators mangle the short frontmatter fields more than
// prose, so these are hand-written from the English originals and applied
// after the batch translation (idempotent).
//
// Usage: npx tsx scripts/ApplyTitlesZh.ts

import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(docsRoot, 'src', 'content', 'docs');
const enDir = path.join(docsRoot, 'src', 'content', 'i18n', 'en');

/** path -> [Chinese title, Chinese description] reviewed by hand. */
const TITLES: Record<string, [string, string]> = {
	'code-of-conduct.md': [
		'行为准则',
		'在 ReOverChat 仓库中人们如何对待彼此，以及如何举报违反规则的行为。',
	],
	'contributing.md': [
		'贡献指南',
		'向 ReOverChat 提交拉取请求前何时需要先与我们确认、如何使用 AI 工具，以及每次提交与拉取请求需要满足的要求。',
	],
	'development-environment.md': [
		'搭建开发环境',
		'打开 ReOverChat 的开发容器、从源码运行整套服务、运行 CI 执行的检查，并熟悉仓库结构。',
	],
	'gateway/events.md': ['网关事件', '所有网关 Dispatch 事件、其负载以及谁会收到这些事件。'],
	'http-api/authentication.mdx': [
		'认证资源',
		'注册、登录、找回账号、管理会话以及将会话迁移到另一台设备的接口。',
	],
	'http-api/channels.mdx': ['频道', '频道对象，以及读取、修改、删除和关注频道的接口。'],
	'http-api/deployment-availability.md': [
		'部署可用性',
		'自托管实例仅在付费功能或计费开启时才提供的接口，以及决定这些接口的标志。',
	],
	'http-api/errors.md': ['错误', '错误响应、状态码以及所有错误码。'],
	'http-api/expressions.mdx': [
		'表情与贴纸',
		'通过表情或贴纸 ID 查询自定义表情或贴纸，以及它所属的服务器。',
	],
	'http-api/favorites.mdx': [
		'收藏',
		'收藏图片、视频、GIF、音频、贴纸与链接，以及搜索它们的接口。',
	],
	'http-api/forums.mdx': [
		'论坛频道',
		'论坛与媒体频道、论坛标签、帖子数据，以及向论坛发帖的 Webhook。',
	],
	'http-api/gifs.mdx': ['GIF', 'GIF 搜索、精选与热门列表、搜索建议以及分享登记。'],
	'http-api/guild-audit-logs.mdx': [
		'服务器审计日志',
		'服务器审计日志条目、审计动作、变更字段，以及审计日志原因请求头。',
	],
	'http-api/guild-emojis.mdx': [
		'服务器表情',
		'服务器表情对象，以及列出、创建、克隆、重命名和删除它们的接口。',
	],
	'http-api/guild-member-search.mdx': [
		'服务器成员搜索',
		'按名称、角色和加入方式搜索服务器成员。',
	],
	'http-api/guild-members.mdx': [
		'服务器成员',
		'服务器成员对象、个人资料、语音审核、所有权转让、移除与角色。',
	],
	'http-api/guild-moderation.mdx': [
		'服务器审核',
		'列出、查看、创建和移除服务器封禁，包括临时封禁。',
	],
	'http-api/guild-stickers.mdx': [
		'服务器贴纸',
		'服务器贴纸对象，以及列出、创建、克隆、更新和删除它们的接口。',
	],
	'http-api/guilds.mdx': [
		'服务器',
		'服务器对象、创建模板、访问记录，以及创建、修改和删除服务器的端点。',
	],
	'http-api/index.md': [
		'HTTP API',
		'请求格式、通用请求头、跨域策略、错误对象以及资源页面列表。',
	],
	'http-api/instance.mdx': [
		'实例',
		'客户端如何发现实例的 URL、特性与限制，以及新实例如何设置登录方式。',
	],
	'http-api/memes.mdx': [
		'表情包',
		'保存、列出、修改和删除表情包的接口，以及查询 GIF URL 的接口。',
	],
	'http-api/messages.mdx': [
		'消息',
		'消息对象，以及消息、附件、置顶、回应、输入状态与确认的接口。',
	],
	'http-api/polls.mdx': [
		'投票',
		'投票对象，以及为投票投票、获取投票者和结束投票的接口。',
	],
	'http-api/read-states.mdx': ['已读状态', '按频道记录的已读状态以及批量确认的接口。'],
	'http-api/soundboard.mdx': [
		'音板',
		'音板音效对象、服务器音板接口，以及在语音频道播放音效或入场音效的接口。',
	],
	'http-api/thread-members.mdx': [
		'子区成员',
		'子区成员对象、加入与离开子区、成员列表以及子区通知设置。',
	],
	'http-api/threads.mdx': [
		'子区',
		'子区对象、创建与归档子区、已归档子区列表、子区搜索与子区权限。',
	],
	'http-api/users.mdx': [
		'用户',
		'用户对象、个人资料、用户设置对象，以及查询其他用户的接口。',
	],
	'http-api/users/content.mdx': ['用户内容收藏', '最近提及、已保存消息以及删除自己的消息。'],
	'http-api/users/current-user.mdx': ['当前用户', '获取和修改发起请求的账号的接口。'],
	'http-api/users/data-harvest.mdx': ['数据导出', '申请账号数据的 ZIP 压缩包并下载。'],
	'http-api/users/email-and-password.mdx': [
		'邮箱与密码修改',
		'修改账号邮箱地址与密码、退信恢复以及恢复套件。',
	],
	'http-api/users/gifts.mdx': [
		'礼物清单',
		'当前账号购买的付费礼物码、其链接与领取规则，以及每个礼物码是否已被领取。',
	],
	'http-api/users/mfa.mdx': ['多因素认证', 'TOTP、备用码、WebAuthn 凭据与 sudo 模式。'],
	'http-api/users/notes.mdx': ['用户备注', '你对其他账号的私密备注。'],
	'http-api/users/private-channels.mdx': [
		'私密频道',
		'列出、创建、预加载和置顶私信与群组私信。',
	],
	'http-api/users/push-notifications.mdx': [
		'推送通知',
		'如何注册设备以接收推送通知，以及如何解密收到的通知。',
	],
	'http-api/users/relationships.mdx': ['关系', '当前用户的好友、屏蔽与待处理好友请求。'],
	'http-api/users/settings-protobuf.md': [
		'用户设置 Protobuf',
		'用户设置中 synced_preferences 字段的 Protobuf 消息与枚举。',
	],
	'http-api/users/settings.mdx': [
		'用户设置',
		'获取和修改账号设置、服务器文件夹，以及服务器与私信的响应通知设置。',
	],
	'http-api/webhooks.mdx': [
		'Webhook',
		'Webhook 对象、管理接口、以令牌认证的执行方式，以及 GitHub、Slack、Instatus 与 Libredesk 回调。',
	],
	'topics/announcement-channels.md': ['公告频道', '将公告频道的消息发布到关注它的频道中。'],
	'topics/captcha.md': ['CAPTCHA 验证处理', '客户端如何完成 ALTCHA 工作量证明校验。'],
	'topics/locales.md': ['语言区域', '支持的语言区域，以及 API 如何为请求选择语言。'],
	'topics/uploads.md': ['附件上传', '在使用前上传消息附件与直播预览。'],
};

function main(): void {
	let applied = 0;
	let skipped = 0;
	for (const [rel, [title, description]] of Object.entries(TITLES)) {
		const file = path.join(docsDir, rel);
		const enFile = path.join(enDir, rel);
		if (!existsSync(file)) {
			console.log(`missing: ${rel}`);
			continue;
		}
		const source = readFileSync(file, 'utf-8');
		if (existsSync(enFile) && source.replace(/\r\n/g, '\n') === readFileSync(enFile, 'utf-8').replace(/\r\n/g, '\n')) {
			skipped++; // not translated yet
			continue;
		}
		let next = source;
		next = next.replace(/^title:[ \t]*.*$/m, `title: ${title}`);
		next = next.replace(/^description:[ \t]*.*$/m, `description: ${description}`);
		// keep <head> title in sync where present
		next = next.replace(/^  - tag: title\n    content: .*$/m, `  - tag: title\n    content: ${title}`);
		if (next !== source) {
			writeFileSync(file, next, 'utf-8');
			applied++;
		}
	}
	console.log(`titles applied: ${applied}, skipped (untranslated): ${skipped}`);
}

main();

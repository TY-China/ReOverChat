// SPDX-License-Identifier: AGPL-3.0-or-later

import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {type RehypePlugin, unified} from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import starlight from '@astrojs/starlight';
import {defineConfig} from 'astro/config';
import type {Root, RootContent} from 'hast';
import {ecWordTokens} from './src/plugins/ecWordTokens.ts';
import {lowPriorityModuleScripts} from './src/plugins/lowPriorityModuleScripts.ts';
import {rehypeHeadingContext} from './src/plugins/rehypeHeadingContext.ts';
import {rehypeInlineCode} from './src/plugins/rehypeInlineCode.ts';
import {newestRelease, remarkReleaseVersion} from './src/plugins/remarkReleaseVersion.ts';
import {docsBaseDomain, docsListenHost, docsListenPort, docsPublicEndpoint} from './src/server/DocsConfig';
import {resolveViteDevWebSocket} from './src/server/ViteDevWebSocket';
import {fluxerDarkCodeTheme, fluxerLightCodeTheme} from './src/styles/CodeTheme';
import {rehypeTableColumnWidths} from './src/table/RehypeTableColumns.ts';
import {staticRedirects} from './src/redirects';

const docsEndpoint = new URL(docsPublicEndpoint());
const staticDirectory = fileURLToPath(new URL('../fluxer_static/', import.meta.url));

const resolveDocsBasePath = (endpoint: URL): string => {
	if (endpoint.pathname === '/') {
		return '';
	}
	if (endpoint.pathname.endsWith('/')) {
		return endpoint.pathname.slice(0, -1);
	}
	return endpoint.pathname;
};

const resolveDocsWebSocketPath = (basePath: string): string => {
	if (basePath.length === 0) {
		return '/@vite-hmr';
	}
	return `${basePath}/@vite-hmr`;
};

const isRootRelativeHref = (href: unknown): href is string => {
	if (typeof href !== 'string') {
		return false;
	}
	if (!href.startsWith('/')) {
		return false;
	}
	return !href.startsWith('//');
};

const prefixRootRelativeLinks = (node: Root | RootContent, prefix: string): void => {
	if (node.type === 'element' && node.tagName === 'a') {
		const href = node.properties.href;
		if (isRootRelativeHref(href)) {
			node.properties.href = `${prefix}${href}`;
		}
	}
	if (node.type !== 'root' && node.type !== 'element') {
		return;
	}
	for (const child of node.children) {
		prefixRootRelativeLinks(child, prefix);
	}
};

const rehypeRootRelativeLinkPrefix =
	(prefix: string): RehypePlugin =>
	() =>
	(tree) => {
		if (prefix.length === 0) {
			return;
		}
		prefixRootRelativeLinks(tree, prefix);
	};

const basePath = resolveDocsBasePath(docsEndpoint);

const legalLinks = [
	{label: 'Licence (AGPL-3.0-or-later)', link: 'https://github.com/TY-China/ReOverChat/blob/main/LICENSE'},
	{label: 'NOTICE', link: 'https://github.com/TY-China/ReOverChat/blob/main/NOTICE'},
	{label: '上游出处说明', link: 'https://github.com/TY-China/ReOverChat/blob/main/reoverchat_docs/UPSTREAM.md'},
];

export default defineConfig({
	base: docsEndpoint.pathname,
	devToolbar: {
		enabled: false,
	},
	integrations: [
		starlight({
			components: {
				Head: './src/components/Head.astro',
				Header: './src/components/Header.astro',
				MobileTableOfContents: './src/components/MobileTableOfContents.astro',
				PageTitle: './src/components/PageTitle.astro',
				Footer: './src/components/Footer.astro',
				Pagination: './src/components/Pagination.astro',
				Sidebar: './src/components/Sidebar.astro',
				TableOfContents: './src/components/TableOfContents.astro',
				ThemeProvider: './src/components/ThemeProvider.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
			},
			customCss: [
				'./src/fonts/radio-canada-big.css',
				'./src/fonts/font-stack.css',
				'./src/styles/tokens.css',
				'./src/styles/layout.css',
				'./src/styles/content.css',
				'./src/styles/route-header.css',
			],
			description: 'ReOverChat API and self-hosting documentation.',
			editLink: {
				baseUrl: 'https://github.com/TY-China/ReOverChat/edit/main/reoverchat_docs/src/content/docs/',
			},
			expressiveCode: {
				defaultProps: {
					frame: 'code',
					hangingIndent: 2,
					wrap: true,
				},
				plugins: [ecWordTokens],
				styleOverrides: {
					borderColor: 'var(--flx-line)',
					borderRadius: 'var(--flx-radius-surface)',
					borderWidth: '1px',
					codeBackground: 'var(--flx-code-bg)',
					codeFontFamily: 'var(--__sl-font-mono)',
					codeFontSize: 'var(--flx-code-size)',
					codeForeground: 'var(--flx-text)',
					codeLineHeight: '1.65',
					codePaddingBlock: '1.25rem',
					codePaddingInline: '1.5rem',
					codeSelectionBackground: 'var(--flx-code-selection)',
					focusBorder: 'var(--flx-focus)',
					frames: {
						editorActiveTabBackground: 'var(--flx-step)',
						editorActiveTabBorderColor: 'transparent',
						editorActiveTabForeground: 'var(--flx-text-muted)',
						editorActiveTabIndicatorBottomColor: 'var(--flx-line)',
						editorActiveTabIndicatorHeight: '1px',
						editorActiveTabIndicatorTopColor: 'transparent',
						editorBackground: 'var(--flx-code-bg)',
						editorTabBarBackground: 'var(--flx-step)',
						editorTabBarBorderBottomColor: 'var(--flx-line)',
						editorTabBorderRadius: '0',
						editorTabsMarginInlineStart: '0',
						frameBoxShadowCssValue: 'none',
						inlineButtonBackground: 'var(--flx-text-strong)',
						inlineButtonBackgroundActiveOpacity: '0.16',
						inlineButtonBackgroundHoverOrFocusOpacity: '0.08',
						inlineButtonBackgroundIdleOpacity: '0',
						inlineButtonBorder: 'var(--flx-line-strong)',
						inlineButtonBorderOpacity: '1',
						inlineButtonForeground: 'var(--flx-text-muted)',
						shadowColor: 'transparent',
						terminalBackground: 'var(--flx-code-bg)',
						terminalTitlebarBackground: 'var(--flx-step)',
						terminalTitlebarBorderBottomColor: 'var(--flx-line)',
						terminalTitlebarDotsForeground: 'transparent',
						terminalTitlebarDotsOpacity: '0',
						terminalTitlebarForeground: 'var(--flx-text-muted)',
						tooltipSuccessBackground: 'var(--flx-text-strong)',
						tooltipSuccessForeground: 'var(--flx-bg)',
					},
					scrollbarThumbColor: 'var(--flx-scrollbar-thumb)',
					scrollbarThumbHoverColor: 'var(--flx-line-strong)',
					uiFontFamily: 'var(--__sl-font)',
					uiFontSize: '0.875rem',
					uiFontWeight: '400',
					uiPaddingBlock: '0.5rem',
					uiPaddingInline: '1rem',
				},
				themes: [fluxerDarkCodeTheme, fluxerLightCodeTheme],
				useStarlightDarkModeSwitch: true,
				useStarlightUiThemeColors: false,
			},
			favicon: '/favicon-32x32.png',
			logo: {
				replacesTitle: true,
				src: path.join(staticDirectory, 'marketing/branding/logo-color.svg'),
			},
			pagefind: {
				index: {
					excludeSelectors: ['.tablist-wrapper'],
				},
			},
			sidebar: [
				{
					label: 'API',
					translations: {'zh-CN': 'API'},
					items: [
						{
							label: 'Getting started',
							translations: {'zh-CN': '入门'},
							items: [
								{label: 'Introduction', link: '/', translations: {'zh-CN': '简介'}},
								{slug: 'authentication', translations: {'zh-CN': '认证'}},
								{slug: 'snowflakes', translations: {'zh-CN': '雪花 ID'}},
								{slug: 'contributing', translations: {'zh-CN': '贡献指南'}},
								{slug: 'development-environment', translations: {'zh-CN': '搭建开发环境'}},
								{slug: 'code-of-conduct', translations: {'zh-CN': '行为准则'}},
							],
						},
						{
							label: 'Topics',
							translations: {'zh-CN': '主题'},
							items: [
								{slug: 'http-api/errors', translations: {'zh-CN': '错误'}},
								{slug: 'topics/rate-limits', translations: {'zh-CN': '速率限制'}},
								{slug: 'topics/announcement-channels', translations: {'zh-CN': '公告频道'}},
								{slug: 'http-api/permissions', translations: {'zh-CN': '角色与权限'}},
								{slug: 'topics/captcha', translations: {'zh-CN': 'CAPTCHA 验证处理'}},
								{slug: 'topics/uploads', translations: {'zh-CN': '附件上传'}},
								{slug: 'topics/locales', translations: {'zh-CN': '语言区域'}},
								{slug: 'http-api/deployment-availability', translations: {'zh-CN': '部署可用性'}},
							],
						},
						{
							label: 'HTTP API',
							translations: {'zh-CN': 'HTTP API'},
							items: [
								{label: 'Overview', link: '/http-api/', translations: {'zh-CN': '概览'}},
								{slug: 'http-api/instance', translations: {'zh-CN': '实例'}},
								{slug: 'http-api/authentication', translations: {'zh-CN': '认证资源'}},
								{slug: 'http-api/gateway', translations: {'zh-CN': '网关'}},
								{slug: 'http-api/oauth2', translations: {'zh-CN': 'OAuth2'}},
								{slug: 'http-api/applications', translations: {'zh-CN': '应用'}},
								{slug: 'http-api/connections', translations: {'zh-CN': '连接'}},
							],
						},
						{
							collapsed: true,
							label: 'Users',
							translations: {'zh-CN': '用户'},
							items: [
								{slug: 'http-api/users', translations: {'zh-CN': '用户'}},
								{slug: 'http-api/users/current-user', translations: {'zh-CN': '当前用户'}},
								{slug: 'http-api/users/settings', translations: {'zh-CN': '用户设置'}},
								{slug: 'http-api/users/settings-protobuf', translations: {'zh-CN': '用户设置 Protobuf'}},
								{slug: 'http-api/users/email-and-password', translations: {'zh-CN': '邮箱与密码修改'}},
								{slug: 'http-api/users/mfa', translations: {'zh-CN': '多因素认证'}},
								{slug: 'http-api/users/relationships', translations: {'zh-CN': '关系'}},
								{slug: 'http-api/users/notes', translations: {'zh-CN': '用户备注'}},
								{slug: 'http-api/users/private-channels', translations: {'zh-CN': '私密频道'}},
								{slug: 'http-api/users/push-notifications', translations: {'zh-CN': '推送通知'}},
								{slug: 'http-api/users/content', translations: {'zh-CN': '用户内容收藏'}},
								{slug: 'http-api/users/gifts', translations: {'zh-CN': '礼物清单'}},
								{slug: 'http-api/users/data-harvest', translations: {'zh-CN': '数据导出'}},
							],
						},
						{
							collapsed: true,
							label: 'Messaging',
							translations: {'zh-CN': '消息'},
							items: [
								{slug: 'http-api/channels', translations: {'zh-CN': '频道'}},
								{slug: 'http-api/messages', translations: {'zh-CN': '消息'}},
								{slug: 'http-api/polls', translations: {'zh-CN': '投票'}},
								{slug: 'http-api/threads', translations: {'zh-CN': '子区'}},
								{slug: 'http-api/thread-members', translations: {'zh-CN': '子区成员'}},
								{slug: 'http-api/forums', translations: {'zh-CN': '论坛频道'}},
								{slug: 'http-api/read-states', translations: {'zh-CN': '已读状态'}},
								{slug: 'http-api/favorites', translations: {'zh-CN': '收藏'}},
								{slug: 'http-api/memes', translations: {'zh-CN': '表情包'}},
								{slug: 'http-api/gifs', translations: {'zh-CN': 'GIF'}},
								{slug: 'http-api/webhooks', translations: {'zh-CN': 'Webhook'}},
							],
						},
						{
							collapsed: true,
							label: 'Guilds',
							translations: {'zh-CN': '服务器'},
							items: [
								{slug: 'http-api/guilds', translations: {'zh-CN': '服务器'}},
								{slug: 'http-api/guild-channels', translations: {'zh-CN': '服务器频道'}},
								{slug: 'http-api/guild-members', translations: {'zh-CN': '服务器成员'}},
								{slug: 'http-api/guild-member-search', translations: {'zh-CN': '服务器成员搜索'}},
								{slug: 'http-api/guild-moderation', translations: {'zh-CN': '服务器审核'}},
								{slug: 'http-api/guild-emojis', translations: {'zh-CN': '服务器表情'}},
								{slug: 'http-api/guild-stickers', translations: {'zh-CN': '服务器贴纸'}},
								{slug: 'http-api/soundboard', translations: {'zh-CN': '音板'}},
								{slug: 'http-api/expressions', translations: {'zh-CN': '表情与贴纸'}},
								{slug: 'http-api/guild-audit-logs', translations: {'zh-CN': '服务器审计日志'}},
							],
						},
						{
							collapsed: true,
							label: 'Discovery and content',
							translations: {'zh-CN': '发现与内容'},
							items: ['http-api/discovery', 'http-api/invites', 'http-api/search', 'http-api/unfurl'],
						},
						{
							collapsed: true,
							label: 'Commerce',
							translations: {'zh-CN': '商业与付费'},
							items: ['http-api/billing', 'http-api/premium', 'http-api/gifts'],
						},
						{
							collapsed: true,
							label: 'Experiments and themes',
							translations: {'zh-CN': '实验性与主题'},
							items: ['http-api/experiments', 'http-api/themes'],
						},
						{
							collapsed: true,
							label: 'Safety',
							translations: {'zh-CN': '举报与安全'},
							items: ['http-api/reports'],
						},
						{
							collapsed: true,
							label: 'Gateway',
							translations: {'zh-CN': '网关'},
							items: [
								{label: 'Overview', link: '/gateway/overview/', translations: {'zh-CN': '概览'}},
								{slug: 'gateway/commands', translations: {'zh-CN': '客户端命令'}},
								{slug: 'gateway/events', translations: {'zh-CN': '网关事件'}},
								{slug: 'gateway/event-filtering', translations: {'zh-CN': '事件过滤'}},
								{slug: 'gateway/threads', translations: {'zh-CN': '网关子区'}},
								{slug: 'gateway/limits-and-rate-limits', translations: {'zh-CN': '限制与速率限制'}},
								{slug: 'gateway/opcodes-and-close-codes', translations: {'zh-CN': '操作码与关闭码'}},
							],
						},
						{
							collapsed: true,
							label: 'Media Proxy',
							translations: {'zh-CN': '媒体代理'},
							items: [
								{label: 'Overview', link: '/media-proxy/overview/', translations: {'zh-CN': '概览'}},
								{slug: 'media-proxy/routes', translations: {'zh-CN': '读取与资源路由'}},
								{slug: 'media-proxy/transformations', translations: {'zh-CN': '图片与视频转换'}},
								{slug: 'media-proxy/upload-relay', translations: {'zh-CN': '上传中继'}},
								{slug: 'media-proxy/responses-and-limits', translations: {'zh-CN': '响应与限制'}},
							],
						},
						{
							collapsed: true,
							label: 'Admin API',
							translations: {'zh-CN': '管理 API'},
							items: [
								{label: 'Overview', link: '/admin-api/', translations: {'zh-CN': '概览'}},
								{slug: 'admin-api/api-keys', translations: {'zh-CN': '管理 API 密钥'}},
								{slug: 'admin-api/users', translations: {'zh-CN': '管理用户'}},
								{slug: 'admin-api/guilds', translations: {'zh-CN': '管理服务器'}},
								{slug: 'admin-api/badges', translations: {'zh-CN': '管理徽章'}},
								{slug: 'admin-api/threads', translations: {'zh-CN': '管理子区'}},
								{slug: 'admin-api/applications', translations: {'zh-CN': '管理应用'}},
								{slug: 'admin-api/reports', translations: {'zh-CN': '管理举报'}},
								{slug: 'admin-api/enforcement', translations: {'zh-CN': '处置决定'}},
								{slug: 'admin-api/messages', translations: {'zh-CN': '管理消息'}},
								{slug: 'admin-api/blocklists', translations: {'zh-CN': '黑名单'}},
								{slug: 'admin-api/discovery', translations: {'zh-CN': '管理发现'}},
								{slug: 'admin-api/support-resources', translations: {'zh-CN': '支持资源'}},
								{slug: 'admin-api/system-dms', translations: {'zh-CN': '系统私信'}},
								{slug: 'admin-api/instance', translations: {'zh-CN': '管理实例'}},
								{slug: 'admin-api/gift-codes', translations: {'zh-CN': '礼物码'}},
								{slug: 'admin-api/gateway', translations: {'zh-CN': '网关控制'}},
								{slug: 'admin-api/voice', translations: {'zh-CN': '管理语音'}},
								{slug: 'admin-api/jobs', translations: {'zh-CN': '任务'}},
								{slug: 'admin-api/bulk-jobs', translations: {'zh-CN': '批量任务'}},
								{slug: 'admin-api/archives', translations: {'zh-CN': '归档'}},
								{slug: 'admin-api/search-indexes', translations: {'zh-CN': '搜索索引'}},
							],
						},
						{
							label: 'Voice',
							translations: {'zh-CN': '语音'},
							items: [
								{label: 'Overview', link: '/voice/', translations: {'zh-CN': '概览'}},
								{slug: 'http-api/calls', translations: {'zh-CN': '通话'}},
								{slug: 'http-api/streams', translations: {'zh-CN': '直播流'}},
								{slug: 'http-api/stage-instances', translations: {'zh-CN': '舞台实例'}},
								{slug: 'http-api/guild-voice-states', translations: {'zh-CN': '服务器语音状态'}},
								{slug: 'http-api/entrance-sounds', translations: {'zh-CN': '入场音效'}},
							],
						},
					],
				},
				{
					label: 'Self-hosting',
					translations: {'zh-CN': '自托管'},
					items: [
						{
							label: 'Getting started',
							translations: {'zh-CN': '入门'},
							items: ['operator', 'operator/pages', 'operator/requirements'],
						},
						{
							label: 'Install',
							translations: {'zh-CN': '安装'},
							items: [
								{slug: 'operator/docker', translations: {'zh-CN': 'Docker'}},
								{slug: 'operator/compose', translations: {'zh-CN': '不使用 rexctl 的 Compose 部署'}},
								{slug: 'operator/linux', translations: {'zh-CN': '使用 systemd 的 Linux 部署'}},
								{slug: 'operator/linux-manual', translations: {'zh-CN': '手动 Linux 部署'}},
								{slug: 'operator/kubernetes', translations: {'zh-CN': 'Kubernetes'}},
								{slug: 'operator/with-rexctl', translations: {'zh-CN': 'rexctl 助手'}},
							],
						},
						{
							collapsed: true,
							label: 'Platforms',
							translations: {'zh-CN': '平台'},
							items: [
								{slug: 'operator/platforms', translations: {'zh-CN': '全部平台'}},
								{
									collapsed: true,
									label: 'Linux',
									translations: {'zh-CN': 'Linux'},
									items: [
										{slug: 'operator/platforms/debian-ubuntu', translations: {'zh-CN': 'Debian 与 Ubuntu'}},
										{slug: 'operator/platforms/fedora-rhel', translations: {'zh-CN': 'Fedora、RHEL、Rocky 与 Alma'}},
										{slug: 'operator/platforms/arch', translations: {'zh-CN': 'Arch Linux'}},
										{slug: 'operator/platforms/raspberry-pi', translations: {'zh-CN': 'Raspberry Pi 与其他 ARM64 开发板'}},
										{slug: 'operator/platforms/nixos', translations: {'zh-CN': 'NixOS'}},
										{slug: 'operator/platforms/podman', translations: {'zh-CN': 'Podman 与 Quadlet'}},
									],
								},
								{
									collapsed: true,
									label: 'Desktop and virtual machines',
									translations: {'zh-CN': '桌面与虚拟机'},
									items: ['operator/platforms/docker-desktop', 'operator/platforms/proxmox'],
								},
								{
									collapsed: true,
									label: 'NAS and home servers',
									translations: {'zh-CN': 'NAS 与家庭服务器'},
									items: [
										{slug: 'operator/platforms/unraid', translations: {'zh-CN': 'Unraid'}},
										{slug: 'operator/platforms/truenas', translations: {'zh-CN': 'TrueNAS'}},
										{slug: 'operator/platforms/synology', translations: {'zh-CN': 'Synology'}},
										{slug: 'operator/platforms/qnap', translations: {'zh-CN': 'QNAP'}},
										{slug: 'operator/platforms/casaos', translations: {'zh-CN': 'CasaOS 与 ZimaOS'}},
										{slug: 'operator/platforms/umbrel', translations: {'zh-CN': 'Umbrel'}},
										{slug: 'operator/platforms/yunohost', translations: {'zh-CN': 'YunoHost'}},
									],
								},
								{
									collapsed: true,
									label: 'Self-hosting panels',
									translations: {'zh-CN': '自托管面板'},
									items: [
										{slug: 'operator/platforms/coolify', translations: {'zh-CN': 'Coolify'}},
										{slug: 'operator/platforms/dokploy', translations: {'zh-CN': 'Dokploy'}},
										{slug: 'operator/platforms/caprover', translations: {'zh-CN': 'CapRover'}},
										{slug: 'operator/platforms/portainer', translations: {'zh-CN': 'Portainer'}},
									],
								},
								{
									collapsed: true,
									label: 'Kubernetes',
									translations: {'zh-CN': 'Kubernetes'},
									items: [
										{slug: 'operator/platforms/k3s', translations: {'zh-CN': 'k3s'}},
										{slug: 'operator/platforms/microk8s', translations: {'zh-CN': 'MicroK8s'}},
										{slug: 'operator/platforms/talos', translations: {'zh-CN': 'Talos Linux'}},
										{slug: 'operator/platforms/managed-kubernetes', translations: {'zh-CN': '托管 Kubernetes'}},
									],
								},
								{
									collapsed: true,
									label: 'Cloud and home networks',
									translations: {'zh-CN': '云与家庭网络'},
									items: [
										{slug: 'operator/platforms/cloud-servers', translations: {'zh-CN': '云服务器'}},
										{slug: 'operator/platforms/cloudflare-tunnel', translations: {'zh-CN': '使用 Cloudflare Tunnel 的家庭部署'}},
										{slug: 'operator/platforms/tailscale', translations: {'zh-CN': '使用 Tailscale 的家庭部署'}},
									],
								},
							],
						},
						{
							label: 'Guides',
							translations: {'zh-CN': '指南'},
							items: [
								{slug: 'operator/running', translations: {'zh-CN': '日常运维'}},
								{slug: 'operator/configuration', translations: {'zh-CN': '修改设置'}},
								{slug: 'operator/backups', translations: {'zh-CN': '备份与恢复'}},
								{slug: 'operator/upgrades', translations: {'zh-CN': '升级与回滚'}},
								{slug: 'operator/reverse-proxy', translations: {'zh-CN': '反向代理与隧道'}},
								{slug: 'operator/voice-servers', translations: {'zh-CN': '语音服务器'}},
								{slug: 'operator/sign-in', translations: {'zh-CN': '登录'}},
								{slug: 'operator/bluesky', translations: {'zh-CN': 'Bluesky 账号关联'}},
								{slug: 'operator/email', translations: {'zh-CN': '邮件'}},
								{slug: 'operator/premium', translations: {'zh-CN': '付费档位销售'}},
								{slug: 'operator/upload-limits', translations: {'zh-CN': '上传限制'}},
								{slug: 'operator/multiple-instances', translations: {'zh-CN': '单机多实例'}},
								{slug: 'operator/monitoring', translations: {'zh-CN': '健康检查与日志'}},
								{slug: 'operator/moving', translations: {'zh-CN': '从旧版安装迁移'}},
								{slug: 'operator/build-from-source', translations: {'zh-CN': '从源码构建'}},
							],
						},
						{
							label: 'Reference',
							translations: {'zh-CN': '参考'},
							items: ['operator/how-it-works', 'operator/security', 'operator/settings', 'operator/rexctl'],
						},
						{
							label: 'Legal',
							translations: {'zh-CN': '法律与许可'},
							items: legalLinks,
						},
					],
				},
				{
					label: 'Downloads',
					translations: {'zh-CN': '下载'},
					items: [
						{label: 'Overview', link: '/downloads/overview/', translations: {'zh-CN': '概览'}},
						{slug: 'downloads/desktop', translations: {'zh-CN': '桌面客户端构建'}},
						{slug: 'downloads/linux-repositories', translations: {'zh-CN': 'Linux 软件源'}},
					],
				},
			],
			social: [
				{
					href: 'https://github.com/TY-China/ReOverChat',
					icon: 'github',
					label: 'GitHub',
				},
			],
			tableOfContents: {maxHeadingLevel: 2, minHeadingLevel: 2},
			title: 'ReOverChat 文档',

			locales: {
				root: {label: 'English', lang: 'en'},
				'zh-cn': {label: '简体中文', lang: 'zh-CN'},
			},
			defaultLocale: 'root',
		}),
		mdx(),
		lowPriorityModuleScripts(),
	],
	markdown: {
		processor: unified({
			smartypants: false,
			remarkPlugins: [remarkReleaseVersion(() => newestRelease())],
			rehypePlugins: [
				rehypeRootRelativeLinkPrefix(basePath),
				rehypeInlineCode(),
				rehypeTableColumnWidths(),
				rehypeHeadingContext(),
			],
		}),
	},
	output: 'static',
	redirects: staticRedirects,
	publicDir: path.join(staticDirectory, 'web'),
	site: docsEndpoint.origin,
	server: {
		allowedHosts: [docsBaseDomain()],
		host: docsListenHost(),
		port: docsListenPort(),
	},
	vite: {
		resolve: {
			alias: {
				'@': fileURLToPath(new URL('./src', import.meta.url)),
			},
		},
		server: {
			fs: {
				deny: [
					'.env',
					'.env.*',
					'*.{crt,pem,key,p12,pfx,cer,der}',
					'.npmrc',
					'.yarnrc.yml',
					'**/.git/**',
					'**/.fluxer/**',
					'**/.devcontainer/**',
					'**/.ssh/**',
					'**/.aws/**',
					'**/.envrc',
					'**/*.{toml,yaml,yml}',
					'**/*.{sqlite,sqlite3,db}',
				],
			},
			ws: resolveViteDevWebSocket({endpoint: docsEndpoint, path: resolveDocsWebSocketPath(basePath)}),
		},
	},
});

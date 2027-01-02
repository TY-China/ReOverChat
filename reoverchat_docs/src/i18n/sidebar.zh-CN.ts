// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Simplified Chinese labels for the documentation sidebar.
// Keys are either a sidebar group label (English) or a docs slug (e.g.
// `http-api/gateway`). Used by `scripts/ApplySidebarI18n.ts` to inject
// `translations` into astro.config.ts.
//
// Terminology follows docs-site/glossary.zh-CN.md (Guild 服务器, Channel 频道,
// Thread 子区, Snowflake 雪花 ID, Gateway 网关, Webhook 保留英文等).

export const sidebarGroupLabels: Record<string, string> = {
	API: 'API',
	'Getting started': '入门',
	Topics: '主题',
	'HTTP API': 'HTTP API',
	Users: '用户',
	Messaging: '消息',
	Guilds: '服务器',
	'Discovery and content': '发现与内容',
	Commerce: '商业与付费',
	'Experiments and themes': '实验性与主题',
	Safety: '举报与安全',
	Gateway: '网关',
	'Media Proxy': '媒体代理',
	'Admin API': '管理 API',
	Voice: '语音',
	'Self-hosting': '自托管',
	'Getting started ': '入门',
	Install: '安装',
	Platforms: '平台',
	Linux: 'Linux',
	'Desktop and virtual machines': '桌面与虚拟机',
	'NAS and home servers': 'NAS 与家庭服务器',
	'Self-hosting panels': '自托管面板',
	Kubernetes: 'Kubernetes',
	'Cloud and home networks': '云与家庭网络',
	Guides: '指南',
	Reference: '参考',
	Legal: '法律与许可',
	Downloads: '下载',
};

export const sidebarSlugLabels: Record<string, string> = {
	// Getting started / top-level
	authentication: '认证',
	snowflakes: '雪花 ID',
	contributing: '贡献指南',
	'development-environment': '搭建开发环境',
	'code-of-conduct': '行为准则',

	// Topics
	'http-api/errors': '错误',
	'topics/rate-limits': '速率限制',
	'topics/announcement-channels': '公告频道',
	'http-api/permissions': '角色与权限',
	'topics/captcha': 'CAPTCHA 验证处理',
	'topics/uploads': '附件上传',
	'topics/locales': '语言区域',
	'http-api/deployment-availability': '部署可用性',

	// HTTP API
	'http-api/instance': '实例',
	'http-api/authentication': '认证资源',
	'http-api/gateway': '网关',
	'http-api/oauth2': 'OAuth2',
	'http-api/applications': '应用',
	'http-api/connections': '连接',

	// Users
	'http-api/users': '用户',
	'http-api/users/current-user': '当前用户',
	'http-api/users/settings': '用户设置',
	'http-api/users/settings-protobuf': '用户设置 Protobuf',
	'http-api/users/email-and-password': '邮箱与密码修改',
	'http-api/users/mfa': '多因素认证',
	'http-api/users/relationships': '关系',
	'http-api/users/notes': '用户备注',
	'http-api/users/private-channels': '私密频道',
	'http-api/users/push-notifications': '推送通知',
	'http-api/users/content': '用户内容收藏',
	'http-api/users/gifts': '礼物清单',
	'http-api/users/data-harvest': '数据导出',

	// Messaging
	'http-api/channels': '频道',
	'http-api/messages': '消息',
	'http-api/polls': '投票',
	'http-api/threads': '子区',
	'http-api/thread-members': '子区成员',
	'http-api/forums': '论坛频道',
	'http-api/read-states': '已读状态',
	'http-api/favorites': '收藏',
	'http-api/memes': '表情包',
	'http-api/gifs': 'GIF',
	'http-api/webhooks': 'Webhook',

	// Guilds
	'http-api/guilds': '服务器',
	'http-api/guild-channels': '服务器频道',
	'http-api/guild-members': '服务器成员',
	'http-api/guild-member-search': '服务器成员搜索',
	'http-api/guild-moderation': '服务器审核',
	'http-api/guild-emojis': '服务器表情',
	'http-api/guild-stickers': '服务器贴纸',
	'http-api/soundboard': '音板',
	'http-api/expressions': '表情与贴纸',
	'http-api/guild-audit-logs': '服务器审计日志',

	// Gateway
	'gateway/overview': '网关概览',
	'gateway/commands': '客户端命令',
	'gateway/events': '网关事件',
	'gateway/event-filtering': '事件过滤',
	'gateway/threads': '网关子区',
	'gateway/limits-and-rate-limits': '限制与速率限制',
	'gateway/opcodes-and-close-codes': '操作码与关闭码',

	// Media proxy
	'media-proxy/overview': '媒体代理概览',
	'media-proxy/routes': '读取与资源路由',
	'media-proxy/transformations': '图片与视频转换',
	'media-proxy/upload-relay': '上传中继',
	'media-proxy/responses-and-limits': '响应与限制',

	// Admin API
	'admin-api/api-keys': '管理 API 密钥',
	'admin-api/users': '管理用户',
	'admin-api/guilds': '管理服务器',
	'admin-api/badges': '管理徽章',
	'admin-api/threads': '管理子区',
	'admin-api/applications': '管理应用',
	'admin-api/reports': '管理举报',
	'admin-api/enforcement': '处置决定',
	'admin-api/messages': '管理消息',
	'admin-api/blocklists': '黑名单',
	'admin-api/discovery': '管理发现',
	'admin-api/support-resources': '支持资源',
	'admin-api/system-dms': '系统私信',
	'admin-api/instance': '管理实例',
	'admin-api/gift-codes': '礼物码',
	'admin-api/gateway': '网关控制',
	'admin-api/voice': '管理语音',
	'admin-api/jobs': '任务',
	'admin-api/bulk-jobs': '批量任务',
	'admin-api/archives': '归档',
	'admin-api/search-indexes': '搜索索引',

	// Voice
	'http-api/calls': '通话',
	'http-api/streams': '直播流',
	'http-api/stage-instances': '舞台实例',
	'http-api/guild-voice-states': '服务器语音状态',
	'http-api/entrance-sounds': '入场音效',

	// Self-hosting
	'operator/docker': 'Docker',
	'operator/compose': '不使用 rexctl 的 Compose 部署',
	'operator/linux': '使用 systemd 的 Linux 部署',
	'operator/linux-manual': '手动 Linux 部署',
	'operator/kubernetes': 'Kubernetes',
	'operator/with-rexctl': 'rexctl 助手',

	// Platforms
	'operator/platforms/debian-ubuntu': 'Debian 与 Ubuntu',
	'operator/platforms/fedora-rhel': 'Fedora、RHEL、Rocky 与 Alma',
	'operator/platforms/arch': 'Arch Linux',
	'operator/platforms/raspberry-pi': 'Raspberry Pi 与其他 ARM64 开发板',
	'operator/platforms/nixos': 'NixOS',
	'operator/platforms/podman': 'Podman 与 Quadlet',
	'operator/platforms/docker-desktop': 'macOS 与 Windows 上的 Docker Desktop',
	'operator/platforms/proxmox': 'Proxmox VE',
	'operator/platforms/unraid': 'Unraid',
	'operator/platforms/truenas': 'TrueNAS',
	'operator/platforms/synology': 'Synology',
	'operator/platforms/qnap': 'QNAP',
	'operator/platforms/casaos': 'CasaOS 与 ZimaOS',
	'operator/platforms/umbrel': 'Umbrel',
	'operator/platforms/yunohost': 'YunoHost',
	'operator/platforms/coolify': 'Coolify',
	'operator/platforms/dokploy': 'Dokploy',
	'operator/platforms/caprover': 'CapRover',
	'operator/platforms/portainer': 'Portainer',
	'operator/platforms/k3s': 'k3s',
	'operator/platforms/microk8s': 'MicroK8s',
	'operator/platforms/talos': 'Talos Linux',
	'operator/platforms/managed-kubernetes': '托管 Kubernetes',
	'operator/platforms/cloud-servers': '云服务器',
	'operator/platforms/cloudflare-tunnel': '使用 Cloudflare Tunnel 的家庭部署',
	'operator/platforms/tailscale': '使用 Tailscale 的家庭部署',
	'operator/platforms': '全部平台',

	// Guides
	'operator/running': '日常运维',
	'operator/configuration': '修改设置',
	'operator/backups': '备份与恢复',
	'operator/upgrades': '升级与回滚',
	'operator/reverse-proxy': '反向代理与隧道',
	'operator/voice-servers': '语音服务器',
	'operator/sign-in': '登录',
	'operator/bluesky': 'Bluesky 账号关联',
	'operator/email': '邮件',
	'operator/premium': '付费档位销售',
	'operator/upload-limits': '上传限制',
	'operator/multiple-instances': '单机多实例',
	'operator/monitoring': '健康检查与日志',
	'operator/moving': '从旧版安装迁移',
	'operator/build-from-source': '从源码构建',

	// Reference
	'operator/how-it-works': '架构',
	'operator/security': '安全与支持',
	'operator/settings': '设置参考',
	'operator/rexctl': 'rexctl 命令',
	'operator/pages': '全部页面',
	'operator/fluxer-voice': 'ReOverChat 语音服务器',
	'operator': '自托管 ReOverChat',
	'operator/index': '自托管入门',
	'operator/requirements': '环境要求',

	// Downloads
	'downloads/desktop': '桌面客户端构建',
	'downloads/linux-repositories': 'Linux 软件源',
	'downloads/overview': '下载概览',
};

export const sidebarLinkLabels: Record<string, string> = {
	Introduction: '简介',
	Overview: '概览',
};

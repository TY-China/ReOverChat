// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Minimal UI-string catalogue for the custom docs components (Header, Sidebar,
// 404 etc.). Starlight's own UI strings come from its built-in translations.

export type UiKey =
	| 'docs'
	| 'docsSections'
	| 'leavesDocs'
	| 'openApp'
	| 'docsTitleSuffix'
	| 'appearance'
	| 'language'
	| 'sidebarOverview'
	| 'updated'
	| 'editOnGitHub'
	| 'pagesInSection';

const en: Record<UiKey, string> = {
	docs: 'docs',
	docsSections: 'Docs sections',
	leavesDocs: '(leaves the docs)',
	openApp: 'Open ReOverChat',
	docsTitleSuffix: 'docs',
	appearance: 'Appearance',
	language: 'Language',
	sidebarOverview: 'Overview',
	updated: 'Updated',
	editOnGitHub: 'Edit on GitHub',
	pagesInSection: 'Pages in this section',
};

const zhCN: Record<UiKey, string> = {
	docs: '文档',
	docsSections: '文档分区',
	leavesDocs: '（离开文档）',
	openApp: '打开 ReOverChat',
	docsTitleSuffix: '文档',
	appearance: '外观',
	language: '语言',
	sidebarOverview: '概览',
	updated: '更新于',
	editOnGitHub: '在 GitHub 上编辑',
	pagesInSection: '本节页面',
};

export function t(lang: string | undefined, key: UiKey): string {
	if (lang === 'zh-CN') return zhCN[key];
	return en[key];
}

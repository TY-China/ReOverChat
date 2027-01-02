// SPDX-License-Identifier: AGPL-3.0-or-later

export type SectionLabel = 'API' | 'Self-hosting' | 'Downloads';

export interface Section {
	readonly label: SectionLabel;
	readonly href: string;
}

/** Locale prefixes used by the docs site (Starlight `locales` config). */
export const LOCALE_PREFIXES = ['zh-cn'] as const;

export const sections: ReadonlyArray<Section> = [
	{label: 'API', href: '/http-api/'},
	{label: 'Self-hosting', href: '/operator/'},
	{label: 'Downloads', href: '/downloads/overview/'},
];

/** Display labels for the top-level sections, per language. */
const sectionLabels: Record<string, Record<SectionLabel, string>> = {
	en: {API: 'API', 'Self-hosting': 'Self-hosting', Downloads: 'Downloads'},
	'zh-CN': {API: 'API', 'Self-hosting': '自托管', Downloads: '下载'},
};

export function stripLocale(id: string): string {
	for (const prefix of LOCALE_PREFIXES) {
		if (id === prefix) return '';
		if (id.startsWith(`${prefix}/`)) return id.slice(prefix.length + 1);
	}
	return id;
}

/** The locale prefix of a content id, or undefined for the root (English) locale. */
export function localeOf(id: string): string | undefined {
	for (const prefix of LOCALE_PREFIXES) {
		if (id === prefix || id.startsWith(`${prefix}/`)) return prefix;
	}
	return undefined;
}

/** Map a BCP-47 language tag to the Starlight locale prefix (undefined for root). */
export function localePrefix(lang: string | undefined): string | undefined {
	if (lang === 'zh-CN') return 'zh-cn';
	return undefined;
}

export function sectionLabel(label: SectionLabel, lang: string | undefined): string {
	return sectionLabels[lang ?? 'en']?.[label] ?? label;
}

/** Map any localized section label back to its SectionLabel. */
export function sectionOfLabel(label: string): SectionLabel | undefined {
	for (const labels of Object.values(sectionLabels)) {
		for (const [key, value] of Object.entries(labels)) {
			if (value === label) return key as SectionLabel;
		}
	}
	return undefined;
}

export function sectionHref(href: string, lang: string | undefined): string {
	if (!lang || lang === 'en') return href;
	return `/${lang}${href}`;
}

export function isHome(id: string): boolean {
	const base = stripLocale(id);
	return base === '' || base === 'index';
}

export function isNotFound(id: string): boolean {
	return stripLocale(id) === '404';
}

export function sectionOf(id: string): SectionLabel | undefined {
	const base = stripLocale(id);
	if (base === '' || base === 'index' || base === '404') {
		return undefined;
	}
	if (base === 'operator' || base.startsWith('operator/')) {
		return 'Self-hosting';
	}
	if (base.startsWith('downloads/')) {
		return 'Downloads';
	}
	return 'API';
}

export function withBase(href: string): string {
	if (!href.startsWith('/')) {
		return href;
	}
	return `${import.meta.env.BASE_URL.replace(/\/$/, '')}${href}`;
}

export function sectionOfHref(href: string): SectionLabel | undefined {
	const base = import.meta.env.BASE_URL.replace(/\/$/, '');
	const path = href.startsWith(base) ? href.slice(base.length) : href;
	return sectionOf(path.replace(/^\/+|\/+$/g, ''));
}

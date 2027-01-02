// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Section helpers for the single-language (Simplified Chinese) docs site.
// The site is served at the root of the docs base (e.g. /docs/); the legacy
// /docs/zh-cn/... URLs are redirected to the same content by the build.

export type SectionLabel = 'API';

export interface Section {
	readonly label: SectionLabel;
	readonly href: string;
}

/** Legacy locale prefixes kept only for content ids (there is one locale now). */
export const LOCALE_PREFIXES = ['zh-cn'] as const;

export const sections: ReadonlyArray<Section> = [{label: 'API', href: '/http-api/'}];

/** Display labels for the top-level sections. */
const sectionLabels: Record<string, Record<SectionLabel, string>> = {
	'zh-CN': {API: 'API'},
	en: {API: 'API'},
};

export function stripLocale(id: string): string {
	for (const prefix of LOCALE_PREFIXES) {
		if (id === prefix) return '';
		if (id.startsWith(`${prefix}/`)) return id.slice(prefix.length + 1);
	}
	return id;
}

/** The locale prefix of a content id, or undefined for the root locale. */
export function localeOf(id: string): string | undefined {
	for (const prefix of LOCALE_PREFIXES) {
		if (id === prefix || id.startsWith(`${prefix}/`)) return prefix;
	}
	return undefined;
}

export function sectionLabel(label: SectionLabel, lang: string | undefined): string {
	return sectionLabels[lang ?? 'zh-CN']?.[label] ?? label;
}

export function sectionHref(href: string, _lang: string | undefined): string {
	return href;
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

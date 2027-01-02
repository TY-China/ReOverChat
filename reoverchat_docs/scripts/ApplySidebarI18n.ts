// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Inject zh-CN sidebar labels (src/i18n/sidebar.zh-CN.ts) into the Starlight
// `sidebar` config in astro.config.ts.
//
//   - group `{label: 'X', ...}`     -> add `translations: {'zh-CN': '...'}`
//   - shorthand slug `'a/b'`        -> `{slug: 'a/b', translations: {'zh-CN': '...'}}`
//   - link `{label: 'Y', link: '..'}` -> add `translations: {'zh-CN': '...'}`
//
// Idempotent: running it again replaces existing translations.
// Usage: npx tsx scripts/ApplySidebarI18n.ts [--check]

import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sidebarGroupLabels, sidebarLinkLabels, sidebarSlugLabels} from '../src/i18n/sidebar.zh-CN.ts';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(docsRoot, 'astro.config.ts');
const check = process.argv.includes('--check');

type Row =
	| {kind: 'group'; label: string; indent: string}
	| {kind: 'slug'; slug: string; indent: string}
	| {kind: 'link'; label: string; link: string; indent: string};

function parseBlock(block: string): {rows: Row[]} {
	const rows: Row[] = [];
	for (const raw of block.split('\n')) {
		const trimmed = raw.trim();
		const indentMatch = raw.match(/^\s*/);
		const indent = indentMatch ? indentMatch[0] : '';
		let m: RegExpMatchArray | null;
		if ((m = trimmed.match(/^label: '(.*)',$/))) {
			rows.push({kind: 'group', label: m[1]!, indent});
			continue;
		}
		if ((m = trimmed.match(/^\{label: '(.*)', link: '(.*)'\},$/))) {
			rows.push({kind: 'link', label: m[1]!, link: m[2]!, indent});
			continue;
		}
		if ((m = trimmed.match(/^'(.*)',$/))) {
			rows.push({kind: 'slug', slug: m[1]!, indent});
		}
	}
	return {rows};
}

function main(): void {
	const source = readFileSync(configPath, 'utf-8');
	const start = source.indexOf('\t\t\tsidebar: [');
	const end = source.indexOf('\t\t\tsocial:', start);
	if (start === -1 || end === -1) throw new Error('sidebar block not found');
	const block = source.slice(start, end);
	const {rows} = parseBlock(block);

	// Validate coverage before touching the file.
	const missing: string[] = [];
	for (const row of rows) {
		if (row.kind === 'group' && !(row.label in sidebarGroupLabels)) missing.push(`group ${row.label}`);
		if (row.kind === 'slug' && !(row.slug in sidebarSlugLabels)) missing.push(`slug ${row.slug}`);
		if (row.kind === 'link' && !(row.label in sidebarLinkLabels)) missing.push(`link ${row.label}`);
	}
	if (missing.length) {
		console.error('Missing zh-CN sidebar labels:\n  ' + missing.join('\n  '));
		process.exit(1);
	}

	// Transform line by line, keeping indentation and order.
	const out: string[] = [];
	for (const raw of block.split('\n')) {
		const trimmed = raw.trim();
		const indent = (raw.match(/^\s*/) ?? [''])[0];
		let m: RegExpMatchArray | null;
		if ((m = trimmed.match(/^label: '(.*)',$/))) {
			const label = m[1]!;
			const zh = sidebarGroupLabels[label];
			out.push(`${indent}label: '${label}',`);
			out.push(`${indent}translations: {'zh-CN': '${zh}'},`);
			continue;
		}
		if ((m = trimmed.match(/^\{label: '(.*)', link: '(.*)'\},$/))) {
			const [, label, link] = m;
			const zh = sidebarLinkLabels[label!]!;
			out.push(`${indent}{label: '${label}', link: '${link}', translations: {'zh-CN': '${zh}'}},`);
			continue;
		}
		if ((m = trimmed.match(/^'(.*)',$/))) {
			const slug = m[1]!;
			const zh = sidebarSlugLabels[slug]!;
			out.push(`${indent}{slug: '${slug}', translations: {'zh-CN': '${zh}'}},`);
			continue;
		}
		// preserve existing inline translations for groups (idempotency: skip a
		// lone translations line that directly follows a group label line)
		if (/^translations: \{'zh-CN': '.*'\},$/.test(trimmed)) {
			// handled by the label line; drop stale line
			continue;
		}
		out.push(raw);
	}
	const next = source.slice(0, start) + out.join('\n') + source.slice(end);
	if (next === source) {
		console.log('astro.config.ts sidebar is already up to date');
		return;
	}
	if (check) {
		console.error('astro.config.ts sidebar is out of date; run `tsx scripts/ApplySidebarI18n.ts`');
		process.exit(1);
	}
	writeFileSync(configPath, next, 'utf-8');
	console.log(`updated sidebar translations (${rows.length} entries)`);
}

main();

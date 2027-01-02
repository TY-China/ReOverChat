// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Print heading -> slug ids for a docs file (same algorithm Starlight uses for
// heading anchors: github-slugger over the heading text).
//
// Usage: npx tsx scripts/HeadingSlugs.ts src/content/docs/gateway/overview.md
//        npx tsx scripts/HeadingSlugs.ts --check   (verify zh-cn anchors exist)

import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

// github-slugger is a transitive dependency; resolve it through astro.
const require = createRequire(import.meta.url);
const astroEntry = require.resolve('astro');
const GithubSlugger = require(require.resolve('github-slugger', {paths: [path.dirname(astroEntry)]})).default;

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(docsRoot, 'src', 'content', 'docs');

export interface Heading {
	level: number;
	text: string;
	slug: string;
}

/** Extract markdown headings outside code fences (very small subset is fine here). */
export function headingsOf(source: string): Heading[] {
	const out: Heading[] = [];
	const slugger = new GithubSlugger();
	let inFence = false;
	let inFrontmatter = false;
	let first = true;
	for (const line of source.split('\n')) {
		const trimmed = line.trim();
		if (first && trimmed === '---') {
			inFrontmatter = true;
			first = false;
			continue;
		}
		first = false;
		if (inFrontmatter) {
			if (trimmed === '---') inFrontmatter = false;
			continue;
		}
		if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
			inFence = !inFence;
			continue;
		}
		if (inFence) continue;
		const m = trimmed.match(/^(#{2,4})\s+(.*)$/);
		if (!m) continue;
		// strip inline code backticks and JSX/HTML tags for the slug
		const text = m[2]!
			.replace(/`([^`]*)`/g, '$1')
			.replace(/<[^>]+>/g, '')
			.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
			.trim();
		out.push({level: m[1]!.length, text: m[2]!.trim(), slug: slugger.slug(text)});
	}
	return out;
}

function main(): void {
	const args = process.argv.slice(2);
	if (args[0] === '--check') {
		// For each zh-cn file, ensure every English heading slug has a matching anchor.
		let missing = 0;
		const zhRoot = path.join(docsDir, 'zh-cn');
		const list: string[] = [];
		const walk = (dir: string) => {
			for (const entry of readdir(dir)) {
				const full = path.join(dir, entry);
				if (stat(full).isDirectory()) walk(full);
				else if (/\.(md|mdx)$/.test(entry)) list.push(full);
			}
		};
		walk(zhRoot);
		for (const zhFile of list) {
			const rel = path.relative(zhRoot, zhFile);
			const enFile = path.join(docsDir, rel);
			let en: string;
			try {
				en = readFileSync(enFile, 'utf-8');
			} catch {
				continue;
			}
			const zh = readFileSync(zhFile, 'utf-8');
			for (const h of headingsOf(en)) {
				if (!zh.includes(`id="${h.slug}"`)) {
					console.log(`missing anchor ${h.slug} in zh-cn/${rel.split(path.sep).join('/')}`);
					missing++;
				}
			}
		}
		console.log(`missing anchors: ${missing}`);
		if (missing > 0) process.exit(1);
		return;
	}
	for (const arg of args) {
		const source = readFileSync(arg, 'utf-8');
		for (const h of headingsOf(source)) {
			console.log(`${'#'.repeat(h.level)} ${h.slug}\t${h.text}`);
		}
	}
}

import {readdirSync as readdir, statSync as stat} from 'node:fs';

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
	main();
}

// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Ensure every translated zh-cn page keeps the heading anchor ids of the
// English original (cross-page links such as `/#authorisation-schemes` keep
// working after translation).
//
// English heading ids are read from the built English HTML (distDir, default
// .build-dist). For each zh-cn markdown file that has an English counterpart,
// the script walks h2/h3 headings in order and inserts `<a id="..."></a>`
// lines for any missing id just before its heading.
//
// Usage: npx tsx scripts/EnsureZhAnchors.ts [--write] [--dist .build-dist]

import {readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(docsRoot, 'src', 'content', 'docs');
const zhDir = path.join(docsDir, 'zh-cn');
const args = process.argv.slice(2);
const write = args.includes('--write');
const distIdx = args.indexOf('--dist');
const distDir = path.resolve(docsRoot, distIdx === -1 ? '.build-dist' : args[distIdx + 1]!);

function headingIds(html: string): string[] {
	const ids: string[] = [];
	const re = /<h[23] id="([^"]+)"/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(html))) {
		if (m[1] !== 'starlight__on-this-page') ids.push(m[1]!);
	}
	return ids;
}

function walk(dir: string): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = path.join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...walk(full));
		else if (/\.(md|mdx)$/.test(entry)) out.push(full);
	}
	return out;
}

interface HeadingLine {
	lineIndex: number;
	level: number;
	text: string;
}

function headingLines(lines: string[]): HeadingLine[] {
	const out: HeadingLine[] = [];
	let inFence = false;
	let inFrontmatter = false;
	let first = true;
	lines.forEach((raw, i) => {
		const t = raw.trim();
		if (first && t === '---') {
			inFrontmatter = true;
			first = false;
			return;
		}
		first = false;
		if (inFrontmatter) {
			if (t === '---') inFrontmatter = false;
			return;
		}
		if (t.startsWith('```') || t.startsWith('~~~')) {
			inFence = !inFence;
			return;
		}
		if (inFence) return;
		const m = t.match(/^(#{2,3})\s+(.*)$/);
		if (m) out.push({lineIndex: i, level: m[1]!.length, text: m[2]!});
	});
	return out;
}

function slugOf(text: string): string {
	return text
		.replace(/<[^>]+>/g, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\-_ ]/gu, '')
		.replace(/ /g, '-');
}

let inserted = 0;
let filesChanged = 0;
let mismatched = 0;

for (const zhFile of walk(zhDir)) {
	const rel = path.relative(zhDir, zhFile);
	const enHtmlPath = path.join(distDir, rel.replace(/\.(md|mdx)$/, ''), 'index.html');
	let enHtml: string;
	try {
		enHtml = readFileSync(enHtmlPath, 'utf-8');
	} catch {
		continue;
	}
	const enIds = headingIds(enHtml);
	const content = readFileSync(zhFile, 'utf-8');
	const eol = content.includes('\r\n') ? '\r\n' : '\n';
	const lines = content.split(/\r?\n/);
	const hs = headingLines(lines);
	if (hs.length !== enIds.length) {
		console.log(`heading count mismatch (${hs.length} != ${enIds.length}): zh-cn/${rel}`);
		mismatched++;
		continue;
	}
	const existingIds = new Set([...content.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
	const inserts: Array<{at: number; id: string}> = [];
	for (let k = 0; k < hs.length; k++) {
		const id = enIds[k]!;
		if (existingIds.has(id)) continue;
		// The heading text itself may slugify to the same id (e.g. THREAD_CREATE -> thread_create).
		if (slugOf(hs[k]!.text) === id) continue;
		inserts.push({at: hs[k]!.lineIndex, id});
	}
	if (inserts.length === 0) continue;
	// insert from bottom to top to keep indices valid
	for (const ins of inserts.sort((a, b) => b.at - a.at)) {
		const anchor = `<a id="${ins.id}"></a>`;
		// put the anchor on its own line right before the heading, followed by a blank line
		lines.splice(ins.at, 0, anchor, '');
		inserted++;
	}
	if (write) {
		writeFileSync(zhFile, lines.join(eol), 'utf-8');
		filesChanged++;
	}
	console.log(`added ${inserts.length} anchor(s) in zh-cn/${rel}`);
}

console.log(`\nanchors to insert: ${inserted}${write ? ` (written to ${filesChanged} files)` : ' (dry-run; pass --write)'}`);
if (mismatched) process.exit(1);

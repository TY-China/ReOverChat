// SPDX-License-Identifier: AGPL-3.0-or-later
//
// One-off brand replacement for the ReOverChat docs content.
// Usage: npx tsx scripts/BrandDocs.ts [--dry-run]
//
// Rules (see docs/BRANDING.md and reoverchat_docs/UPSTREAM.md):
//   - Replace the user-facing product name "Fluxer" -> "ReOverChat".
//   - Keep: fenced/inline code, URLs and link targets, SPDX/copyright headers,
//     FLUXER_* env vars, API paths, protocol fields, upstream URLs and links,
//     and upstream proper names (Fluxer Platform AB, Fluxer Labs,
//     Fluxer Feedback, Fluxer Developers, fluxer.com, fluxer.gg, fluxer.dev).
//   - Do not touch anything inside `---` frontmatter except textual fields
//     (title, description, head.content).

import {readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = path.join(docsRoot, 'src', 'content', 'docs');
const dryRun = process.argv.includes('--dry-run');

// Upstream proper names that must not be renamed.
const PROTECTED_NAMES = [
	'Fluxer Platform AB',
	'Fluxer Labs',
	'Fluxer Feedback',
	'Fluxer Developers',
	'Fluxer community guidelines',
];

// HTTP header names are internal identifiers and stay as-is, even when they
// appear in plain text (e.g. a field table cell such as "X-Fluxer-Features?").
const PROTECTED_HEADER_RE = /X-Fluxer-[A-Za-z-]+/g;

function replaceFluxerInProse(text: string): string {
	const keep: string[] = [];
	const hold = (value: string): string => {
		keep.push(value);
		return `\u0000${keep.length - 1}\u0000`;
	};
	let result = text.replace(PROTECTED_HEADER_RE, (m) => hold(m));
	for (const name of PROTECTED_NAMES) {
		result = result.split(name).join(hold(name));
	}
	result = result.replace(/\bFluxer('s)?\b/g, (_match, possessive?: string) => `ReOverChat${possessive ?? ''}`);
	result = result.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => keep[Number(index)] ?? '');
	return result;
}

/**
 * Replace in a single line of Markdown, skipping inline code and link targets.
 */
function replaceLine(line: string): {line: string; changes: number} {
	let changes = 0;
	let out = '';
	let i = 0;
	const n = line.length;

	while (i < n) {
		const ch = line[i];
		if (ch === '`') {
			// copy the entire inline code span verbatim
			let j = i + 1;
			while (j < n && line[j] !== '`') j++;
			const span = line.slice(i, Math.min(j + 1, n));
			out += span;
			i = j + 1;
			continue;
		}
		if (ch === '[') {
			// find matching ] then check for (target)
			const close = line.indexOf(']', i + 1);
			if (close !== -1 && line[close + 1] === '(') {
				const endParen = line.indexOf(')', close + 2);
				if (endParen !== -1) {
					const label = line.slice(i + 1, close);
					const target = line.slice(close + 2, endParen);
					const newLabel = replaceFluxerInProse(label);
					if (newLabel !== label) changes++;
					out += `[${newLabel}](${target})`;
					i = endParen + 1;
					continue;
				}
			}
		}
		// copy one char, or a run until next special char
		let j = i + 1;
		while (j < n && line[j] !== '`' && line[j] !== '[') j++;
		const chunk = line.slice(i, j);
		// protect URLs inside prose chunks
		const replaced = chunk.replace(/(https?:\/\/[^\s)>\]`]+)|([^\s]+)/g, (m) => {
			if (/^https?:\/\//.test(m)) return m;
			return m;
		});
		const afterUrls = replaced.replace(/(https?:\/\/[^\s)>\]`]+)/g, (m) => `\u0001${m}\u0001`);
		const newChunk = replaceFluxerInProse(afterUrls).replace(/\u0001([^\u0001]+)\u0001/g, '$1');
		if (newChunk !== chunk) changes++;
		out += newChunk;
		i = j;
	}
	return {line: out, changes};
}

function processFile(filePath: string): {changed: boolean; lines: number} {
	const original = readFileSync(filePath, 'utf-8');
	const lines = original.split('\n');
	let inFence = false;
	let inFrontmatter = false;
	let frontmatterDone = false;
	let changes = 0;
	const out: string[] = [];

	for (let idx = 0; idx < lines.length; idx++) {
		const line = lines[idx]!;
		const trimmed = line.trim();

		// frontmatter tracking
		if (idx === 0 && trimmed === '---') {
			inFrontmatter = true;
			out.push(line);
			continue;
		}
		if (inFrontmatter) {
			if (trimmed === '---') {
				inFrontmatter = false;
				frontmatterDone = true;
				out.push(line);
				continue;
			}
			// only touch title/description/head content (textual fields)
			if (/^\s*(title|description|content):\s/.test(line) && line.includes('Fluxer')) {
				const eol = line.endsWith('\r') ? '\r' : '';
				const body = eol ? line.slice(0, -1) : line;
				const m = body.match(/^(\s*(?:title|description|content):\s*)(.*)$/);
				if (m) {
					const replaced = replaceFluxerInProse(m[2]!);
					if (replaced !== m[2]) changes++;
					out.push(`${m[1]}${replaced}${eol}`);
					continue;
				}
			}
			out.push(line);
			continue;
		}

		// code fence toggling
		if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
			inFence = !inFence;
			out.push(line);
			continue;
		}
		if (inFence) {
			out.push(line);
			continue;
		}

		// SPDX / copyright lines are never changed
		if (line.includes('SPDX-License-Identifier') || /^\s*\/\/.*Copyright/.test(line)) {
			out.push(line);
			continue;
		}

		const {line: newLine, changes: c} = replaceLine(line);
		changes += c;
		out.push(newLine);
	}

	if (changes === 0) return {changed: false, lines: 0};
	if (!dryRun) writeFileSync(filePath, out.join('\n'), 'utf-8');
	return {changed: true, lines: changes};
}

function walk(dir: string): string[] {
	const files: string[] = [];
	if (dir.endsWith(path.sep + 'zh-cn')) return files; // translations are authored by hand
	for (const entry of readdirSync(dir)) {
		const full = path.join(dir, entry);
		if (statSync(full).isDirectory()) files.push(...walk(full));
		else if (/\.(md|mdx)$/.test(entry)) files.push(full);
	}
	return files;
}

const files = walk(contentDir);
let changedFiles = 0;
let changedLines = 0;
for (const f of files) {
	const {changed, lines} = processFile(f);
	if (changed) {
		changedFiles++;
		changedLines += lines;
		if (dryRun) console.log(`would change ${path.relative(docsRoot, f)} (${lines})`);
	}
}
console.log(`${dryRun ? '[dry-run] ' : ''}files changed: ${changedFiles}, line hits: ${changedLines}`);

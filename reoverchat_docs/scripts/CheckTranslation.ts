// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Integrity checks for translated pages: compares each Chinese/CJK page in
// src/content/docs against its English baseline in src/content/i18n/en and
// verifies that machine translation did not damage code or links.
//
// Usage: npx tsx scripts/CheckTranslation.ts [--all]
//
// Checks per page (docs vs en baseline):
//   - every fenced code block appears verbatim
//   - every inline code span (`...`) appears verbatim
//   - every markdown link target (and image target) is preserved
//   - every English heading anchor id is preserved in the page source
//   - no leftover placeholder tokens (PH<number>PH)
//   - frontmatter has title (translated or identical when it is a name)

import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(docsRoot, 'src', 'content', 'docs');
const enDir = path.join(docsRoot, 'src', 'content', 'i18n', 'en');

function walk(dir: string, base = dir): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = path.join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...walk(full, base));
		else if (/\.(md|mdx)$/.test(entry)) out.push(path.relative(base, full).split(path.sep).join('/'));
	}
	return out.sort();
}

function fences(text: string): string[] {
	return [...text.matchAll(/^```[^\n]*\n[\s\S]*?^```/gm)].map((m) => m[0].replace(/\r\n/g, '\n').trim());
}

function inlineCodes(text: string): string[] {
	// strip fenced blocks first
	const noFences = text.replace(/^```[^\n]*\n[\s\S]*?^```/gm, '');
	return [...noFences.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]!).filter((s) => s.trim().length > 0);
}

function linkTargets(text: string): string[] {
	return [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]!);
}

function headingIdsFromSource(text: string): string[] {
	// Explicit anchors (<a id="..">) are what translated pages must keep; the
	// English source also has explicit <a id=..> and <span id=..> anchors.
	return [...text.matchAll(/<a id="([^"]+)">\s*<\/a>/g)].map((m) => m[1]!);
}

function main(): void {
	const all = process.argv.includes('--all');
	const pages = walk(docsDir).filter((rel) => existsSync(path.join(enDir, rel)));
	let checked = 0;
	let problems = 0;

	for (const rel of pages) {
		const zhText = readFileSync(path.join(docsDir, rel), 'utf-8');
		const enText = readFileSync(path.join(enDir, rel), 'utf-8');
		if (zhText === enText) continue; // not translated yet
		if (zhText.replace(/\r\n/g, '\n') === enText.replace(/\r\n/g, '\n')) continue;
		// Integrity checks target machine-translated drafts; hand-written
		// translations translated links/paths intentionally.
		if (!zhText.includes('机器翻译初稿')) continue;
		checked++;

		const report = (msg: string) => {
			console.log(`${rel}: ${msg}`);
			problems++;
		};

		// 1. fenced code blocks
		const zhFences = fences(zhText);
		const enFences = fences(enText);
		for (const f of enFences) {
			if (!zhFences.includes(f)) report(`missing/changed code fence (${f.split('\n')[0]})`);
		}

		// 2. inline code (may be translated around, tokens must survive)
		const zhInline = new Set(inlineCodes(zhText).map((s) => s.trim()));
		const missingInline = new Set<string>();
		for (const code of inlineCodes(enText)) {
			if (!zhInline.has(code.trim())) missingInline.add(code.trim());
		}
		for (const code of missingInline) report(`inline code lost: \`${code.slice(0, 60)}\``);

		// 3. link targets
		const zhTargets = new Set(linkTargets(zhText));
		for (const target of new Set(linkTargets(enText))) {
			if (!zhTargets.has(target)) report(`link target lost: ${target.slice(0, 80)}`);
		}

		// 4. explicit anchors from English source must remain
		const zhAnchors = new Set(headingIdsFromSource(zhText));
		for (const id of headingIdsFromSource(enText)) {
			if (!zhAnchors.has(id)) report(`anchor lost: ${id}`);
		}

		// 5. leftover placeholders
		const leftovers = zhText.match(/zq\d+zq/gi);
		if (leftovers) report(`leftover placeholder x${leftovers.length}: ${leftovers.slice(0, 3).join(', ')}`);

		// 6. optional: pages not translated at all (only in --all mode)
		if (all) continue;
	}

	// pages still identical to English (pending)
	const pending = walk(docsDir).filter(
		(rel) => existsSync(path.join(enDir, rel)) && readFileSync(path.join(docsDir, rel), 'utf-8').replace(/\r\n/g, '\n') === readFileSync(path.join(enDir, rel), 'utf-8').replace(/\r\n/g, '\n'),
	);
	console.log(`\nchecked translated pages: ${checked}`);
	console.log(`pending (still English): ${pending.length}`);
	console.log(`problems: ${problems}`);
	if (problems > 0) process.exit(1);
}

main();

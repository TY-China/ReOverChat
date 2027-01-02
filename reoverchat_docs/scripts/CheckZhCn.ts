// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Post-build checks for the zh-cn locale of the ReOverChat docs.
//
// Usage: npx tsx scripts/CheckZhCn.ts [distDir]      (default: dist)
//
// Checks:
//   - every English page has a zh-cn counterpart
//   - translated zh-cn pages keep the English heading anchors (ids)
//   - zh-cn pages have no untranslated English fallback notice when translated
//   - no "Fluxer" product-name residue in zh-cn page text (attribution allowed)

import {readdirSync, readFileSync, statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.resolve(docsRoot, process.argv[2] ?? 'dist');

function walkHtml(dir: string): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		if (entry === 'pagefind' || entry === '_astro' || entry === '_redirects') continue;
		const full = path.join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...walkHtml(full));
		else if (entry === 'index.html') out.push(full);
	}
	return out;
}

function headingIds(html: string): string[] {
	const ids: string[] = [];
	const re = /<h[23] id="([^"]+)"/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(html))) {
		if (m[1] !== 'starlight__on-this-page') ids.push(m[1]!);
	}
	return ids;
}

function visibleText(html: string): string {
	return html
		.replace(/<script[\s\S]*?<\/script>/g, ' ')
		.replace(/<style[\s\S]*?<\/style>/g, ' ')
		// code blocks and inline code may legitimately contain Fluxer identifiers
		.replace(/<pre[\s\S]*?<\/pre>/g, ' ')
		.replace(/<code[\s\S]*?<\/code>/g, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ');
}

function main(): void {
	const zhRoot = path.join(distDir, 'zh-cn');
	const enRoot = distDir;
	const enPages = walkHtml(enRoot)
		.map((p) => path.relative(enRoot, p).split(path.sep).join('/'))
		.filter((p) => !p.startsWith('zh-cn/'))
		// skip Astro redirect stubs (meta refresh pages without a locale)
		.filter((p) => !readFileSync(path.join(enRoot, p), 'utf-8').includes('http-equiv="refresh"'));
	const zhPages = new Set(
		walkHtml(zhRoot).map((p) => path.relative(zhRoot, p).split(path.sep).join('/')),
	);

	let missing = 0;
	let anchorMissing = 0;
	let fallbackNotice = 0;
	let fluxerResidue = 0;
	let translatedCount = 0;

	for (const rel of enPages) {
		if (!zhPages.has(rel)) {
			console.log(`missing zh-cn page: ${rel}`);
			missing++;
			continue;
		}
		const enHtml = readFileSync(path.join(enRoot, rel), 'utf-8');
		const zhHtml = readFileSync(path.join(zhRoot, rel), 'utf-8');
		const isFallback = zhHtml.includes('此内容尚不支持你的语言');
		if (isFallback) fallbackNotice++;
		else translatedCount++;
		if (!isFallback) {
			const zhIds = new Set([...zhHtml.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
			for (const id of headingIds(enHtml)) {
				if (!zhIds.has(id)) {
					console.log(`anchor ${id} dropped in zh-cn/${rel}`);
					anchorMissing++;
				}
			}
			const text = visibleText(zhHtml);
			// Attribution and upstream legal names are allowed.
			const stripped = text
				.replace(/基于\s*Fluxer\s*文档\s*修改/g, '')
				.replace(/基于\s*Fluxer\s*(二次开发|修改)/g, '')
				.replace(/上游\s*Fluxer/g, '')
				// HTTP header names are internal identifiers and stay X-Fluxer-*
				.replace(/X-Fluxer-[A-Za-z-]+/g, '')
				.replace(/Fluxer Platform AB/g, '')
				.replace(/Fluxer Labs/g, '')
				.replace(/Fluxer Feedback/g, '')
				.replace(/Fluxer Developers/g, '')
				.replace(/fluxerapp\/fluxer/g, '')
				.replace(/fluxer\.(com|dev|gg)/g, '');
			const residue = stripped.match(/Fluxer/g);
			if (residue) {
				console.log(`Fluxer residue in zh-cn/${rel}: ${residue.length}`);
				fluxerResidue += residue.length;
			}
		}
	}

	console.log(`\nzh-cn pages: ${enPages.length} (translated ${translatedCount}, fallback ${fallbackNotice})`);
	console.log(`missing pages: ${missing}`);
	console.log(`dropped anchors: ${anchorMissing}`);
	console.log(`Fluxer residue: ${fluxerResidue}`);
	if (missing || anchorMissing || fluxerResidue) process.exit(1);
}

main();

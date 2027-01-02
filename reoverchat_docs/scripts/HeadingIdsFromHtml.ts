// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Print the heading ids Starlight rendered for a page in the English build
// (the ids are what cross-page `#anchor` links point at). Used when writing
// zh-cn translations so the translated pages keep those anchor ids.
//
// Usage: npx tsx scripts/HeadingIdsFromHtml.ts <distDir> <pagePath>
//   e.g. npx tsx scripts/HeadingIdsFromHtml.ts .build-dist http-api/gateway

import {readFileSync} from 'node:fs';
import path from 'node:path';

function main(): void {
	const [distDir, page] = process.argv.slice(2);
	if (!distDir || !page) {
		console.error('usage: HeadingIdsFromHtml.ts <distDir> <pagePath>');
		process.exit(1);
	}
	const file = path.join(distDir, page, 'index.html');
	const html = readFileSync(file, 'utf-8');
	const re = /<h([23]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(html))) {
		const id = m[2]!;
		if (id === 'starlight__on-this-page') continue;
		const text = m[3]!.replace(/<[^>]+>/g, '').trim();
		console.log(`${'#'.repeat(Number(m[1]))} ${id}\t${text}`);
	}
}
main();

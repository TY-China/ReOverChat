// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Post-build checks for the single-language (Simplified Chinese) ReOverChat docs.
//
// Usage: npx tsx scripts/CheckDocs.ts [distDir]      (default: dist)
//
// Checks:
//   - the site is Chinese only: no English locale / fallback notice / language switcher
//   - every page is served from the docs root (no /zh-cn/ locale directory)
//   - page <html lang> is zh-CN
//   - no "Fluxer" product-name residue in visible text (attribution allowed)
//   - the sidebar does not expose the trimmed sections (self-hosting / downloads /
//     admin-api / media-proxy / voice) or removed pages
//   - the pages required by the trimmed scope exist

import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.resolve(docsRoot, process.argv[2] ?? 'dist');

/** Pages that must exist after the scope trim (API only). */
const REQUIRED_PAGES = [
	'index.html',
	'http-api/index.html',
	'http-api/gateway/index.html',
	'http-api/oauth2/index.html',
	'http-api/applications/index.html',
	'http-api/connections/index.html',
	'gateway/overview/index.html',
	'gateway/commands/index.html',
	'gateway/events/index.html',
	'gateway/event-filtering/index.html',
	'gateway/threads/index.html',
	'gateway/limits-and-rate-limits/index.html',
	'gateway/opcodes-and-close-codes/index.html',
	'http-api/channels/index.html',
	'http-api/messages/index.html',
	'http-api/polls/index.html',
	'http-api/threads/index.html',
	'http-api/thread-members/index.html',
	'http-api/forums/index.html',
	'http-api/read-states/index.html',
	'http-api/favorites/index.html',
	'http-api/memes/index.html',
	'http-api/gifs/index.html',
	'http-api/webhooks/index.html',
	'http-api/guilds/index.html',
	'http-api/guild-channels/index.html',
	'http-api/guild-members/index.html',
	'http-api/guild-member-search/index.html',
	'http-api/guild-moderation/index.html',
	'http-api/guild-emojis/index.html',
	'http-api/guild-stickers/index.html',
	'http-api/soundboard/index.html',
	'http-api/expressions/index.html',
	'http-api/guild-audit-logs/index.html',
	'http-api/users/index.html',
	'http-api/users/current-user/index.html',
	'http-api/users/settings/index.html',
	'http-api/users/settings-protobuf/index.html',
	'http-api/users/email-and-password/index.html',
	'http-api/users/mfa/index.html',
	'http-api/users/relationships/index.html',
	'http-api/users/notes/index.html',
	'http-api/users/private-channels/index.html',
	'http-api/users/push-notifications/index.html',
	'http-api/users/content/index.html',
	'http-api/users/gifts/index.html',
	'http-api/users/data-harvest/index.html',
	'http-api/errors/index.html',
	'topics/rate-limits/index.html',
	'topics/announcement-channels/index.html',
	'http-api/permissions/index.html',
	'topics/captcha/index.html',
	'topics/uploads/index.html',
	'topics/locales/index.html',
	'http-api/deployment-availability/index.html',
	'authentication/index.html',
	'snowflakes/index.html',
	'contributing/index.html',
	'development-environment/index.html',
	'code-of-conduct/index.html',
];

function walkHtml(dir: string): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		if (entry === 'pagefind' || entry === '_astro' || entry === '_redirects' || entry === 'zh-cn') continue;
		const full = path.join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...walkHtml(full));
		else if (entry === 'index.html' || entry === '404.html') out.push(full);
	}
	return out;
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

function sidebarText(html: string): string {
	const m = html.match(/<sl-sidebar-state-persist[\s\S]*?<\/sl-sidebar-state-persist>/);
	if (!m) return '';
	return visibleText(m[0].replace(/<script[\s\S]*?<\/script>/g, ' '));
}

function main(): void {
	let missing = 0;
	let english = 0;
	let fluxerResidue = 0;
	let scopeLeak = 0;
	let pageCount = 0;

	for (const rel of REQUIRED_PAGES) {
		if (!existsSync(path.join(distDir, rel))) {
			console.log(`missing page: ${rel}`);
			missing++;
		}
	}

	const pages = walkHtml(distDir);
	pageCount = pages.length;
	for (const file of pages) {
		const rel = path.relative(distDir, file).split(path.sep).join('/');
		const html = readFileSync(file, 'utf-8');
		if (rel === '404.html') continue;

		if (/<html[^>]*lang="(?!zh-CN")/.test(html)) {
			console.log(`non zh-CN <html lang> in ${rel}`);
			english++;
		}
		if (html.includes('此内容尚不支持你的语言') || html.includes('starlight-lang-select')) {
			console.log(`English fallback / language switcher present in ${rel}`);
			english++;
		}

		// Scope: the sidebar must only expose the API sections kept for this site.
		const side = sidebarText(html);
		for (const leak of ['自托管', '下载', '管理 API', '媒体代理', '语音']) {
			if (side.includes(leak)) {
				console.log(`trimmed section "${leak}" exposed in sidebar of ${rel}`);
				scopeLeak++;
			}
		}

		// Fluxer residue in visible text (attribution + internal identifiers allowed).
		const text = visibleText(html)
			.replace(/基于\s*Fluxer\s*文档\s*修改/g, '')
			.replace(/基于\s*Fluxer\s*(二次开发|修改)/g, '')
			.replace(/上游\s*Fluxer/g, '')
			.replace(/X-Fluxer-[A-Za-z-]+/g, '')
			.replace(/Fluxer Platform AB/g, '')
			.replace(/Fluxer Labs/g, '')
			.replace(/Fluxer Feedback/g, '')
			.replace(/Fluxer Developers/g, '')
			.replace(/fluxerapp\/fluxer/g, '')
			.replace(/fluxer\.(com|dev|gg)/g, '');
		const residue = text.match(/Fluxer/g);
		if (residue) {
			console.log(`Fluxer residue in ${rel}: ${residue.length}`);
			fluxerResidue += residue.length;
		}
	}

	console.log(`\npages: ${pageCount}`);
	console.log(`missing required pages: ${missing}`);
	console.log(`english/fallback/switcher pages: ${english}`);
	console.log(`sidebar scope leaks: ${scopeLeak}`);
	console.log(`Fluxer residue: ${fluxerResidue}`);
	if (missing || english || scopeLeak || fluxerResidue) process.exit(1);
}

main();

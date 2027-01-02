// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Batch-translate ReOverChat docs pages from English to Simplified Chinese with
// the Uapis translation API (https://uapis.cn/api/v1/translate/text).
//
// Design:
//   - English sources live in src/content/i18n/en/ (mirror of the docs tree).
//   - A page is translated only when its Chinese file (src/content/docs/<path>)
//     is still the English original (i.e. `title`/`description` equal the English
//     source and no translator marker exists). Hand-written translations are
//     detected by a different title or a marker and skipped.
//   - Protected tokens are replaced with placeholders before translation and put
//     back afterwards: code fences, inline code, FLUXER_* variables, X-Fluxer-*
//     headers, URLs, API paths, JSON keys, enums, frontmatter, JSX/HTML tags.
//   - Text is split into chunks of <= 3000 characters (API limit) at paragraph
//     boundaries, translated with retries, and failures are reported (never
//     silently dropped).
//   - Heading anchors from the English source are kept as <a id="..."> so the
//     #anchor links between pages keep working.
//   - Runs are idempotent: translated-files manifest (docs-site/uapis-manifest.json)
//     and the "已由 Uapis 机器翻译" marker make a re-run skip existing pages.
//
// Env:
//   UAPIS_API_KEY   optional API key (never committed; optional for the free tier)
//   UAPIS_URL       endpoint override (default https://uapis.cn/api/v1/translate/text)
//   UAPIS_LANGS     comma separated language pair: en->zh
//   UAPIS_FORCE     "1" re-translate pages even when already translated
//   UAPIS_DRY       "1" only print the plan, no API calls, no writes
//   UAPIS_PAGES     comma separated relative page ids (e.g. http-api/messages.mdx)
//
// Usage:
//   pnpm --filter reoverchat_docs exec tsx scripts/TranslateWithUapis.ts
//   UAPIS_PAGES="http-api/guilds.mdx" ... tsx scripts/TranslateWithUapis.ts

import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentRoot = path.join(docsRoot, 'src', 'content');
const docsDir = path.join(contentRoot, 'docs');
const enDir = path.join(contentRoot, 'i18n', 'en');
const manifestPath = path.join(docsRoot, '..', 'docs-site', 'uapis-manifest.json');
const glossaryPath = path.join(docsRoot, '..', 'docs-site', 'glossary.zh-CN.md');

const API_URL = process.env.UAPIS_URL || 'https://uapis.cn/api/v1/translate/text';
const API_KEY = process.env.UAPIS_API_KEY || '';
const DRY = process.env.UAPIS_DRY === '1';
const FORCE = process.env.UAPIS_FORCE === '1';
const MAX_CHARS = 2800; // API limit is 3000; keep a safety margin
const MARKER = '已由 Uapis 机器翻译';

type Manifest = Record<string, {status: string; translatedAt: string; chunks?: number}>;

function loadManifest(): Manifest {
	try {
		return JSON.parse(readFileSync(manifestPath, 'utf-8')) as Manifest;
	} catch {
		return {};
	}
}

function saveManifest(m: Manifest): void {
	mkdirSync(path.dirname(manifestPath), {recursive: true});
	writeFileSync(manifestPath, `${JSON.stringify(m, null, '\t')}\n`, 'utf-8');
}

function walk(dir: string, base = dir): string[] {
	const out: string[] = [];
	if (!existsSync(dir)) return out;
	for (const entry of readTextEntries(dir)) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) out.push(...walk(full, base));
		else if (/\.(md|mdx)$/.test(entry.name)) out.push(path.relative(base, full).split(path.sep).join('/'));
	}
	return out.sort();
}

function readTextEntries(dir: string) {
	return Array.from(readdirStats(dir));
}

// (readdir with types, kept tiny to avoid extra imports)
import {readdirSync} from 'node:fs';
function* readdirStats(dir: string) {
	for (const entry of readdirSync(dir, {withFileTypes: true})) {
		yield {name: entry.name, isDirectory: () => entry.isDirectory()};
	}
}

// ---------------------------------------------------------------------------
// Frontmatter helpers
// ---------------------------------------------------------------------------

interface Frontmatter {
	title?: string;
	description?: string;
	raw: string; // raw frontmatter block incl. delimiters
	body: string;
}

function splitFrontmatter(source: string): Frontmatter {
	const m = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	if (!m) return {raw: '', body: source};
	const raw = m[0];
	const rest = source.slice(raw.length);
	const get = (key: string): string | undefined => {
		const mm = m[1]!.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
		return mm ? mm[1]!.trim() : undefined;
	};
	return {title: get('title'), description: get('description'), raw, body: rest};
}

function isEnglishSource(zhPath: string): boolean {
	// A page is "not translated yet" when its title equals the English title and
	// the page has no translator marker (hand translations use different titles).
	const zh = readFileSync(zhPath, 'utf-8');
	if (zh.includes(MARKER)) return false;
	const zhFm = splitFrontmatter(zh);
	const rel = path.relative(docsDir, zhPath).split(path.sep).join('/');
	const enFile = path.join(enDir, rel);
	if (!existsSync(enFile)) return true; // no English source recorded: treat as untranslated
	const enFm = splitFrontmatter(readFileSync(enFile, 'utf-8'));
	return enFm.title !== undefined && zhFm.title === enFm.title && enFm.description === zhFm.description;
}

// ---------------------------------------------------------------------------
// Placeholder protection
// ---------------------------------------------------------------------------

const PROTECTED: Array<RegExp> = [
	// fenced code blocks
	/```[\s\S]*?```/g,
	/~~~[\s\S]*?~~~/g,
];

const INLINE_PROTECTED: Array<RegExp> = [
	// inline code
	/`[^`\n]*`/g,
	// FLUXER_* env vars
	/\bFLUXER_[A-Z0-9_]+\b/g,
	// X-Fluxer-* headers
	/\bX-Fluxer-[A-Za-z0-9-]+/g,
	// URLs
	/https?:\/\/[^\s)\]<>"']+/g,
	// API paths (e.g. /v1/channels/{id}/messages) and route-ish tokens
	/`?\/v[0-9]+[A-Za-z0-9_/{}\-.:]*`?/g,
	// JSON-ish keys in prose like `channel_id`
	/\b[a-z]+(?:_[a-z0-9]+)+\b/g,
	// ALL_CAPS enum values (ACCESS_DENIED, GUILD_TEXT...)
	/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g,
	// identifiers like snowflake, integer, array[...]
	/\b(?:string|integer|boolean|snowflake|decimal string|array|object|null)\b/g,
	// Markdown/JSX/HTML tags
	/<[^>\n]+>/g,
];

/** Replace protected tokens with placeholders, return {text, keep}. */
function protect(text: string): {text: string; keep: string[]} {
	let out = text;
	const keep: string[] = [];
	const put = (value: string): string => {
		keep.push(value);
		return ` ZQX${keep.length - 1}XQZ `;
	};
	// JSX/HTML tags (<RouteHeader .../>, <a id="x"></a>, <Steps>, ...)
	out = out.replace(/<[A-Za-z][^<>\n]*>/g, (m) => put(m));
	out = out.replace(/<\/[A-Za-z][^<>\n]*>/g, (m) => put(m));
	// Starlight admonitions: :::note[title] / ::: / :::tip
	out = out.replace(/^:::([a-z]*)(?:\[[^\]]*\])?/gm, (m) => put(m));
	for (const re of PROTECTED) out = out.replace(re, (m) => put(m));
	for (const re of INLINE_PROTECTED) out = out.replace(re, (m) => put(m));
	return {text: out, keep};
}

function restore(text: string, keep: string[]): string {
	// Placeholders are plain alphanumerics (ZQX<n>XQZ) so the machine
	// translation leaves them alone; tolerate spaces inserted between letters.
	return text.replace(/Z\s*Q\s*X\s*(\d+)\s*X\s*Q\s*Z/gi, (_m, i: string) => keep[Number(i)] ?? '');
}

/**
 * Undo the typographic damage the translation API does to Markdown:
 *   - full-width punctuation in link targets: ]（/url） -> ](/url)
 *   - full-width colons in admonitions: ：：：note -> :::note
 *   - backticks turned into curly quotes: ‘ x ’ -> `x`
 *   - missing space after heading markers: ##格式 -> ## 格式
 */
function repairMarkdown(text: string): string {
	return (
		text
			// links/images: ]（...） -> ](...)
			.replace(/\]\s*[（(]\s*(ZQX\d+XQZ|\/[^）)]*?)\s*[）)]/g, (m, target: string) => `](${target.trim()})`)
			// full-width parens around placeholders inside links
			.replace(/\[\s*([^\]]+?)\s*\]\s*[（(]\s*(ZQX\d+XQZ)\s*[）)]/g, '[$1]($2)')
			// admonitions :::note[title] / ::: warning
			.replace(/[：:]\s*[：:]\s*[：:]\s*/g, ':::')
			// heading marker: "##格式" -> "## 格式"
			.replace(/^(#{2,4})(?!#)\s*(?=\S)/gm, '$1 ')
			// backticks turned into curly quotes
			.replace(/‘\s*(ZQX\d+XQZ)\s*’/g, '`$1`')
			.replace(/‘([^’\n]+)’/g, '`$1`')
	);
}

// ---------------------------------------------------------------------------
// Uapis client
// ---------------------------------------------------------------------------

let lastCallAt = 0;
const MIN_INTERVAL_MS = Number(process.env.UAPIS_MIN_INTERVAL_MS ?? 900);

async function sleep(ms: number): Promise<void> {
	await new Promise((r) => setTimeout(r, ms));
}

/** Translate one chunk with retries; 429 (rate limit) backs off for a while. */
async function translateChunk(text: string): Promise<string> {
	const body = JSON.stringify({to_lang: 'zh', text});
	const headers: Record<string, string> = {'Content-Type': 'application/json'};
	if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;
	let lastError: unknown;
	for (let attempt = 1; attempt <= 6; attempt++) {
		try {
			// Gentle pacing: the free tier rate-limits bursts (HTTP 429).
			const wait = MIN_INTERVAL_MS - (Date.now() - lastCallAt);
			if (wait > 0) await sleep(wait);
			lastCallAt = Date.now();
			const res = await fetch(API_URL, {method: 'POST', headers, body});
			if (res.status === 429) {
				const retryAfter = Number(res.headers.get('retry-after') ?? 0);
				const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5000 * attempt;
				await sleep(delay);
				throw new Error('HTTP 429 Too Many Requests');
			}
			if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
			const data = (await res.json()) as {translate?: string; text?: string};
			if (typeof data.translate !== 'string') throw new Error(`unexpected response: ${JSON.stringify(data).slice(0, 120)}`);
			return data.translate;
		} catch (err) {
			lastError = err;
			if (!String(err).includes('429')) await sleep(1200 * attempt);
		}
	}
	throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/** Split text into chunks of at most MAX_CHARS at paragraph/line boundaries. */
function chunkText(text: string): string[] {
	const chunks: string[] = [];
	let current = '';
	const push = () => {
		if (current.length > 0) {
			chunks.push(current);
			current = '';
		}
	};
	for (const para of text.split(/\n{2,}/)) {
		// Very long paragraph: split on sentence boundaries / hard wrap.
		const units = para.length > MAX_CHARS ? para.split(/(?<=[.!?。！？])\s+|\n/) : [para];
		for (const unit of units) {
			const piece = unit.length > MAX_CHARS ? unit.slice(0, MAX_CHARS) : unit;
			const sep = current.length === 0 ? '' : '\n\n';
			if (current.length + sep.length + piece.length > MAX_CHARS) push();
			current += (current.length === 0 ? '' : '\n\n') + piece;
			let rest = unit.length > MAX_CHARS ? unit.slice(MAX_CHARS) : '';
			while (rest.length > 0) {
				push();
				const take = rest.slice(0, MAX_CHARS);
				current = take;
				rest = rest.slice(MAX_CHARS);
			}
		}
		push();
	}
	push();
	return chunks.filter((c) => c.trim().length > 0);
}

// ---------------------------------------------------------------------------
// Heading anchors (keep English heading ids for #anchor links across pages)
// ---------------------------------------------------------------------------

let GithubSluggerCtor: new () => {slug: (s: string) => string} | undefined;
function slugize(text: string): string {
	if (!GithubSluggerCtor) {
		const req = createRequire(import.meta.url);
		const astroEntry = req.resolve('astro');
		GithubSluggerCtor = req(req.resolve('github-slugger', {paths: [path.dirname(astroEntry)]})).default;
	}
	const slugger = new GithubSluggerCtor();
	return slugger.slug(text);
}

function headingSlugsOf(body: string): Map<number, string> {
	// index -> slug for each heading line, mirrors scripts/HeadingSlugs.ts
	const out = new Map<number, string>();
	if (!GithubSluggerCtor) slugize('');
	const slugger = new GithubSluggerCtor!();
	let inFence = false;
	body.split('\n').forEach((line, index) => {
		const trimmed = line.trim();
		if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
			inFence = !inFence;
			return;
		}
		if (inFence) return;
		const m = trimmed.match(/^(#{2,4})\s+(.*)$/);
		if (!m) return;
		const text = m[2]!
			.replace(/`([^`]*)`/g, '$1')
			.replace(/<[^>]+>/g, '')
			.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
			.trim();
		out.set(index, slugger.slug(text));
	});
	return out;
}

/**
 * The API sometimes strips the `](` that starts a link target while keeping
 * the `)` (e.g. `[元数据](/http-api/threads/)` becomes `元数据](/http-api/threads/)`).
 * Re-insert the missing opening bracket before a `](/...)` run.
 */

/**
 * Translate one markdown table row cell by cell. Separator rows
 * (`| --- | --- |`) are kept as-is.
 */
async function pushTableRow(
	pieces: string[],
	line: string,
	translate: (text: string) => Promise<string>,
): Promise<void> {
	const trimmed = line.trim();
	if (/^\|[\s|:-]*\|$/.test(trimmed) && trimmed.includes('-')) {
		pieces.push(trimmed);
		return;
	}
	// Split on unescaped pipes, keep the leading/trailing empties.
	const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/);
	const out: string[] = [];
	for (const cell of cells) {
		const inner = cell.trim();
		if (inner.length === 0) {
			out.push('');
			continue;
		}
		if (/^[-: ]+$/.test(inner)) {
			out.push(inner);
			continue;
		}
		const translated = await translateCellWithLinks(inner, translate);
		out.push(translated.replace(/\|/g, '\\|'));
	}
	pieces.push(`| ${out.join(' | ')} |`);
}

async function translateCell(cell: string, translate: (text: string) => Promise<string>): Promise<string> {
	// A cell that is only inline code / a literal stays as-is.
	if (/^`[^`]*`$/.test(cell.trim())) return cell.trim();
	return (await translate(cell.trim())).trim();
}



/** Join translated pieces: table rows stay adjacent (no blank lines between
 * rows); other blocks are separated by a blank line. */
function joinPieces(pieces: string[]): string {
	let out = '';
	for (const piece of pieces) {
		if (out.length === 0) {
			out = piece;
			continue;
		}
		const prevLine = out.slice(out.lastIndexOf('\n') + 1);
		const isTable = prevLine.trimStart().startsWith('|');
		out += (isTable ? '\n' : '\n\n') + piece;
	}
	return out;
}

/** Split a line into plain text and markdown link spans (`[text](target)`). */
type Part = {kind: 'text' | 'link'; text: string; target?: string};

function splitLinks(line: string): Part[] {
	const parts: Part[] = [];
	const re = /\[([^\]\n]+)\]\(([^()\s]+)\)/g;
	let last = 0;
	let m: RegExpExecArray | null;
	while ((m = re.exec(line))) {
		if (m.index > last) parts.push({kind: 'text', text: line.slice(last, m.index)});
		parts.push({kind: 'link', text: m[1]!, target: m[2]!});
		last = m.index + m[0].length;
	}
	if (last < line.length) parts.push({kind: 'text', text: line.slice(last)});
	return parts;
}

/** Translate the text around links; link texts are translated on their own. */
async function translateLineWithLinks(
	line: string,
	translate: (text: string) => Promise<string>,
	translateLinkText: (text: string) => Promise<string>,
): Promise<string> {
	const parts = splitLinks(line);
	let out = '';
	for (const part of parts) {
		if (part.kind === 'link') {
			const text = await translateLinkText(part.text);
			out += `[${text}](${part.target})`;
		} else {
			const text = part.text.trim();
			if (text.length === 0) {
				out += part.text;
			} else {
				const lead = part.text.startsWith(' ') ? ' ' : '';
				const tail = part.text.endsWith(' ') ? ' ' : '';
				out += lead + (await translate(text)) + tail;
			}
		}
	}
	return out;
}

async function translateCellWithLinks(
	cell: string,
	translate: (text: string) => Promise<string>,
): Promise<string> {
	// Cells may contain links as well: text and link text are translated one
	// by one (the target is kept verbatim by translateLineWithLinks).
	const parts = splitLinks(cell);
	if (parts.length === 1 && parts[0]!.kind === 'text') return translate(cell);
	let out = '';
	for (const part of parts) {
		if (part.kind === 'link') out += `[${await translate(part.text)}](${part.target})`;
		else out += (await translate(part.text)).trim();
	}
	return out;
}

// ---------------------------------------------------------------------------
// Per-file translation
// ---------------------------------------------------------------------------

async function translateFile(rel: string): Promise<{chunks: number; failed: number}> {
	const zhPath = path.join(docsDir, rel);
	const enFile = path.join(enDir, rel);
	// Use the English source as the translation source (the docs file is still
	// the English original when this function runs).
	const en = existsSync(enFile) ? readFileSync(enFile, 'utf-8') : readFileSync(zhPath, 'utf-8');
	const enSplit = splitFrontmatter(en);
	const body = enSplit.body;
	const headingSlugs = headingSlugsOf(body);

	let failed = 0;
	let chunks = 0;

	const translate = async (text: string): Promise<string> => {
		if (text.trim().length === 0) return text;
		const {text: protectedText, keep} = protect(text);
		if (process.env.UAPIS_DEBUG === '1') console.error('[protected]', JSON.stringify(protectedText.slice(0, 400)));
		const pieces = chunkText(protectedText);
		if (pieces.length === 0) return text;
		const out: string[] = [];
		for (const piece of pieces) {
			try {
				out.push(DRY ? piece : await translateChunk(piece));
				chunks++;
			} catch (err) {
				failed++;
				console.error(`  [FAIL] ${rel}: ${String(err).slice(0, 120)}`);
				out.push(piece); // keep placeholder text; restore below
			}
		}
		// Join chunks with blank lines, repair the Markdown typography the API
		// broke, then restore the protected tokens.
		return restore(repairMarkdown(out.join('\n\n')), keep);
	};

	// Translate the text part of Markdown links (link text may be prose, the
	// target is kept verbatim). Results are cached per link text.
	const linkCache = new Map<string, string>();
	const translateLinkText = async (linkText: string): Promise<string> => {
		if (!/^[A-Za-z][A-Za-z0-9_ .'-]*$/.test(linkText) || linkText.split(' ').length > 6) return linkText;
		const hit = linkCache.get(linkText);
		if (hit !== undefined) return hit;
		try {
			const translated = DRY ? linkText : (await translateChunk(linkText)).trim();
			chunks++;
			linkCache.set(linkText, translated);
			return translated;
		} catch {
			failed++;
			linkCache.set(linkText, linkText);
			return linkText;
		}
	};

	// Split the body into segments: protected code (kept verbatim) and prose
	// (translated as one unit, including headings, tables and JSX text).
	const lines = body.split('\n');
	const segments: Array<{kind: 'code' | 'prose'; text: string}> = [];
	let buf: string[] = [];
	let bufKind: 'code' | 'prose' = 'prose';
	let inFence = false;
	const fenceRe = /^\s*(```|~~~)/;

	const isCodeLine = (line: string): boolean => {
		const t = line.trim();
		if (inFence) return true;
		if (fenceRe.test(line)) return true;
		if (/^import\s/.test(t)) return true;
		if (/^\s*<[A-Za-z][^>]*>\s*$/.test(t)) return true; // standalone JSX component tag
		if (/^\s*<\/?[A-Z]/.test(t)) return true;
		return false;
	};

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i]!;
		if (fenceRe.test(line)) inFence = !inFence;
		const code = isCodeLine(line);
		if (code !== (bufKind === 'code') && buf.length > 0) {
			segments.push({kind: bufKind, text: buf.join('\n')});
			buf = [];
		}
		bufKind = code ? 'code' : 'prose';
		buf.push(line);
	}
	if (buf.length > 0) segments.push({kind: bufKind, text: buf.join('\n')});

	const outBlocks: string[] = [];
	for (const seg of segments) {
		if (seg.kind === 'code') {
			outBlocks.push(seg.text.trimEnd());
			continue;
		}
		let prose = seg.text;
		// Add heading anchors: insert <a id="slug"></a> before each translated
		// heading (slug computed from the English heading text).
		// Do the heading split before translation so the API only sees the
		// heading text.
		const proseLines = prose.split('\n');
		const pieces: string[] = [];
		let proseBuf: string[] = [];
		const flushProse = async () => {
			if (proseBuf.length === 0) return;
			const t = proseBuf.join('\n');
			if (t.trim().length > 0) pieces.push(await translate(t));
			proseBuf = [];
		};
		let fence = false;
		for (let j = 0; j < proseLines.length; j++) {
			const line = proseLines[j]!;
			if (fenceRe.test(line)) fence = !fence;
			const hm = !fence && line.match(/^(#{2,4})\s+(\S.*)$/);
			if (hm) {
				await flushProse();
				const slug = headingSlugs.get(j);
				if (slug) pieces.push(`<a id="${slug}"></a>`);
				// Translate the heading text only; keep the # markers.
				const title = hm[2]!.replace(/\s+#+\s*$/, '');
				const translated = await translate(title);
				pieces.push(`${hm[1]} ${translated}`);
				continue;
			}
			// A markdown table row: translate each cell alone so the pipe
			// structure survives (the API drops/mangles `|` runs otherwise).
			if (!fence && /^\s*\|/.test(line)) {
				await flushProse();
				await pushTableRow(pieces, line, translate);
				continue;
			}
			// A line with markdown links: translate the prose around the links,
			// and the link text on its own; the brackets/targets stay exact.
			if (!fence && /\[[^\]\n]+\]\([^()\s]+\)/.test(line)) {
				await flushProse();
				pieces.push(await translateLineWithLinks(line, translate, translateLinkText));
				continue;
			}
			proseBuf.push(line);
		}
		await flushProse();
		outBlocks.push(joinPieces(pieces));
	}

	// Frontmatter: translate title/description when they are still English.
	let front = enSplit.raw;
	const titleMatch = front.match(/^title:[ \t]*(.+)$/m);
	if (titleMatch) {
		const t = await translate(titleMatch[1]!.trim());
		front = front.replace(/^title:.*$/m, `title: ${t}`);
	}
	const descMatch = front.match(/^description:[ \t]*(.+)$/m);
	if (descMatch) {
		const d = await translate(descMatch[1]!.trim());
		front = front.replace(/^description:.*$/m, `description: ${d}`);
	}
	if (!front.includes(MARKER)) {
		front = front.replace(/^---\r?\n/, `---\n# ${MARKER}（原文经 Uapis 翻译，供参考）\n`);
	}

	const final = `${front.trimEnd()}\n\n${outBlocks.join('\n\n')}\n`;
	if (!DRY) writeFileSync(zhPath, final, 'utf-8');
	return {chunks, failed};
}

// ---------------------------------------------------------------------------

async function main(): Promise<void> {
	const only = (process.env.UAPIS_PAGES || '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
	const manifest = loadManifest();

	// Pages to process: every English source has a matching Chinese page in docs.
	const enFiles = walk(enDir);
	const targets = enFiles.filter((rel) => {
		if (only.length > 0) return only.includes(rel);
		const zhPath = path.join(docsDir, rel);
		if (!existsSync(zhPath)) return false;
		if (FORCE) return true;
		if (manifest[rel]?.status === 'translated') return false;
		return isEnglishSource(zhPath);
	});

	console.log(`targets: ${targets.length} (dry=${DRY})`);
	let totalChunks = 0;
	let totalFailed = 0;
	for (const rel of targets) {
		const zhPath = path.join(docsDir, rel);
		if (!existsSync(zhPath)) {
			console.log(`  skip (no docs page): ${rel}`);
			continue;
		}
		console.log(`  ${rel} ...`);
		const {chunks, failed} = await translateFile(rel);
		totalChunks += chunks;
		totalFailed += failed;
		if (!DRY) {
			manifest[rel] = {
				status: failed === 0 ? 'translated' : 'partial',
				translatedAt: new Date().toISOString(),
				chunks,
			};
			saveManifest(manifest);
		}
	}
	console.log(`\nchunks translated: ${totalChunks}, failed chunks: ${totalFailed}`);
	if (totalFailed > 0) process.exitCode = 2;
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});

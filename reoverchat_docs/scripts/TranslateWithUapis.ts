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
// Backend protocol: 'auto' detects LibreTranslate by URL (localhost / /translate)
// and accepts {q, source, target} -> {translatedText}; Uapis is the default.
const API_KIND = process.env.UAPIS_KIND || 'auto';
const LOCAL = API_KIND === 'libre' || (API_KIND === 'auto' && /\/translate(\?|$)/.test(API_URL) && !API_URL.includes('uapis.cn'));
const DRY = process.env.UAPIS_DRY === '1';
const FORCE = process.env.UAPIS_FORCE === '1';
const MAX_CHARS = 2800; // API limit is 3000; keep a safety margin
const MARKER = '机器翻译初稿';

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
	/`?\/v[0-9]+[A-Za-z0-9_/{}\-.:@]*`?/g,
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
		// Placeholder format: an ASCII word token (zq<n>zq). MT engines keep it
		// verbatim; it is also easy to recover when the engine adds spaces.
		return ` zq${keep.length - 1}zq `;
	};
	// Fenced code blocks first.
	for (const re of PROTECTED) out = out.replace(re, (m) => put(m));
	// Inline code next, so links inside inline code stay part of the code span.
	out = out.replace(/`[^`\n]*`/g, (m) => put(m));
	// Whole Markdown links [text](target): the link text is already translated
	// (see translateFile) and the target must stay verbatim; protecting the
	// whole link keeps the sentence complete for the MT model.
	out = out.replace(/\[([^\]\n]+)\]\(([^()\s]+)\)/g, (m) => put(m));
	// JSX/HTML tags (<RouteHeader .../>, <a id="x"></a>, <Steps>, ...)
	out = out.replace(/<[A-Za-z][^<>\n]*>/g, (m) => put(m));
	out = out.replace(/<\/[A-Za-z][^<>\n]*>/g, (m) => put(m));
	// Starlight admonitions: :::note[title] / ::: / :::tip
	out = out.replace(/^:::([a-z]*)(?:\[[^\]]*\])?/gm, (m) => put(m));
	for (const re of INLINE_PROTECTED) out = out.replace(re, (m) => put(m));
	// Acronyms (HTTP, JSON, GET, POST, ID, ...) are not translated.
	out = out.replace(/\b(?!zq\d+zq\b)[A-Z][A-Z0-9]{1,}\b/g, (m) => put(m));
	return {text: out, keep};
}

/** True when a (protected) piece still has any Latin letter to translate. */
function hasTranslatableText(piece: string): boolean {
	return /[A-Za-z]/.test(piece.replace(/zq\d+zq/g, ' '));
}

function restore(text: string, keep: string[]): string {
	// Placeholder is zq<n>zq. Tolerate spaces the engine may insert around it
	// (zq12zq, zq 12 zq, ZQ 12 ZQ) but never inner spaces.
	// Restoring can reveal nested placeholders (a protected inline code span
	// containing a protected tag), so repeat until stable.
	let out = text;
	for (let round = 0; round < 6; round++) {
		const next = out.replace(/z\s*q\s*(\d+)\s*z\s*q/gi, (m, i: string) => {
			const value = keep[Number(i)];
			return value !== undefined ? value : m;
		});
		if (next === out) break;
		out = next;
	}
	return out;
}

/**
 * Count placeholder-like leftovers that could not be restored. Used by the
 * caller to report translation failures instead of silently publishing a page
 * containing "PH12PH".
 */
export function countBrokenPlaceholders(text: string): number {
	return (text.match(/P\s*H\s*\d+\s*P\s*H/gi) ?? []).length;
}

/**
 * Undo the typographic damage MT engines do to Markdown:
 *   - full-width punctuation in link targets: ]（/url） -> ](/url)
 *   - full-width colons in admonitions: ：：：note -> :::note
 *   - backticks turned into curly quotes: ‘ x ’ -> `x`
 *   - missing space after heading markers: ##格式 -> ## 格式
 */
function repairMarkdown(text: string): string {
	return (
		text
			// links/images: ]（...） -> ](...) (placeholders may hold the target)
			.replace(/\]\s*[（(]\s*(zq\d+zq|\/[^）)]*?)\s*[）)]/gi, (_m, target: string) => `](${target.trim()})`)
			// full-width parens around a placeholder link target
			.replace(/\[\s*([^\]]+?)\s*\]\s*[（(]\s*(zq\d+zq)\s*[）)]/gi, '[$1]($2)')
			// admonitions :::note[title] / ::: warning
			.replace(/[：:]\s*[：:]\s*[：:]\s*/g, ':::')
			// heading marker: "##格式" -> "## 格式"
			.replace(/^(#{2,4})(?!#)\s*(?=\S)/gm, '$1 ')
			// backticks turned into curly quotes
			.replace(/‘\s*(zq\d+zq)\s*’/gi, '`$1`')
			.replace(/‘([^’\n]+)’/g, '`$1`')
	);
}

// ---------------------------------------------------------------------------
// Uapis client
// ---------------------------------------------------------------------------

let lastCallAt = 0;
const MIN_INTERVAL_MS = LOCAL ? 0 : Number(process.env.UAPIS_MIN_INTERVAL_MS ?? 900);

async function sleep(ms: number): Promise<void> {
	await new Promise((r) => setTimeout(r, ms));
}

/** Translate one chunk with retries; 429 (rate limit) backs off for a while. */
async function translateChunk(text: string): Promise<string> {
	const body = LOCAL
		? JSON.stringify({q: text, source: 'en', target: 'zh', format: 'text'})
		: JSON.stringify({to_lang: 'zh', text});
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
			const data = (await res.json()) as {translate?: string; translatedText?: string; text?: string; error?: string};
			const out = LOCAL ? data.translatedText : data.translate;
			if (typeof out !== 'string') throw new Error(`unexpected response: ${JSON.stringify(data).slice(0, 120)}`);
			return out;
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

function headingSlugsOf(body: string): string[] {
	// Slugs of the headings in document order (same algorithm as
	// scripts/HeadingSlugs.ts). Consumed as a queue while emitting anchors.
	const out: string[] = [];
	if (!GithubSluggerCtor) slugize('');
	const slugger = new GithubSluggerCtor!();
	let inFence = false;
	for (const line of body.split('\n')) {
		const trimmed = line.trim();
		if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
			inFence = !inFence;
			continue;
		}
		if (inFence) continue;
		const m = trimmed.match(/^(#{2,4})\s+(.*)$/);
		if (!m) continue;
		const text = m[2]!
			.replace(/`([^`]*)`/g, '$1')
			.replace(/<[^>]+>/g, '')
			.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
			.trim();
		out.push(slugger.slug(text));
	}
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
		const translated = await translateCell(inner, translate);
		out.push(translated.replace(/\|/g, '\\|'));
	}
	pieces.push(`| ${out.join(' | ')} |`);
}

async function translateCell(cell: string, translate: (text: string) => Promise<string>): Promise<string> {
	const trimmed = cell.trim();
	// A cell that is only inline code / an identifier / a literal stays as-is.
	if (/^`[^`]*`$/.test(trimmed)) return trimmed;
	// Table field names (id, guild_id?, name?, ...) are identifiers.
	if (/^\??[a-z][a-z0-9_]*\??$/.test(trimmed)) return trimmed;
	if (/^[-+]?\d+(\.\d+)?$/.test(trimmed)) return trimmed;
	return (await translate(trimmed)).trim();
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
		const isTable = prevLine.trimStart().startsWith('|') && piece.trimStart().startsWith('|');
		// Consecutive list items stay on adjacent lines so they stay one list.
		const listRe = /^\s*(?:[-*+]|\d+\.)\s+/;
		const isList = listRe.test(prevLine) && listRe.test(piece);
		out += (isTable || isList ? '\n' : '\n\n') + piece;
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
		// Translate markdown link texts before protecting the whole link, so the
		// sentence stays continuous for the MT model. Links inside inline code
		// (e.g. a code sample like `[text](url)`) are left for protect().
		let prepared = text;
		if (/\[[^\]\n]+\]\([^()\s]+\)/.test(text)) {
			let rebuilt = '';
			let last = 0;
			const re = /\[([^\]\n]+)\]\(([^()\s]+)\)/g;
			let m: RegExpExecArray | null;
			while ((m = re.exec(text))) {
				const before = text.slice(0, m.index);
				const ticks = (before.match(/`/g) ?? []).length;
				if (ticks % 2 === 1) continue; // inside an inline code span
				rebuilt += text.slice(last, m.index);
				const linkText = await translateLinkText(m[1]!);
				rebuilt += `[${linkText}](${m[2]!})`;
				last = m.index + m[0].length;
			}
			rebuilt += text.slice(last);
			prepared = rebuilt;
		}
		const {text: protectedText, keep} = protect(prepared);
		if (process.env.UAPIS_DEBUG === '1') console.error('[protected]', JSON.stringify(protectedText.slice(0, 400)));
		const pieces = chunkText(protectedText);
		if (pieces.length === 0) return text;
		const out: string[] = [];
		for (const piece of pieces) {
			// Nothing left besides placeholders / numbers / punctuation: keep it
			// verbatim, the MT model would output garbage for such input.
			if (!hasTranslatableText(piece)) {
				out.push(piece);
				continue;
			}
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
		if (!hasTranslatableText(linkText)) return linkText;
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
				const slug = headingSlugs.shift();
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
			// A list item is translated on its own so one item can't swallow the
			// next one in the MT output.
			if (!fence && /^\s*(?:[-*+]|\d+\.)\s+/.test(line)) {
				await flushProse();
				pieces.push(await translate(line));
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
		front = front.replace(/^---\r?\n/, `---\n# ${MARKER}（本地 Argos 模型翻译，待人工校对）\n`);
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
	let manifestDirty = false;
	const concurrency = Math.max(1, Number(process.env.UAPIS_CONCURRENCY ?? (LOCAL ? 3 : 1)));
	const queue = [...targets];
	const worker = async (): Promise<void> => {
		for (;;) {
			const rel = queue.shift();
			if (rel === undefined) return;
			const zhPath = path.join(docsDir, rel);
			if (!existsSync(zhPath)) {
				console.log(`  skip (no docs page): ${rel}`);
				continue;
			}
			console.log(`  ${rel} ...`);
			try {
				const {chunks, failed} = await translateFile(rel);
				totalChunks += chunks;
				totalFailed += failed;
				if (!DRY) {
					manifest[rel] = {
						status: failed === 0 ? 'translated' : 'partial',
						translatedAt: new Date().toISOString(),
						chunks,
					};
					manifestDirty = true;
					saveManifest(manifest);
					manifestDirty = false;
				}
			} catch (err) {
				totalFailed++;
				console.error(`  [ERROR] ${rel}: ${String(err).slice(0, 200)}`);
			}
		}
	};
	await Promise.all(Array.from({length: concurrency}, () => worker()));
	void manifestDirty;
	console.log(`\nchunks translated: ${totalChunks}, failed chunks: ${totalFailed}`);
	if (totalFailed > 0) process.exitCode = 2;
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});

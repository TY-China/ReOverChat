// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Post-processing for machine-translated pages: applies the terminology
// glossary and Chinese punctuation/spacing rules to translated docs while
// leaving code, inline code, links and JSX untouched. Re-runnable / idempotent.
//
// Usage: npx tsx scripts/PostProcessZh.ts [--check]

import {existsSync, readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(docsRoot, 'src', 'content', 'docs');
const enDir = path.join(docsRoot, 'src', 'content', 'i18n', 'en');

type Rule = [RegExp, string];

// Systematic mistranslations from the local Argos/NLLB models, mapped to the
// published glossary (docs-site/glossary.zh-CN.md).
const GLOSSARY: Rule[] = [
	// core concepts
	[/身份证/g, '雪花 ID'],
	[/身份凭证/g, '雪花 ID'],
	[/协会/g, '服务器'],
	[/公会/g, '服务器'],
	[/团队/g, '服务器'],
	[/团伙/g, '服务器'],
	[/光标|标记器|导向器/g, '游标'],
	[/线索|连线/g, '子区'],
	[/终端点|终点/g, '端点'],
	[/利率限制|价格限制|限速/g, '速率限制'],
	[/有效载荷/g, '负载'],
	[/时间标签|时间印记/g, '时间戳'],
	[/情感符号/g, '表情'],
	[/网页挂钩/g, 'Webhook'],
	[/协会成员/g, '服务器成员'],
	[/渠道/g, '频道'],
	// repository / tooling
	[/存储器|储存库/g, '仓库'],
	[/集装箱/g, '容器'],
	[/多克作曲公司|多克作曲|多克组合/g, 'Docker Compose'],
	[/多克桌面/g, 'Docker Desktop'],
	[/多克引擎/g, 'Docker Engine'],
	[/多克/g, 'Docker'],
	[/指令调色板/g, '命令面板'],
	[/国家切开仓库/g, '克隆仓库'],
	[/拉出请求|拉动请求|牵引请求|拉请求/g, '拉取请求'],
	[/承诺消息/g, '提交信息'],
	[/提交承诺/g, '提交'],
	[/信头/g, '请求头'],
	[/工人身份/g, '工作进程 ID'],
	[/工人/g, '工作进程'],
	[/时代/g, '纪元'],
	[/JSON\s?机构/g, 'JSON 主体'],
	[/捐款/g, '贡献指南'],
	[/重操旧业实验室/g, 'Fluxer Labs'],
	[/条纹|花旗/g, 'Stripe'],
	[/保费/g, '付费'],
	[/溢价模式/g, '付费模式'],
	[/保费模式/g, '付费模式'],
	[/三面旗/g, '三个标志'],
	[/外地/g, '字段'],
	[/自办的例/g, '自托管实例'],
	[/自办诉讼/g, '自托管'],
	[/自办/g, '自托管'],
	[/旗帜/g, '标志'],
	[/真实的当/g, '为真的条件'],
	[/ premiums? /gi, '付费'],
	[/建立发展环境/g, '搭建开发环境'],
];

const CJK = '\u4e00-\u9fff\u3000-\u303f\uff00-\uffef';

function tidy(text: string): string {
	return text
		.replace(new RegExp(`([${CJK}])\\s*,\\s*`, 'g'), '$1，')
		.replace(new RegExp(`([${CJK}])\\s*\\.\\s*`, 'g'), '$1。')
		.replace(new RegExp(`([${CJK}])\\s*:\\s*`, 'g'), '$1：')
		.replace(new RegExp(`([${CJK}])\\s*;\\s*`, 'g'), '$1；')
		.replace(new RegExp(`([${CJK}])\\s*\\?\\s*`, 'g'), '$1？')
		.replace(new RegExp(`([${CJK}])\\s*!\\s*`, 'g'), '$1！')
		.replace(new RegExp(`([${CJK}])\\s+([${CJK}])`, 'g'), '$1$2')
		.replace(/\s+([，。：；？！、])/g, '$1')
		// duplicate punctuation from sentence-split artifacts
		.replace(/([。，；：、])\s*(?:\1\s*)+/g, '$1')
		.replace(/([。，；：、？！])\s+(?=[^\n|]|$)/g, '$1')
		// collapse spaced stray dots: "。。。 ."
		.replace(/[.。]{2,}/g, '。');
}

function applyGlossary(text: string): string {
	let out = text;
	for (const [re, rep] of GLOSSARY) out = out.replace(re, rep);
	return tidy(out);
}

/** Protect inline code, JSX tags and link targets, transform the rest. */
function transformLine(line: string): string {
	const keep: string[] = [];
	const put = (v: string): string => {
		keep.push(v);
		return `\u0000${keep.length - 1}\u0000`;
	};
	let s = line;
	// link targets: ](url)
	s = s.replace(/\]\([^)\s]+\)/g, (m) => put(m));
	// inline code
	s = s.replace(/`[^`\n]*`/g, (m) => put(m));
	// JSX / HTML tags
	s = s.replace(/<[^<>\n]+>/g, (m) => put(m));
	s = applyGlossary(s);
	// Restoring can reveal nested placeholders (a code span containing a link
	// target placeholder), so repeat until stable.
	for (let round = 0; round < 5; round++) {
		const next = s.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => keep[Number(i)] ?? '');
		if (next === s) break;
		s = next;
	}
	return s;
}

function walk(dir: string, base = dir): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = path.join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...walk(full, base));
		else if (/\.(md|mdx)$/.test(entry)) out.push(path.relative(base, full).split(path.sep).join('/'));
	}
	return out.sort();
}

function processFile(rel: string): boolean {
	const file = path.join(docsDir, rel);
	const enFile = path.join(enDir, rel);
	if (!existsSync(enFile)) return false;
	const source = readFileSync(file, 'utf-8');
	if (source.replace(/\r\n/g, '\n') === readFileSync(enFile, 'utf-8').replace(/\r\n/g, '\n')) return false; // untranslated
	// Only machine-translated drafts are post-processed; hand-written
	// translations are left untouched.
	if (!source.includes('机器翻译初稿')) return false;
	const lines = source.split('\n');
	const out: string[] = [];
	let fence = false;
	let inFrontmatter = false;
	let frontmatterSeen = false;
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i]!;
		const trimmed = line.trim();
		if (!frontmatterSeen && i === 0 && trimmed === '---') {
			inFrontmatter = true;
			frontmatterSeen = true;
			out.push(line);
			continue;
		}
		if (inFrontmatter) {
			if (trimmed === '---') inFrontmatter = false;
			// only translate title/description lines; leave everything else alone
			if (/^(title|description):/.test(trimmed)) {
				out.push(transformLine(line));
			} else {
				out.push(line);
			}
			continue;
		}
		if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
			fence = !fence;
			out.push(line);
			continue;
		}
		if (fence) {
			out.push(line);
			continue;
		}
		// skip import / JSX-only lines (contain code), transform the rest
		if (/^\s*(import\s|<\/?[A-Za-z]|export\s)/.test(line)) {
			out.push(line);
			continue;
		}
		out.push(transformLine(line));
	}
	let next = out.join('\n');
	// Mark machine-translated pages as drafts (frontmatter flag read by
	// PageTitle.astro to show a notice banner on the page).
	if (next.includes('机器翻译初稿') && !/^mtDraft:/m.test(next.split('\n---')[0] ?? '')) {
		next = next.replace(/^---\n(?=# |title: )/m, '---\nmtDraft: true\n');
	}
	if (next !== source) {
		writeFileSync(file, next, 'utf-8');
		return true;
	}
	return false;
}

function main(): void {
	const check = process.argv.includes('--check');
	let changed = 0;
	for (const rel of walk(docsDir)) {
		if (check) {
			// dry count only (do not write)
			continue;
		}
		if (processFile(rel)) changed++;
	}
	console.log(`post-processed pages: ${changed}`);
}

main();

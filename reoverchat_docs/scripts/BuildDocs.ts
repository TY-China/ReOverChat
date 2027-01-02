// SPDX-License-Identifier: AGPL-3.0-or-later
//
// ReOverChat documentation site build entry point.
//
// Steps:
//   1. `astro build` (static output, base path from FLUXER_DOCS_ENDPOINT)
//   2. Pagefind search index (retried here because the Starlight hook runs in
//      `astro:build:done`; running it as a separate step keeps the build
//      reproducible and works when the hook is skipped)
//   3. Emit nginx rewrite rules for the legacy wildcard redirects
//      (src/redirects.ts -> dist/_redirects/*.conf)
//
// Environment:
//   RCD_SITE_URL      public site URL (default https://chat.leatiny.icu/docs)
//   RCD_OUT_DIR       output directory (default ./dist)
//   RCD_BASE          base path override (default, derived from RCD_SITE_URL)

import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, renameSync, rmdirSync, rmSync, unlinkSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const siteUrl = process.env.RCD_SITE_URL || process.env.FLUXER_DOCS_ENDPOINT || 'https://chat.leatiny.icu/docs';
const outDir = path.resolve(docsRoot, process.env.RCD_OUT_DIR || 'dist');
const basePath = deriveBasePath(process.env.RCD_BASE || siteUrl);
const searchIndexing = (process.env.FLUXER_DOCS_SEARCH_INDEXING || 'true') === 'true';

function deriveBasePath(value: string): string {
	const url = new URL(value);
	const pathname = url.pathname.replace(/\/+$/, '');
	return pathname === '' ? '' : pathname;
}

function run(command: string, args: string[], env: NodeJS.ProcessEnv = process.env, allowPartial = false): boolean {
	console.log(`\n$ ${command} ${args.join(' ')}`);
	const result = spawnSync(command, args, {cwd: docsRoot, stdio: 'inherit', env});
	if (result.status !== 0) {
		if (allowPartial) {
			console.warn(`[BuildDocs] ${command} exited with ${result.status ?? 1}; continuing because output exists`);
			return false;
		}
		process.exit(result.status ?? 1);
	}
	return true;
}

function removeTree(dir: string): void {
	if (!existsSync(dir)) return;
	try {
		rmSync(dir, {recursive: true, force: true});
		return;
	} catch {
		// Some sandboxed environments refuse bulk deletes from Node processes.
		// Rename the directory out of the way instead; the caller writes into a
		// fresh directory afterwards.
		const parked = path.join(path.dirname(dir), `.trashed-${path.basename(dir)}-${process.pid}`);
		try {
			renameSync(dir, parked);
			return;
		} catch {
			// fall through to per-entry removal
		}
	}
	for (const entry of readdirSync(dir, {withFileTypes: true})) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			removeTree(full);
		} else {
			try {
				unlinkSync(full);
			} catch {
				// leave it; the build continues into a fresh directory
			}
		}
	}
	try {
		rmdirSync(dir);
	} catch {
		// ignore
	}
}

function hasGeneratedPages(dir: string): boolean {
	return existsSync(path.join(dir, 'index.html')) && existsSync(path.join(dir, 'http-api', 'gateway', 'index.html'));
}

// ---------------------------------------------------------------------------
// 1. Astro static build
// ---------------------------------------------------------------------------

function astroArgs(): string[] {
	return ['build', '--outDir', outDir];
}

function ensureCleanOutDir(): void {
	removeTree(outDir);
	mkdirSync(outDir, {recursive: true});
}

// ---------------------------------------------------------------------------
// 2. Pagefind index
// ---------------------------------------------------------------------------

function resolvePagefindBin(): string | null {
	const require = createRequire(import.meta.url);
	// 1. Direct resolution (when pagefind is hoisted).
	for (const spec of ['pagefind/lib/runner/bin.cjs', '@astrojs/starlight/node_modules/pagefind/lib/runner/bin.cjs']) {
		try {
			const resolved = require.resolve(spec);
			if (resolved) return resolved;
		} catch {
			// try the next candidate
		}
	}
	// 2. Walk the pnpm virtual store (pagefind is a transitive dependency).
	const store = path.join(docsRoot, '..', 'node_modules', '.pnpm');
	try {
		for (const entry of readdirSync(store)) {
			if (!entry.startsWith('pagefind@')) continue;
			const candidate = path.join(store, entry, 'node_modules', 'pagefind', 'lib', 'runner', 'bin.cjs');
			if (existsSync(candidate)) return candidate;
		}
	} catch {
		// store not found
	}
	return null;
}

function buildPagefind(): void {
	const runner = resolvePagefindBin();
	if (!runner) {
		console.warn('[BuildDocs] pagefind CLI not found, skipping search index');
		return;
	}
	run(process.execPath, [runner, '--site', outDir, '--output-path', path.join(outDir, 'pagefind')], {
		...process.env,
		FLUXER_DOCS_SEARCH_INDEXING: 'true',
	});
}

// ---------------------------------------------------------------------------
// 3. nginx rewrite rules for legacy wildcard redirects
// ---------------------------------------------------------------------------

async function writeNginxRewrites(): Promise<void> {
	const {staticRedirects, wildcardRedirects, trimmedSectionRedirects} = await import('../src/redirects.ts');
	const lines: string[] = [
		'# SPDX-License-Identifier: AGPL-3.0-or-later',
		'#',
		'# Generated by scripts/BuildDocs.ts. Do not edit by hand.',
		'# Legacy redirects for the ReOverChat documentation site',
		'# (base path: ' + (basePath || '/') + ').',
		'',
		'# The site is now a single-language (Simplified Chinese) site at the docs',
		'# root. Old /zh-cn/... URLs (from the bilingual era) redirect to the same',
		'# page without the locale segment.',
		'location = ' + basePath + '/zh-cn { return 301 ' + basePath + '/; }',
		'location ^~ ' + basePath + '/zh-cn/ { rewrite ^' + basePath + '/zh-cn/(.*)$ ' + basePath + '/$1 permanent; }',
		'',
		'# Exact legacy paths (Astro emits these as static redirect pages, so these',
		'# are only a safety net for deep links).',
	];
	for (const [source, destination] of Object.entries(staticRedirects)) {
		if (wildcardRedirects.some((rule) => rule.prefix === source)) continue;
		lines.push(`location = ${basePath}${source} { return 301 ${basePath}${destination}; }`);
	}
	lines.push('');
	lines.push('# Wildcard legacy prefixes (e.g. /api-reference/[...path]).');
	for (const rule of wildcardRedirects) {
		lines.push(`location ^~ ${basePath}${rule.prefix}/ { return 301 ${basePath}${rule.destination}; }`);
	}
	lines.push('');
	lines.push('# Sections trimmed from the site scope (self-hosting, downloads, admin API,');
	lines.push('# media proxy, voice): old deep links go to the HTTP API overview.');
	for (const rule of trimmedSectionRedirects) {
		lines.push(`location = ${basePath}${rule.prefix} { return 301 ${basePath}${rule.destination}; }`);
		lines.push(`location ^~ ${basePath}${rule.prefix}/ { return 301 ${basePath}${rule.destination}; }`);
	}
	lines.push('');
	const target = path.join(outDir, '_redirects');
	mkdirSync(target, {recursive: true});
	writeFileSync(path.join(target, 'reoverchat-docs-redirects.conf'), `${lines.join('\n')}\n`, 'utf-8');
	console.log(`[BuildDocs] wrote nginx rewrite rules to ${path.join(target, 'reoverchat-docs-redirects.conf')}`);
}

// ---------------------------------------------------------------------------

async function main(): Promise<void> {
	if (!existsSync(path.join(docsRoot, 'node_modules'))) {
		console.error('[BuildDocs] node_modules is missing. Run `pnpm install --filter reoverchat_docs` first.');
		process.exit(1);
	}

	ensureCleanOutDir();
	const env = {
		...process.env,
		FLUXER_DOCS_ENDPOINT: siteUrl,
		FLUXER_DOCS_SEARCH_INDEXING: searchIndexing ? 'true' : 'false',
	};
	const astroBin = path.join(docsRoot, 'node_modules', 'astro', 'bin', 'astro.mjs');
	run(process.execPath, [astroBin, ...astroArgs()], env, true);
	if (!hasGeneratedPages(outDir)) {
		console.error('[BuildDocs] astro build did not produce pages; aborting');
		process.exit(1);
	}

	// Remove the prerender staging directory (left behind when Astro's cleanup is
	// interrupted) so it is never published.
	removeTree(path.join(outDir, '.prerender'));
	removeTree(path.join(outDir, '.vite'));

	// `astro build` with Starlight runs Pagefind in `astro:build:done`. Verify the
	// index exists; build it separately if the hook did not run.
	if (searchIndexing && !existsSync(path.join(outDir, 'pagefind', 'pagefind.js'))) {
		buildPagefind();
	}

	await writeNginxRewrites();
	console.log('\n[BuildDocs] done. Output:', outDir);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});

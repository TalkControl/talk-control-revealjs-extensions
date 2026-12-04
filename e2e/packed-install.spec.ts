import * as sass from 'sass';
import { type Server, createServer } from 'node:http';
import { expect, test } from '@playwright/test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
    mkdir,
    mkdtemp,
    readFile,
    realpath,
    rm,
    stat,
    writeFile,
} from 'node:fs/promises';
import { type AddressInfo } from 'node:net';
import { execFile } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { waitForDeckReady } from './helpers';

/**
 * #192: the package as a consumer gets it. `npm pack` the repository,
 * install the tarball in a blank project, resolve the package entry points
 * the way Node does (so `exports` / `main` are exercised, not just `dist/`),
 * then load a deck (slide, icons, Mermaid diagram) in a browser, once as an
 * ES module and once as a classic script (UMD). Any console error, page
 * error, failed request or 4xx/5xx response fails the test, and so does any
 * request leaving the local server.
 *
 * Needs `dist/` built (`npm run build`): the tarball is packed with
 * `--ignore-scripts`, so `prepare` does not rebuild (and does not rewrite
 * `dist/` under the other specs). Browser-agnostic: it runs on every
 * Playwright project.
 */

const run = promisify(execFile);
const PACKAGE = '@talk-control/talk-control-revealjs-extensions';
const GLOBAL_NAME = 'talk-control-revealjs-extensions';
const REPO_ROOT = process.cwd();
// A highlight.js theme through the `./highlight/*` export.
const HIGHLIGHT_SPECIFIER = `${PACKAGE}/highlight/atom-one-light.light`;

const DECK = `# Packed install

Font Awesome ![](fa-user 'fa-solid fa tc-icons')
Feather ![](circle 'tc-icons feather')

##==##

\`\`\`mermaid h-400
flowchart LR
  A["Packed"] --> B["Diagram"]
\`\`\`
`;

const MIME: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.cjs': 'text/javascript',
    '.css': 'text/css',
    '.md': 'text/markdown',
    '.json': 'application/json',
    '.map': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
};

interface EntryPoints {
    esm: string;
    cjs: string;
    theme: string;
    highlight: string;
}

/** Resolve the package like a consumer's tooling, from the blank project. */
async function resolveEntryPoints(project: string): Promise<EntryPoints> {
    const script = `
        import { createRequire } from 'node:module';
        const require = createRequire(process.cwd() + '/');
        console.log(JSON.stringify({
            esm: import.meta.resolve(${JSON.stringify(PACKAGE)}),
            cjs: require.resolve(${JSON.stringify(PACKAGE)}),
            theme: import.meta.resolve(${JSON.stringify(PACKAGE + '/theme')}),
            highlight: import.meta.resolve(${JSON.stringify(HIGHLIGHT_SPECIFIER)}),
        }));`;
    const { stdout } = await run(
        process.execPath,
        ['--input-type=module', '-e', script],
        { cwd: project }
    );
    const raw = JSON.parse(stdout) as EntryPoints;
    const toPath = (value: string) =>
        value.startsWith('file:') ? fileURLToPath(value) : value;
    return {
        esm: toPath(raw.esm),
        cjs: toPath(raw.cjs),
        theme: toPath(raw.theme),
        highlight: toPath(raw.highlight),
    };
}

function esmPage(urls: Record<keyof EntryPoints, string>): string {
    return `<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8" />
        <title>Packed install (ESM)</title>
        <link rel="stylesheet" href="${urls.theme}" />
        <link rel="stylesheet" href="${urls.highlight}" />
        <script type="importmap">
            { "imports": { "${PACKAGE}": "${urls.esm}" } }
        </script>
    </head>
    <body>
        <div class="reveal"><div class="slides"></div></div>
        <script type="module">
            import {
                Reveal,
                ThemeInitializer,
                featherIconPack,
                fontAwesomeIconPack,
            } from '${PACKAGE}';
            window.Reveal = Reveal; // read by e2e/helpers.ts
            await ThemeInitializer.init({
                slidesFactory: () => [{ path: 'deck.md' }],
                tcMarkedOptions: {
                    fontIcons: [fontAwesomeIconPack(), featherIconPack()],
                },
                tcI18nOptions: { baseMarkdownPath: 'markdown/' },
            });
        </script>
    </body>
</html>`;
}

function umdPage(urls: Record<keyof EntryPoints, string>): string {
    return `<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8" />
        <title>Packed install (UMD)</title>
        <link rel="stylesheet" href="${urls.theme}" />
        <link rel="stylesheet" href="${urls.highlight}" />
    </head>
    <body>
        <div class="reveal"><div class="slides"></div></div>
        <script src="${urls.cjs}"></script>
        <script>
            const lib = window['${GLOBAL_NAME}'];
            window.Reveal = lib.Reveal; // read by e2e/helpers.ts
            lib.ThemeInitializer.init({
                slidesFactory: () => [{ path: 'deck.md' }],
                tcMarkedOptions: {
                    fontIcons: [lib.fontAwesomeIconPack(), lib.featherIconPack()],
                },
                tcI18nOptions: { baseMarkdownPath: 'markdown/' },
            });
        </script>
    </body>
</html>`;
}

test.describe.configure({ mode: 'serial' });

test.describe('the packed package, installed in a blank project', () => {
    let tmp = '';
    let project = '';
    let server: Server;
    let origin = '';
    const pages: Record<'esm' | 'umd', string> = { esm: '', umd: '' };

    test.beforeAll(async () => {
        test.setTimeout(180_000);
        try {
            await stat(path.join(REPO_ROOT, 'dist', 'package.json'));
        } catch {
            throw new Error('dist/ is missing: run `npm run build` first.');
        }

        // `realpath`: on macOS `os.tmpdir()` is behind a symlink, and Node
        // resolves the package to its real path.
        tmp = await mkdtemp(
            path.join(await realpath(os.tmpdir()), 'tc-packed-install-')
        );
        const packDir = path.join(tmp, 'pack');
        project = path.join(tmp, 'project');
        await mkdir(packDir);
        await mkdir(project);

        // `--ignore-scripts`: no `prepare` (= no rebuild of dist/).
        const { stdout } = await run(
            'npm',
            [
                'pack',
                REPO_ROOT,
                '--pack-destination',
                packDir,
                '--ignore-scripts',
                '--json',
            ],
            { cwd: tmp, maxBuffer: 64 * 1024 * 1024 }
        );
        const [{ filename }] = JSON.parse(stdout) as [{ filename: string }];

        await writeFile(
            path.join(project, 'package.json'),
            JSON.stringify({ name: 'blank-consumer', version: '1.0.0' })
        );
        // The bundles embed their dependencies, but npm still installs the
        // declared ones: `--prefer-offline` serves them from the npm cache
        // (filled by `npm ci`) and only reaches the registry for a missing
        // one. The browser never talks to the network (see the page checks).
        await run(
            'npm',
            [
                'install',
                path.join(packDir, filename),
                '--ignore-scripts',
                '--prefer-offline',
                '--no-audit',
                '--no-fund',
                '--no-package-lock',
            ],
            { cwd: project, maxBuffer: 64 * 1024 * 1024 }
        );

        const entries = await resolveEntryPoints(project);
        const urls = Object.fromEntries(
            Object.entries(entries).map(([key, file]) => [
                key,
                '/' + path.relative(project, file).split(path.sep).join('/'),
            ])
        ) as Record<keyof EntryPoints, string>;
        pages.esm = esmPage(urls);
        pages.umd = umdPage(urls);

        server = createServer(async (req, res) => {
            const { pathname } = new URL(req.url ?? '/', 'http://localhost');
            const send = (status: number, type: string, body?: Buffer) => {
                res.writeHead(status, { 'content-type': type });
                res.end(body);
            };
            if (pathname === '/esm.html')
                return send(200, MIME['.html'], Buffer.from(pages.esm));
            if (pathname === '/umd.html')
                return send(200, MIME['.html'], Buffer.from(pages.umd));
            if (pathname === '/markdown/deck.md')
                return send(200, MIME['.md'], Buffer.from(DECK));
            try {
                const file = path.join(project, decodeURIComponent(pathname));
                if (
                    !pathname.startsWith('/node_modules/') ||
                    !file.startsWith(path.join(project, 'node_modules'))
                )
                    throw new Error('outside node_modules');
                if (!(await stat(file)).isFile()) throw new Error('not a file');
                send(
                    200,
                    MIME[path.extname(file)] ?? 'application/octet-stream',
                    await readFile(file)
                );
            } catch {
                send(404, 'text/plain');
            }
        });
        await new Promise<void>((resolve) =>
            server.listen(0, '127.0.0.1', resolve)
        );
        origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });

    test.afterAll(async () => {
        if (server) await new Promise((resolve) => server.close(resolve));
        if (tmp) await rm(tmp, { recursive: true, force: true });
    });

    for (const [format, label] of [
        ['esm', 'ES module'],
        ['umd', 'UMD, classic script'],
    ] as const) {
        test(`${label}: deck, icons and diagram load with no error`, async ({
            page,
        }) => {
            test.setTimeout(60_000);
            const problems: string[] = [];
            page.on('console', (m) => {
                if (m.type() === 'error')
                    problems.push(`console error: ${m.text()}`);
            });
            page.on('pageerror', (e) =>
                problems.push(`page error: ${e.message}`)
            );
            page.on('requestfailed', (r) =>
                problems.push(`request failed: ${r.url()}`)
            );
            page.on('response', (r) => {
                if (r.status() >= 400)
                    problems.push(`HTTP ${r.status()}: ${r.url()}`);
            });
            page.on('request', (r) => {
                if (/^https?:/.test(r.url()) && !r.url().startsWith(origin))
                    problems.push(`external request: ${r.url()}`);
            });

            // A failed check is reported with what the page itself said:
            // the 404 behind a missing diagram is the real cause.
            try {
                await page.goto(`${origin}/${format}.html`);
                await waitForDeckReady(page);

                // The deck: the first slide is shown.
                await expect(
                    page.locator('.reveal .slides h1').first()
                ).toHaveText('Packed install');
                await expect(
                    page.locator('.reveal .slides h1').first()
                ).toBeVisible();

                // Icons: a Font Awesome glyph (its font really loaded) and a
                // Feather SVG.
                const fa = page.locator('.reveal .slides i.fa-user');
                await expect(fa).toBeVisible();
                await expect
                    .poll(() =>
                        page.evaluate(() =>
                            [...document.fonts].some(
                                (f) =>
                                    f.family.includes('Font Awesome') &&
                                    f.status === 'loaded'
                            )
                        )
                    )
                    .toBe(true);
                await expect(
                    page.locator('.reveal .slides svg.feather').first()
                ).toBeVisible();

                // The diagram: drawn as an SVG (Mermaid loaded on demand from
                // the installed package).
                const figure = page.locator(
                    '.reveal .slides figure[data-tc-mermaid]'
                );
                await expect(figure).toHaveCount(1);
                await expect(figure).toHaveAttribute(
                    'data-tc-mermaid-state',
                    'rendered',
                    { timeout: 30_000 }
                );
                await expect(figure.locator('svg')).toHaveCount(1);
            } catch (error) {
                if (problems.length > 0)
                    throw new Error(
                        `${(error as Error).message}\n\nPage problems:\n${problems.join('\n')}`,
                        { cause: error }
                    );
                throw error;
            }

            expect(problems).toEqual([]);
        });
    }

    // #70: the Sass entry point, compiled the way a consumer does it, from the
    // installed package (`exports` + `NodePackageImporter`, no `loadPaths`).
    // The result is plain CSS: one browser is enough to read it back.
    test.describe('Sass entry point', () => {
        test.skip(
            ({ browserName }) => browserName !== 'chromium',
            'Sass is compiled by Node and the CSS read back once: not a per-browser concern'
        );

        const compileConsumer = (source: string) => {
            const warnings: string[] = [];
            const { css } = sass.compileString(source, {
                url: pathToFileURL(path.join(project, 'consumer.scss')),
                importers: [new sass.NodePackageImporter(project)],
                verbose: true,
                logger: { warn: (message) => warnings.push(message) },
            });
            return { css, warnings };
        };

        test('`@use` of ./scss compiles, configured with `with (...)`', async ({
            page,
        }) => {
            const { css, warnings } = compileConsumer(
                `@use 'pkg:${PACKAGE}/scss' with ($main-color: rgb(1, 2, 3), $tc-quote-color: rgb(4, 5, 6));`
            );
            expect(warnings).toEqual([]);
            // The Sass entry is layered too, like the compiled CSS (#35).
            expect(css).toContain('@layer tc.theme');

            await page.setContent(
                `<style>${css}</style><div class="reveal"><div class="slides"></div></div>`
            );
            const read = (name: string) =>
                page.evaluate(
                    (property) =>
                        getComputedStyle(document.documentElement)
                            .getPropertyValue(property)
                            .trim(),
                    name
                );
            expect(await read('--r-main-color')).toBe('rgb(1, 2, 3)');
            expect(await read('--tc-quote-color')).toBe('rgb(4, 5, 6)');
            // Derived in CSS from the main color: it follows the configuration.
            expect(await read('--tc-heading-color')).toBe('rgb(1, 2, 3)');
        });

        test('the inner files are private', () => {
            expect(() =>
                compileConsumer(`@use 'pkg:${PACKAGE}/scss/theme/tokens';`)
            ).toThrow();
        });
    });
});

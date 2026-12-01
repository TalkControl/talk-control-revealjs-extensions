import { type LogLevel, type Logger, createServer } from 'vite';
import { type Page, expect, test } from '@playwright/test';
import { waitForDeckReady } from './helpers';

/**
 * The dev server log (#182), end to end.
 *
 * Why: in #160 a source map referenced by a vendored file was missing from
 * `dist/`. Every test was green, the only trace was a Vite warning in the log
 * of the dev server (`Failed to load source map for …`). Nothing reads that
 * log, so this spec starts its own Vite server (same config as `npm run
 * start`), loads the demo and fails on any warning or error it printed.
 *
 * The server is started by the spec, not by `playwright.config.ts`: the log of
 * the shared server is mixed between all the tests, some of which break things
 * on purpose.
 */

/**
 * Messages that are not about the demo and are tolerated. A new entry needs a
 * reason: this list is meant to stay short.
 */
const TOLERATED: Array<{ pattern: RegExp; reason: string }> = [
    {
        pattern: /unsupported by `configLoader: 'native'`/,
        reason: 'Vite warns about its own config loader (vite.demo.config.ts), whatever the demo does',
    },
];

// The pages that load the vendored files and the demo scripts, each with what
// tells it is loaded (the dev server transforms files when they are requested).
const PAGES: Array<{ path: string; ready: (page: Page) => Promise<void> }> = [
    { path: '/index.html', ready: waitForDeckReady },
    { path: '/index.html?data-type=helpers', ready: waitForDeckReady },
    {
        path: '/prototypes/',
        ready: (page) =>
            page.locator('a[href="cards.html"]').waitFor({ state: 'visible' }),
    },
    {
        path: '/prototypes/cards.html',
        ready: (page) => page.locator('#boards .board').first().waitFor(),
    },
    {
        path: '/prototypes/mermaid-theming.html',
        ready: (page) => page.locator('.cell svg').first().waitFor(),
    },
];

interface LogEntry {
    level: LogLevel;
    message: string;
}

function createCollectingLogger(entries: LogEntry[]): Logger {
    const record = (level: LogLevel) => (message: string) => {
        entries.push({ level, message });
    };
    const warned = new Set<string>();
    return {
        hasWarned: false,
        info: record('info'),
        warn(message) {
            this.hasWarned = true;
            record('warn')(message);
        },
        warnOnce(message) {
            if (!warned.has(message)) {
                warned.add(message);
                this.warn(message);
            }
        },
        error: record('error'),
        clearScreen: () => undefined,
        hasErrorLogged: () => false,
    };
}

const isIntolerable = ({ level, message }: LogEntry): boolean =>
    (level === 'warn' || level === 'error') &&
    !TOLERATED.some(({ pattern }) => pattern.test(message));

test('the dev server prints no warning and no error while the demo loads', async ({
    page,
    browserName,
}) => {
    // The log is the server's: one browser is enough, and the test is heavy.
    test.skip(browserName !== 'chromium', 'server-side log, checked once');
    // Starts a whole Vite server and loads five heavy pages, often next to
    // other workers.
    test.setTimeout(120_000);
    const entries: LogEntry[] = [];
    const server = await createServer({
        configFile: 'vite.demo.config.ts',
        customLogger: createCollectingLogger(entries),
        server: { port: 0, host: '127.0.0.1', open: false },
    });
    try {
        await server.listen();
        const origin = server.resolvedUrls?.local[0]?.replace(/\/$/, '');
        expect(origin, 'the dev server did not start').toBeTruthy();

        for (const { path, ready } of PAGES) {
            await page.goto(`${origin}${path}`);
            await ready(page);
        }
    } finally {
        await server.close();
    }

    expect(
        entries.filter(isIntolerable).map(({ level, message }) => ({
            level,
            // One line, shortened: stack traces are noisy.
            message: message.replace(/\s+/g, ' ').slice(0, 240),
        }))
    ).toEqual([]);
});

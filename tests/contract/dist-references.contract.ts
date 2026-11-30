/**
 * Contract of the references inside `dist/`, checked AFTER `npm run build`.
 *
 * Every relative reference a shipped file makes to another file must resolve to
 * a file we ship: `//# sourceMappingURL=` of scripts, `/*# sourceMappingURL= *\/`
 * and `url()` / `@import` of stylesheets. A missing target is invisible to
 * the bundlers and the unit tests: the browser asks for it, the dev server
 * answers 404 and the only trace is its log (see #160, Feather source map).
 */
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DIST = path.join(ROOT, 'dist');

const SCRIPT_FILE = /\.(?:m?js|cjs)$/;
const STYLE_FILE = /\.css$/;

// Source maps are read from the end of the file only: a script that merely
// quotes the syntax in a string (a bundled copy of a tool, a regex) is not a
// reference.
const TAIL_BYTES = 512;

/**
 * References that do not resolve today and are tracked, not hidden. Each entry
 * is `<file> -> <target>`. Fixing one makes the test fail until the entry is
 * removed, so this list can only shrink.
 */
const KNOWN_ISSUES = [
    // `quote.scss` references an image folder that does not exist (#183).
    'talk-control-revealjs-theme.css -> scss/theme/specifics/images/quotes.webp',
    // Only the woff2 fonts of Font Awesome are vendored on purpose (see
    // `scripts/vendor-manifest.ts`): every browser we target reads woff2, the
    // ttf entries are unused fallbacks of the same `@font-face`.
    'vendor/icons/font-awesome/css/all.min.css -> ../webfonts/fa-brands-400.ttf',
    'vendor/icons/font-awesome/css/all.min.css -> ../webfonts/fa-regular-400.ttf',
    'vendor/icons/font-awesome/css/all.min.css -> ../webfonts/fa-solid-900.ttf',
    'vendor/icons/font-awesome/css/all.min.css -> ../webfonts/fa-v4compatibility.woff2',
    'vendor/icons/font-awesome/css/all.min.css -> ../webfonts/fa-v4compatibility.ttf',
];

function listFiles(dir: string): string[] {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((entry) =>
            entry.isDirectory()
                ? listFiles(path.join(dir, entry.name)).map(
                      (file) => `${entry.name}/${file}`
                  )
                : [entry.name]
        )
        .sort();
}

const isRelative = (target: string): boolean =>
    !/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(target);

/** Relative target of the trailing `sourceMappingURL` comment, if any. */
function sourceMapTarget(source: string): string | undefined {
    const tail = source.slice(-TAIL_BYTES);
    const match = [
        ...tail.matchAll(
            /(?:\/\/[#@]|\/\*[#@])\s*sourceMappingURL=([^\s*]+)\s*(?:\*\/)?\s*$/g
        ),
    ].pop();
    return match && isRelative(match[1]) ? match[1] : undefined;
}

/** Relative targets of the `url()` and `@import` of a stylesheet. */
function cssTargets(source: string): string[] {
    const targets = new Set<string>();
    const patterns = [
        /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]+))\s*\)/g,
        /@import\s+(?:"([^"]*)"|'([^']*)')/g,
    ];
    for (const pattern of patterns) {
        for (const match of source.matchAll(pattern)) {
            const target = match[1] ?? match[2] ?? match[3];
            if (target && isRelative(target)) {
                targets.add(target.split(/[?#]/)[0]);
            }
        }
    }
    return [...targets];
}

function missingFrom(
    files: string[],
    targetsOf: (source: string) => string[]
): string[] {
    const missing: string[] = [];
    for (const file of files) {
        const absolute = path.join(DIST, file);
        for (const target of targetsOf(fs.readFileSync(absolute, 'utf8'))) {
            if (!fs.existsSync(path.resolve(path.dirname(absolute), target))) {
                missing.push(`${file} -> ${target}`);
            }
        }
    }
    return missing;
}

describe('references inside dist/', () => {
    const files = listFiles(DIST);

    it('ships the files to inspect', () => {
        expect(files.filter((f) => SCRIPT_FILE.test(f)).length).toBeGreaterThan(
            0
        );
        expect(files.filter((f) => STYLE_FILE.test(f)).length).toBeGreaterThan(
            0
        );
    });

    it('resolves every source map referenced by a script to a shipped file', () => {
        const missing = missingFrom(
            files.filter((f) => SCRIPT_FILE.test(f)),
            (source) => [sourceMapTarget(source)].filter(Boolean) as string[]
        );
        expect(missing).toEqual([]);
    });

    it('resolves every url() and @import of a stylesheet to a shipped file', () => {
        const missing = missingFrom(
            files.filter((f) => STYLE_FILE.test(f)),
            (source) =>
                [
                    ...cssTargets(source),
                    ...[sourceMapTarget(source)].filter(Boolean),
                ] as string[]
        );
        expect(missing.sort()).toEqual([...KNOWN_ISSUES].sort());
    });
});

describe('reference extraction (self-check)', () => {
    it('reads a trailing line source map comment', () => {
        expect(sourceMapTarget('a();\n//# sourceMappingURL=a.js.map\n')).toBe(
            'a.js.map'
        );
    });

    it('reads a trailing block source map comment', () => {
        expect(sourceMapTarget('a{}\n/*# sourceMappingURL=a.css.map */')).toBe(
            'a.css.map'
        );
    });

    it('ignores an inline data: map and an absolute URL', () => {
        expect(
            sourceMapTarget(
                '//# sourceMappingURL=data:application/json;base64,e30='
            )
        ).toBeUndefined();
        expect(
            sourceMapTarget('//# sourceMappingURL=https://x.test/a.map')
        ).toBeUndefined();
    });

    it('ignores a source map quoted in the middle of a file', () => {
        expect(
            sourceMapTarget('const s = "//# sourceMappingURL=a.map"; run();')
        ).toBeUndefined();
    });

    it('lists relative url() and @import targets only', () => {
        expect(
            cssTargets(
                '@import "./a.css"; a{background:url(img/b.png?v=1)} b{background:url("data:image/png;base64,AA")} c{background:url(https://x.test/c.png)}'
            ).sort()
        ).toEqual(['./a.css', 'img/b.png']);
    });
});

/**
 * Contract of the exported Sass (`dist/scss`, #70), checked AFTER
 * `npm run build`.
 *
 * What a consumer gets must compile on its own: no `loadPaths`, no importer,
 * nothing outside the tree. It must not drag third-party code either: the
 * consumer loads `reveal.css` itself, and highlight.js is only vendored for
 * its two a11y themes.
 */
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SRC = path.join(ROOT, 'src', 'scss');
const DIST = path.join(ROOT, 'dist', 'scss');

function list(
    dir: string,
    keep: (name: string) => boolean,
    prefix = ''
): string[] {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((entry) =>
            entry.isDirectory()
                ? list(
                      path.join(dir, entry.name),
                      keep,
                      `${prefix}${entry.name}/`
                  )
                : keep(entry.name)
                  ? [`${prefix}${entry.name}`]
                  : []
        )
        .sort();
}

function compile(entry: string): { css: string; warnings: string[] } {
    const warnings: string[] = [];
    const { css } = sass.compile(entry, {
        verbose: true,
        logger: { warn: (message) => warnings.push(message.split('\n')[0]) },
    });
    return { css, warnings };
}

describe('dist/scss contract', () => {
    const shipped = list(DIST, () => true);

    it('ships every Sass source and nothing else', () => {
        expect(shipped).toEqual(list(SRC, (name) => name.endsWith('.scss')));
    });

    it('ships no stylesheet of a third party', () => {
        const css = shipped.filter((file) => file.endsWith('.css'));
        expect(css).toEqual([]);
        expect(shipped.filter((file) => /reveal\.css/.test(file))).toEqual([]);
        const sources = shipped.map((file) =>
            fs.readFileSync(path.join(DIST, file), 'utf8')
        );
        expect(sources.filter((text) => /node_modules/.test(text))).toEqual([]);
    });

    it('compiles from dist alone, with no warning, like the sources', () => {
        const fromDist = compile(path.join(DIST, 'index.scss'));
        const fromSrc = compile(path.join(SRC, 'index.scss'));
        expect(fromDist.warnings).toEqual([]);
        expect(fromDist.css).toBe(fromSrc.css);
    });

    it('is exported as ./scss only, behind the `sass` condition', () => {
        const pkg = JSON.parse(
            fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')
        ) as { exports: Record<string, unknown> };
        expect(pkg.exports['./scss']).toEqual({
            sass: './dist/scss/index.scss',
            default: './dist/scss/index.scss',
        });
        // The inner files stay private: their paths are not an API.
        expect(
            Object.keys(pkg.exports).filter((key) => key.startsWith('./scss/'))
        ).toEqual([]);
    });
});

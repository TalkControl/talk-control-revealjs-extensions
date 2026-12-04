#!/usr/bin/env node
/**
 * Ships the Sass entry point (#70): copies `src/scss/**\/*.scss` to
 * `dist/scss/`, run from `postbuild`. Only Sass goes out: no spec, no image.
 * The entry compiles on its own (`dist/scss/index.scss`, no `loadPaths`): the
 * vendored reveal.js / highlight.js sources are part of the tree, and
 * `reveal.css` is not (the consumer loads it, see `docs/sass.md`).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { PROJECT_ROOT } from './utils/dir.utils';
import { fileURLToPath } from 'node:url';

function listScss(dir: string, prefix = ''): string[] {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((entry) =>
            entry.isDirectory()
                ? listScss(
                      path.join(dir, entry.name),
                      `${prefix}${entry.name}/`
                  )
                : entry.name.endsWith('.scss')
                  ? [`${prefix}${entry.name}`]
                  : []
        );
}

export function copyScss(
    src: string = path.join(PROJECT_ROOT, 'src', 'scss'),
    dest: string = path.join(PROJECT_ROOT, 'dist', 'scss')
): void {
    const files = listScss(src);
    if (!files.includes('index.scss'))
        throw new Error(`No index.scss in ${src}: nothing to ship.`);
    fs.rmSync(dest, { recursive: true, force: true });
    for (const file of files) {
        const target = path.join(dest, file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(src, file), target);
    }
}

if (
    process.argv[1] &&
    path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
    copyScss();
    console.log('Copied the Sass sources to dist/scss.');
}

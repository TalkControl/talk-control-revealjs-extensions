import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copyScss } from './copy-scss';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function write(root: string, file: string, content = ''): void {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
}

function list(dir: string, prefix = ''): string[] {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((entry) =>
            entry.isDirectory()
                ? list(path.join(dir, entry.name), `${prefix}${entry.name}/`)
                : [`${prefix}${entry.name}`]
        )
        .sort();
}

describe('copyScss (#70)', () => {
    let tmp = '';
    let src = '';
    let dest = '';

    beforeEach(() => {
        tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-copy-scss-'));
        src = path.join(tmp, 'src');
        dest = path.join(tmp, 'dist', 'scss');
    });

    afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

    it('copies the Sass sources and keeps the tree', () => {
        write(src, 'index.scss', '@use "theme/a";');
        write(src, 'theme/_a.scss', 'a{b:c}');
        write(src, 'theme/vendor/x/y.scss', 'y{}');
        copyScss(src, dest);
        expect(list(dest)).toEqual([
            'index.scss',
            'theme/_a.scss',
            'theme/vendor/x/y.scss',
        ]);
        expect(fs.readFileSync(path.join(dest, 'theme/_a.scss'), 'utf8')).toBe(
            'a{b:c}'
        );
    });

    it('leaves out everything that is not Sass (specs, images)', () => {
        write(src, 'index.scss');
        write(src, 'index.spec.ts');
        write(src, 'theme/a.guard.spec.ts');
        write(src, 'theme/images/quotes.webp');
        copyScss(src, dest);
        expect(list(dest)).toEqual(['index.scss']);
    });

    it('removes what a previous run left behind', () => {
        write(dest, 'old/_gone.scss');
        write(src, 'index.scss');
        copyScss(src, dest);
        expect(list(dest)).toEqual(['index.scss']);
    });

    it('fails when the entry point is missing', () => {
        write(src, 'theme/_a.scss');
        expect(() => copyScss(src, dest)).toThrow(/index\.scss/);
    });
});

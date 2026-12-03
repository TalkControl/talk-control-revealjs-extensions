#!/usr/bin/env node
/**
 * Vendored third-party Sass sources (#70).
 *
 * The exported Sass entry point (`@use '…/scss'`) must compile in a consumer
 * project without any `loadPaths` or `pkg:` importer. reveal.js 6 does not
 * export its theme template (`css/theme/template/*.scss`) and a bare
 * `highlight.js/scss/*` import would need the consumer's importer, so the few
 * files we need are copied verbatim next to our sources.
 *
 * Usage:
 *   npm run sass:vendor-sync    # copy from node_modules
 *   npm run sass:vendor-check   # verify the copies are in sync (CI), exit 1 on drift
 *
 * Never edit the copies: bump the dependency, then run the sync.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { PROJECT_ROOT } from './utils/dir.utils';
import { fileURLToPath } from 'node:url';

export interface SassVendorEntry {
    /** Path inside `node_modules/`. */
    from: string;
    /** Path relative to the repository root. */
    to: string;
}

const VENDOR_DIR = 'src/scss/theme/vendor';

export const SASS_VENDOR_MANIFEST: SassVendorEntry[] = [
    {
        from: 'reveal.js/css/theme/template/settings.scss',
        to: `${VENDOR_DIR}/reveal-template/settings.scss`,
    },
    {
        from: 'reveal.js/css/theme/template/theme.scss',
        to: `${VENDOR_DIR}/reveal-template/theme.scss`,
    },
    {
        from: 'highlight.js/scss/a11y-light.scss',
        to: `${VENDOR_DIR}/highlight/a11y-light.scss`,
    },
    {
        from: 'highlight.js/scss/a11y-dark.scss',
        to: `${VENDOR_DIR}/highlight/a11y-dark.scss`,
    },
];

export function syncSassVendor(root: string = PROJECT_ROOT): void {
    for (const { from, to } of SASS_VENDOR_MANIFEST) {
        const target = path.join(root, to);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(root, 'node_modules', from), target);
    }
}

/** Returns the vendored files that are missing or differ from node_modules. */
export function checkSassVendor(root: string = PROJECT_ROOT): string[] {
    return SASS_VENDOR_MANIFEST.filter(({ from, to }) => {
        const target = path.join(root, to);
        return (
            !fs.existsSync(target) ||
            !fs
                .readFileSync(target)
                .equals(fs.readFileSync(path.join(root, 'node_modules', from)))
        );
    }).map(({ to }) => to);
}

if (
    process.argv[1] &&
    path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
    if (process.argv.includes('--check')) {
        const drifted = checkSassVendor();
        if (drifted.length > 0) {
            console.error(
                `Vendored Sass out of sync, run \`npm run sass:vendor-sync\`:\n${drifted.map((f) => `  - ${f}`).join('\n')}`
            );
            process.exit(1);
        }
        console.log('Vendored Sass in sync.');
    } else {
        syncSassVendor();
        console.log(
            `Synced ${SASS_VENDOR_MANIFEST.length} vendored Sass files.`
        );
    }
}

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';
import { pathToFileURL } from 'node:url';

/**
 * Contract of the Sass entry point `src/scss/index.scss` (#70).
 *
 * Sass is only a facade: its variables pre-fill `:root { --r-* }` and
 * `:root { --tc-* }`, components only read `var(--…)`. These tests compile
 * the real entry (no mock) with the Sass API and no `loadPaths`: everything
 * the entry needs must be resolvable relative to it, as it is for a consumer.
 */
const SCSS_DIR = __dirname;
const CONFIG = path.join(SCSS_DIR, 'theme', '_config.scss');

/** Files allowed to read the configuration variables. */
const CONFIG_READERS = new Set([
    'index.scss', // `@forward`s the configuration
    '_reveal-settings.scss',
    '_tokens.scss',
]);

function compile(withConfig?: Record<string, string>): {
    css: string;
    warnings: string[];
} {
    const warnings: string[] = [];
    const logger: sass.Logger = {
        warn: (message, options) =>
            warnings.push(
                `[${options.deprecation ? options.deprecationType.id : 'warning'}] ${message.split('\n')[0]}`
            ),
    };
    const configuration = withConfig
        ? ` with (${Object.entries(withConfig)
              .map(([name, value]) => `$${name}: ${value}`)
              .join(', ')})`
        : '';
    const { css } = sass.compileString(`@use 'index'${configuration};`, {
        url: pathToFileURL(path.join(SCSS_DIR, 'consumer.scss')),
        verbose: true,
        logger,
    });
    return { css, warnings };
}

function listScss(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return listScss(full);
        return entry.name.endsWith('.scss') ? [full] : [];
    });
}

/** Names (without `$`) declared in `_config.scss`. */
function configVariables(): string[] {
    const source = fs.readFileSync(CONFIG, 'utf-8');
    return [...source.matchAll(/^\$([a-z0-9-]+):/gm)].map((m) => m[1]);
}

/** Custom properties declared in the `:root` blocks (not per-slide ones). */
function customProperties(css: string, prefix: '--r-' | '--tc-'): string[] {
    const names = new Set<string>();
    for (const root of css.matchAll(/:root\s*{([^}]*)}/g)) {
        for (const match of root[1].matchAll(/^\s*(--[a-z0-9-]+):/gm)) {
            if (match[1].startsWith(prefix)) names.add(match[1]);
        }
    }
    return [...names];
}

describe('sass entry point (#70)', () => {
    const defaults = compile();

    it('compiles without any deprecation warning', () => {
        expect(defaults.warnings).toEqual([]);
    });

    it('hardcodes no node_modules path in the sources', () => {
        const offenders = listScss(SCSS_DIR).filter((file) =>
            /node_modules/.test(fs.readFileSync(file, 'utf-8'))
        );
        expect(offenders.map((f) => path.relative(SCSS_DIR, f))).toEqual([]);
    });

    it('reads the configuration only in the reveal settings and the tokens', () => {
        const offenders = listScss(SCSS_DIR)
            .filter((file) => !file.includes(`${path.sep}vendor${path.sep}`))
            .filter((file) => !CONFIG_READERS.has(path.basename(file)))
            .filter((file) => path.basename(file) !== '_config.scss')
            .filter((file) =>
                /config\.\$|@(use|forward)\s+['"][^'"]*config['"]/.test(
                    fs.readFileSync(file, 'utf-8')
                )
            );
        expect(offenders.map((f) => path.relative(SCSS_DIR, f))).toEqual([]);
    });

    it('emits the settings, the components, the tokens, then the reveal theme and the UI, in that order', () => {
        const witnesses = [
            '--r-main-color:', // reveal settings :root
            '.with-code', // components (code-slides)
            '--tc-heading-title-font-size:', // tokens :root
            '.reveal-viewport', // reveal theme template
            '#tc-configurator-trigger', // UI
        ];
        const positions = witnesses.map((w) => defaults.css.indexOf(w));
        expect(positions.every((p) => p >= 0)).toBe(true);
        expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    });

    it('declares the cascade layers first, then fills them (#35)', () => {
        const css = defaults.css;
        const declaration = css.indexOf('@layer tc, tc-override;');
        const guards = css.indexOf('@layer tc.guards {');
        const theme = css.indexOf('@layer tc.theme {');
        expect(declaration).toBeGreaterThanOrEqual(0);
        expect(guards).toBeGreaterThan(declaration);
        expect(theme).toBeGreaterThan(guards);
        // A consumer entry compiled alone: the library CSS is only in layers.
        expect(css.indexOf('.with-code')).toBeGreaterThan(theme);
        expect(css.indexOf('--r-main-color:')).toBeGreaterThan(theme);
    });

    it('derives the main color tokens in CSS, not in Sass', () => {
        for (const name of [
            '--tc-heading-color',
            '--tc-table-header-bg',
            '--tc-credits-color',
            '--tc-icon-color',
        ]) {
            expect(defaults.css).toContain(`${name}: var(--r-main-color)`);
        }
    });

    it('changes only :root custom properties when $main-color is configured', () => {
        const red = compile({ 'main-color': 'red' });
        const before = defaults.css.split('\n');
        const after = red.css.split('\n');
        expect(after).toHaveLength(before.length);
        // Indentation depends on the layer nesting: compare the declarations.
        const changed = after
            .filter((line, i) => line !== before[i])
            .map((line) => line.trim());
        expect(changed.sort()).toEqual(
            ['--r-main-color: red;', '--r-heading-color: red;'].sort()
        );
        expect(red.warnings).toEqual([]);
    });

    it('maps every configuration variable to its custom property, both ways', () => {
        const variables = configVariables();
        const fromSass = variables.map((name) =>
            name.startsWith('tc-') ? `--${name}` : `--r-${name}`
        );
        const fromCss = [
            ...customProperties(defaults.css, '--r-'),
            ...customProperties(defaults.css, '--tc-'),
        ];
        // `--r-*` also come from the vendored reveal theme (e.g. layout
        // helpers): only the ones declared in the settings :root matter, so
        // compare the Sass side against the CSS, not the reverse for `--r-*`.
        const missing = fromSass.filter((name) => !fromCss.includes(name));
        expect(missing).toEqual([]);
        const unconfigurableTc = customProperties(defaults.css, '--tc-').filter(
            (name) => !fromSass.includes(name)
        );
        expect(unconfigurableTc).toEqual([]);
    });

    it('lets every configuration variable reach its custom property', () => {
        const variables = configVariables();
        const configuration: Record<string, string> = {};
        for (const name of variables) {
            configuration[name] =
                name === 'link-color' ? '#123456' : `sentinel-${name}`;
        }
        const { css, warnings } = compile(configuration);
        expect(warnings).toEqual([]);
        const missing = variables.filter((name) => {
            const property = name.startsWith('tc-')
                ? `--${name}`
                : `--r-${name}`;
            const expected =
                name === 'link-color' ? '#123456' : `sentinel-${name}`;
            return !css.includes(`${property}: ${expected};`);
        });
        expect(missing).toEqual([]);
    });

    it('accepts RGB lists and quoted font lists', () => {
        const { css } = compile({
            'overlay-element-bg-color': '(10, 20, 30)',
            'heading-font': "('Space Grotesk', sans-serif)",
        });
        expect(css).toContain('--r-overlay-element-bg-color: 10, 20, 30;');
        expect(css).toContain('--r-heading-font: Space Grotesk, sans-serif;');
    });

    it('emits no relative url(): a consumer compiles it from its own project', () => {
        // A relative `url()` is copied as is into the consumer's CSS and is
        // resolved against that CSS, not against our sources.
        const urls = [
            ...defaults.css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g),
        ]
            .map((m) => m[2])
            .filter((url) => !/^(data:|https?:|#)/.test(url));
        expect(urls).toEqual([]);
    });

    it('keeps the quotes of the speaker grid areas', () => {
        expect(defaults.css).toMatch(
            /--tc-speaker-grid-template-areas:\s*(["'])title title title title title\1\s+(["'])img\s+rules rules badge-1 badge-4\2/
        );
    });
});

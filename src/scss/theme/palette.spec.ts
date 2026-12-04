import * as fs from 'node:fs';
import * as path from 'node:path';
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../../scripts/utils/contrast.utils';
import { pathToFileURL } from 'node:url';

/**
 * Shared palette (#162, also used by the cards of #136): ten colors, each
 * with a fill `--tc-<name>`, a text color `--tc-<name>-contrast` and an
 * outline `--tc-<name>-edge`.
 *
 * Accessibility is a delivery criterion: text on the fill reaches 4.5:1
 * (WCAG 1.4.3) and the outline reaches 3:1 on the slide background (WCAG
 * 1.4.11). Checked for the default theme (the compiled Sass), and for the
 * dark and `sample` themes of the demo.
 */
const ROOT = path.resolve(__dirname, '../../..');
const SCSS_ENTRY = path.join(ROOT, 'src', 'scss');

const NAMES = [
    'primary',
    'accent',
    'info',
    'success',
    'warning',
    'danger',
    'muted',
    'highlight',
    'dark',
    'light',
] as const;

const TEXT_MIN = 4.5;
const EDGE_MIN = 3;

type Properties = Record<string, string>;

function declarations(block: string): Properties {
    const props: Properties = {};
    for (const m of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
        props[m[1]] = m[2].replace(/\s+/g, ' ').trim();
    }
    return props;
}

/** Custom properties of the `:root` blocks of the compiled default theme. */
function defaultProperties(): Properties {
    const { css } = sass.compileString(`@use 'index';`, {
        url: pathToFileURL(path.join(SCSS_ENTRY, 'consumer.scss')),
    });
    const props: Properties = {};
    for (const root of css.matchAll(/:root\s*{([^}]*)}/g)) {
        Object.assign(props, declarations(root[1]));
    }
    return props;
}

/** Custom properties of a demo theme: `body[data-theme='<name>'] { … }`. */
function demoThemeProperties(theme: string): Properties {
    const css = fs.readFileSync(
        path.join(ROOT, 'demo', `theme-${theme}.css`),
        'utf-8'
    );
    const block = new RegExp(
        `body\\[data-theme='${theme}'\\]\\s*{([^}]*)}`
    ).exec(css);
    if (!block) throw new Error(`No theme block for ${theme}`);
    return declarations(block[1]);
}

function color(value: string | undefined): string {
    if (value === undefined) throw new Error('Missing color');
    return value.toLowerCase() === 'white' ? '#fff' : value;
}

const defaults = defaultProperties();

const THEMES: Record<string, Properties> = {
    default: defaults,
    dark: { ...defaults, ...demoThemeProperties('dark') },
    sample: { ...defaults, ...demoThemeProperties('sample') },
};

describe('shared palette (#162)', () => {
    it('declares fill, contrast and edge for the ten names', () => {
        const expected = NAMES.flatMap((name) => [
            `--tc-${name}`,
            `--tc-${name}-contrast`,
            `--tc-${name}-edge`,
        ]);
        expect(expected.filter((prop) => !(prop in defaults))).toEqual([]);
    });

    for (const [theme, props] of Object.entries(THEMES)) {
        describe(`theme ${theme}`, () => {
            const slide = color(props['--r-background-color']);

            for (const name of NAMES) {
                it(`tc-${name}: text >= ${TEXT_MIN}:1 on its fill`, () => {
                    const ratio = contrastRatio(
                        color(props[`--tc-${name}-contrast`]),
                        color(props[`--tc-${name}`])
                    );
                    expect(ratio).toBeGreaterThanOrEqual(TEXT_MIN);
                });

                it(`tc-${name}: edge >= ${EDGE_MIN}:1 on the slide`, () => {
                    const ratio = contrastRatio(
                        color(props[`--tc-${name}-edge`]),
                        slide
                    );
                    expect(ratio).toBeGreaterThanOrEqual(EDGE_MIN);
                });
            }
        });
    }
});

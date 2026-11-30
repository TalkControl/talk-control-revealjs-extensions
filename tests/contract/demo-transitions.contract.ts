import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * #168: the transitions demo shows everything the transitions can display.
 *
 * Every `--tc-transition-*` custom property of the theme must have an example
 * in `demo/markdown/01-classics/20_transitions.md`, and each example is
 * followed by its "Code to produce" slide, so the variable name appears at
 * least twice (the slide, then the code). The `data-tc-transition-*` form
 * (written on the heading, see docs/attributes.md) is demonstrated too.
 */

const ROOT = path.resolve(__dirname, '..', '..');
const PROPERTIES = path.join(
    ROOT,
    'src/scss/theme/talk-control-custom-properties.scss'
);
const DEMO = path.join(ROOT, 'demo/markdown/01-classics/20_transitions.md');

function transitionVariables(): string[] {
    const scss = fs.readFileSync(PROPERTIES, 'utf8');
    return [
        ...new Set(scss.match(/--tc-transition-[a-z0-9-]+(?=\s*:)/g) ?? []),
    ];
}

function occurrences(text: string, needle: string): number {
    return text.split(needle).length - 1;
}

describe('transitions demo (#168)', () => {
    const demo = fs.readFileSync(DEMO, 'utf8');
    const variables = transitionVariables();

    it('finds the transition variables of the theme', () => {
        // Guard against a regex that silently matches nothing.
        expect(variables.length).toBeGreaterThanOrEqual(10);
    });

    it.each(variables)(
        '%s has an example and its "Code to produce" slide',
        (variable) => {
            expect(occurrences(demo, variable)).toBeGreaterThanOrEqual(2);
        }
    );

    it('shows a transition without a subtitle', () => {
        // A `transition` slide whose body has a title and no `##` subtitle.
        const slides = demo.split(/^##==##$/m);
        const titleOnly = slides.filter(
            (slide) =>
                /class="transition[^"]*"/.test(slide) &&
                /^# /m.test(slide) &&
                !/^## /m.test(slide) &&
                !/Code to produce/.test(slide)
        );
        expect(titleOnly.length).toBeGreaterThanOrEqual(1);
    });

    it('demonstrates the data-tc-transition-* attributes on the heading', () => {
        expect(occurrences(demo, 'data-tc-transition-')).toBeGreaterThanOrEqual(
            2
        );
    });

    it('does not use a text color under the AA contrast on white', () => {
        // `cornflowerblue` is 2.97:1 on white: royalblue (4.85:1) replaces it.
        expect(demo).not.toMatch(/cornflowerblue/);
    });
});

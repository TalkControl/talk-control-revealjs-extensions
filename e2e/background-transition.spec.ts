import { type Page, expect, test } from '@playwright/test';
import { waitForDeckReady } from './helpers';

/**
 * Light <-> dark slide changes (#9). With the default `none` transition the
 * content used to switch at once while the background (a fixed 800 ms fade
 * in reveal.js) was still light: light text on a light page for ~300 ms. The
 * content now follows the background clock (`--tc-bg-transition-duration` and
 * `--tc-bg-transition-easing`).
 *
 * What is tested is our setting, not the browser's animation engine: the
 * computed `transition-*` of the entering slide and of its backgrounds come
 * from the same two variables. A reading of the opacity at a given instant
 * depends on when the browser starts each animation (WebKit starts one late
 * on a loaded machine, #210), which is not ours to guarantee.
 */

type RevealWithBackground = {
    getSlideBackground: (el: Element) => HTMLElement;
};

interface Transition {
    properties: string[];
    durations: string[];
    easings: string[];
    delays: string[];
}

interface Sample {
    /** What the two variables resolve to, read from a probe element. */
    expected: { duration: string; easing: string };
    content: Transition;
    background: Transition;
    /** The wrapper of the vertical stack that holds the slide, if any. */
    stackBackground: Transition | null;
}

// The entering slide is the first dark code slide of the classics deck, a
// slide of a vertical stack (so the stack has a wrapping background too).
async function sample(page: Page, url: string): Promise<Sample> {
    await page.goto(url);
    await waitForDeckReady(page);
    return page.evaluate(() => {
        // Split on the commas that are not inside `cubic-bezier(…)`.
        const list = (value: string) =>
            value.split(/,(?![^(]*\))/).map((v) => v.trim());
        const read = (el: Element): Transition => {
            const style = getComputedStyle(el);
            return {
                properties: list(style.transitionProperty),
                durations: list(style.transitionDuration),
                easings: list(style.transitionTimingFunction),
                delays: list(style.transitionDelay),
            };
        };

        // Let the browser normalise the variables (`.8s` -> `0.8s`).
        const probe = document.createElement('div');
        probe.style.transition =
            'opacity var(--tc-bg-transition-duration) var(--tc-bg-transition-easing)';
        document.body.append(probe);
        const expected = {
            duration: getComputedStyle(probe).transitionDuration,
            easing: getComputedStyle(probe).transitionTimingFunction,
        };
        probe.remove();

        const dark = document.querySelector('.slides section.with-code-dark')!;
        const background = (
            window.Reveal as unknown as RevealWithBackground
        ).getSlideBackground(dark);
        const stack = background.closest('.slide-background.stack');
        return {
            expected,
            content: read(dark),
            background: read(background),
            stackBackground: stack ? read(stack) : null,
        };
    });
}

function expectSameClock(s: Sample): void {
    const { duration, easing } = s.expected;
    const transitions = [
        ['content', s.content],
        ['background', s.background],
        ['stack background', s.stackBackground],
    ] as const;
    for (const [name, transition] of transitions) {
        if (!transition) continue;
        for (const value of transition.durations)
            expect(value, `${name} duration`).toBe(duration);
        for (const value of transition.easings)
            expect(value, `${name} easing`).toBe(easing);
        for (const value of transition.delays)
            expect(value, `${name} delay`).toBe('0s');
    }
    // The content fades (opacity) and the background animates everything.
    expect(s.content.properties).toContain('opacity');
    expect(
        ['all', 'opacity'].some((p) => s.background.properties.includes(p))
    ).toBe(true);
}

test.describe('light to dark slide change (#9)', () => {
    for (const transition of ['none', 'fade']) {
        test(`${transition}: the content and the background share one clock`, async ({
            page,
        }) => {
            const s = await sample(
                page,
                `/index.html?data-type=classics&transition=${transition}`
            );
            // The default is the 800 ms of reveal.js, and the stack wrapper
            // is really there (the element the old test could not rely on).
            expect(s.expected.duration).toBe('0.8s');
            expect(s.stackBackground).not.toBeNull();
            expectSameClock(s);
        });
    }

    test('the duration and the easing are CSS variables: changed, both follow', async ({
        page,
    }) => {
        await page.addInitScript(() => {
            document.addEventListener('DOMContentLoaded', () => {
                const root = document.documentElement.style;
                root.setProperty('--tc-bg-transition-duration', '2s');
                root.setProperty(
                    '--tc-bg-transition-easing',
                    'cubic-bezier(0, 0, 1, 1)'
                );
            });
        });
        const s = await sample(page, '/index.html?data-type=classics');
        expect(s.expected.duration).toBe('2s');
        expectSameClock(s);
    });

    test('the duration is a CSS variable, set to 0s the old behavior is back', async ({
        page,
    }) => {
        await page.addInitScript(() => {
            document.addEventListener('DOMContentLoaded', () => {
                document.documentElement.style.setProperty(
                    '--tc-bg-transition-duration',
                    '0s'
                );
            });
        });
        const s = await sample(page, '/index.html?data-type=classics');
        expect(s.expected.duration).toBe('0s');
        expectSameClock(s);
        // Nothing fades any more: the content switches at once, like before.
        expect(s.content.durations.every((d) => d === '0s')).toBe(true);
        expect(s.background.durations.every((d) => d === '0s')).toBe(true);
    });
});

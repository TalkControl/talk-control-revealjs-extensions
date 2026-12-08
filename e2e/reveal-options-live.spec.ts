/* eslint-disable @typescript-eslint/no-explicit-any */
import { type Page, expect, test } from '@playwright/test';

import { REVEAL_OPTIONS_META } from '../src/addons/tc-reveal-options-meta';
import { TC_REVEAL_DEFAULTS } from '../src/addons/tc-reveal-options';
import { waitForDeckReady } from './helpers';

/**
 * Spike of #67: for every option of the Presentation tab, does
 * `Reveal.configure()` alone change something observable, without a reload?
 *
 * The verdict of the table (`apply: 'live' | 'reload'`) is checked against a
 * measure: each option has a probe (what to look at), a value to apply, and
 * an optional arrangement. The probe runs before and after the
 * `Reveal.configure()` call; the result must differ for a `live` option and
 * must NOT differ for a `reload` one. A wrong class fails here and is
 * corrected in `REVEAL_OPTIONS_META`.
 *
 * The deck is a small set of slides served in place of the demo's, so the
 * probes find what they need (a stack, an auto-animate pair, fragments,
 * media, an iframe, a link, a hidden slide) whatever the demo contains.
 */

/** A 0.2 s silent WAV, so that the browser really loads (and can play) it. */
function silentWav(): string {
    const samples = 1600; // 8 kHz, 8 bit mono
    const buffer = Buffer.alloc(44 + samples, 128);
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + samples, 4);
    buffer.write('WAVEfmt ', 8);
    buffer.writeUInt32LE(16, 16);
    buffer.writeUInt16LE(1, 20);
    buffer.writeUInt16LE(1, 22);
    buffer.writeUInt32LE(8000, 24);
    buffer.writeUInt32LE(8000, 28);
    buffer.writeUInt16LE(1, 32);
    buffer.writeUInt16LE(8, 34);
    buffer.write('data', 36);
    buffer.writeUInt32LE(samples, 40);
    return `data:audio/wav;base64,${buffer.toString('base64')}`;
}

const SPIKE_SLIDES: Record<string, string> = {
    's0.md': '# Zero',
    'anim.md': [
        '<!-- .slide: data-auto-animate id="spike-a1" -->',
        '<h2 style="font-size:20px">Title</h2>',
        '',
        '##==##',
        '',
        '<!-- .slide: data-auto-animate id="spike-a2" -->',
        '<h2 style="font-size:60px">Title</h2>',
        '<p>Only here</p>',
    ].join('\n'),
    'hidden.md':
        '<!-- .slide: data-visibility="hidden" id="spike-hidden" -->\n# Hidden',
    'frag.md':
        '<!-- .slide: id="spike-frag" -->\n<p class="fragment">A</p>\n<p class="fragment">B</p>',
    'media.md': `<!-- .slide: id="spike-media" -->
<audio id="spike-audio" preload="auto" src="${silentWav()}"></audio>`,
    'iframe.md':
        '<!-- .slide: id="spike-iframe-slide" -->\n<iframe id="spike-iframe" data-src="about:blank" width="100" height="50"></iframe>',
    'link.md':
        '<!-- .slide: id="spike-link-slide" -->\n<a id="spike-link" href="about:blank">link</a>',
    // Last, so that the right arrow only exists in linear mode and `next()`
    // only wraps when `loop` is on.
    'stack.md': [
        '<!-- .slide: id="spike-stack-a" -->',
        '# Stack A',
        '',
        '##--##',
        '',
        '<!-- .slide: id="spike-stack-b" -->',
        '# Stack B',
    ].join('\n'),
};

async function useSpikeDeck(page: Page): Promise<void> {
    for (const [name, body] of Object.entries(SPIKE_SLIDES)) {
        await page.route(`**/markdown/spike/${name}`, (route) =>
            route.fulfill({ contentType: 'text/markdown', body })
        );
    }
    await page.route('**/scripts/slides.js', async (route) => {
        const response = await route.fetch();
        const source = await response.text();
        const files = Object.keys(SPIKE_SLIDES).map((n) => `spike/${n}`);
        const patched = source.replace(
            'slidesFactory: formation,',
            `slidesFactory: () => ${JSON.stringify(files)}.map((path) => ({ path })),`
        );
        if (patched === source) {
            throw new Error(
                '`slidesFactory: formation,` not found in slides.js'
            );
        }
        await route.fulfill({ response, body: patched });
    });
}

/** Helpers installed in the page: navigation by element id, sleep. */
const INSTALL = () => {
    const w = window as any;
    w.__goTo = (id: string, v?: number) => {
        const el = document.getElementById(id);
        const idx = w.Reveal.getIndices(el);
        w.Reveal.slide(idx.h, v ?? idx.v);
    };
    w.__sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
};

// `Reveal` and the helpers above exist in the page only: the callbacks given
// to `page.evaluate` run there.
declare const Reveal: any;
declare const __goTo: (id: string, v?: number) => void;
declare const __sleep: (ms: number) => Promise<void>;

type Probe = {
    /** Value given to `Reveal.configure()`. */
    value: unknown;
    /** Options applied (and left alone) before the first measure. */
    arrange?: Record<string, unknown>;
    /** Runs in the page; returns something JSON-comparable. */
    probe: () => Promise<unknown> | unknown;
    /** Replaces `probe` when the effect is not in the deck itself. */
    custom?: (page: Page) => Promise<unknown>;
    /** Run the page as a phone (for the mobile-only options). */
    mobile?: boolean;
};

const PROBES: Record<string, Probe> = {
    // Navigation
    navigationMode: {
        value: 'linear',
        probe: () => {
            // The stack is the last slide: its right arrow exists in linear mode only.
            __goTo('spike-stack-a');
            const routes = Reveal.availableRoutes();
            return [
                document
                    .querySelector('.reveal')!
                    .getAttribute('data-navigation-mode'),
                routes.right,
            ];
        },
    },
    loop: {
        value: true,
        probe: () => {
            __goTo('spike-stack-b');
            Reveal.next();
            return Reveal.getIndices().h;
        },
    },
    rtl: {
        value: true,
        probe: () =>
            document.querySelector('.reveal')!.classList.contains('rtl'),
    },
    mouseWheel: {
        value: true,
        probe: () => {
            Reveal.slide(0, 0);
            document.dispatchEvent(
                new WheelEvent('wheel', { deltaY: 200, detail: 1 })
            );
            return Reveal.getIndices().h;
        },
    },
    touch: {
        value: false,
        probe: () => {
            Reveal.slide(0, 0);
            const el = document.querySelector('.reveal')!;
            const fire = (type: string, x: number) =>
                el.dispatchEvent(
                    new PointerEvent(type, {
                        pointerType: 'touch',
                        pointerId: 1,
                        clientX: x,
                        clientY: 200,
                        bubbles: true,
                    })
                );
            fire('pointerdown', 600);
            fire('pointermove', 400);
            fire('pointerup', 400);
            return Reveal.getIndices().h;
        },
    },
    overview: {
        value: false,
        probe: () => {
            Reveal.toggleOverview(true);
            const active = Reveal.isOverview();
            Reveal.toggleOverview(false);
            return active;
        },
    },
    help: {
        value: false,
        probe: () => {
            Reveal.toggleHelp(true);
            const shown = !!document.querySelector('.r-overlay-help');
            Reveal.toggleHelp(false);
            return shown;
        },
    },
    pause: {
        value: false,
        probe: () => {
            Reveal.togglePause(true);
            const paused = Reveal.isPaused();
            Reveal.togglePause(false);
            return paused;
        },
    },
    autoSlide: {
        value: 400,
        probe: async () => {
            Reveal.slide(0, 0);
            await __sleep(1200);
            return Reveal.getIndices().h;
        },
    },
    autoSlideStoppable: {
        arrange: { autoSlide: 60000 },
        value: false,
        probe: () => !!document.querySelector('.playback'),
    },
    defaultTiming: {
        value: 10,
        probe: () => undefined,
        // Only the speaker view reads it: its pacing timer shows up when a
        // default timing is set. Open the speaker view the way a user does.
        custom: async (page) => {
            const popupPromise = page.waitForEvent('popup');
            // the previous speaker view took the focus
            await page.bringToFront();
            await page.keyboard.press('s');
            const popup = await popupPromise;
            await popup.waitForSelector('.pacing', { state: 'attached' });
            // shown once the speaker view has read the config; when no
            // default timing is set it stays hidden, so give up after 2 s
            await popup
                .waitForFunction(
                    () =>
                        (document.querySelector('.pacing') as HTMLElement).style
                            .display !== 'none',
                    undefined,
                    { timeout: 2000 }
                )
                .catch(() => undefined);
            const display = await popup.evaluate(
                () =>
                    (document.querySelector('.pacing') as HTMLElement).style
                        .display
            );
            await popup.close();
            return display;
        },
    },

    // Transitions
    transition: {
        value: 'zoom',
        probe: () =>
            document.querySelector('.reveal')!.classList.contains('zoom'),
    },
    transitionSpeed: {
        value: 'slow',
        probe: () =>
            document
                .querySelector('.reveal')!
                .getAttribute('data-transition-speed'),
    },
    backgroundTransition: {
        value: 'zoom',
        probe: () =>
            document
                .querySelector('.reveal')!
                .getAttribute('data-background-transition'),
    },
    autoAnimate: {
        arrange: { autoAnimateDuration: 5 },
        value: false,
        probe: async () => {
            __goTo('spike-a1');
            await __sleep(50);
            __goTo('spike-a2');
            await __sleep(150);
            return document
                .getElementById('spike-a2')!
                .getAttribute('data-auto-animate');
        },
    },
    autoAnimateEasing: {
        arrange: { autoAnimateDuration: 5 },
        value: 'linear',
        probe: async () => {
            __goTo('spike-a1');
            await __sleep(50);
            __goTo('spike-a2');
            await __sleep(150);
            return /\d+s (ease|linear|ease-in|ease-out|ease-in-out) /.exec(
                Array.from(document.querySelectorAll('style'))
                    .map((s) => s.textContent ?? '')
                    .filter((css) => css.includes('data-auto-animate'))
                    .join('')
            )?.[1];
        },
    },
    autoAnimateDuration: {
        value: 3,
        probe: async () => {
            __goTo('spike-a1');
            await __sleep(50);
            __goTo('spike-a2');
            await __sleep(150);
            return /transition:[^;}]*?(\d+(?:\.\d+)?)s /.exec(
                Array.from(document.querySelectorAll('style'))
                    .map((s) => s.textContent ?? '')
                    .filter((css) => css.includes('data-auto-animate'))
                    .join('')
            )?.[1];
        },
    },
    autoAnimateUnmatched: {
        arrange: { autoAnimateDuration: 5 },
        value: false,
        probe: async () => {
            __goTo('spike-a1');
            await __sleep(50);
            __goTo('spike-a2');
            await __sleep(150);
            return !!document.querySelector(
                '#spike-a2 [data-auto-animate-target="unmatched"]'
            );
        },
    },

    // Display
    margin: { value: 0.4, probe: () => Reveal.getScale() },
    minScale: { value: 0.95, probe: () => Reveal.getScale() },
    maxScale: { value: 0.3, probe: () => Reveal.getScale() },
    center: {
        value: true,
        probe: () =>
            document.querySelector('.reveal')!.classList.contains('center'),
    },
    progress: {
        value: false,
        probe: () =>
            getComputedStyle(document.querySelector('.reveal .progress')!)
                .display,
    },
    slideNumber: {
        arrange: { showSlideNumber: 'all' },
        value: 'h.v',
        probe: () =>
            (
                document.querySelector('.slide-number')!.textContent ?? ''
            ).replace(/\s+/g, ''),
    },
    showSlideNumber: {
        value: 'all',
        probe: () =>
            getComputedStyle(document.querySelector('.slide-number')!).display,
    },
    hideInactiveCursor: {
        arrange: { hideCursorTime: 200 },
        value: false,
        probe: async () => {
            document.dispatchEvent(new MouseEvent('mousemove'));
            await __sleep(500);
            return Reveal.getRevealElement().style.cursor;
        },
    },
    hideCursorTime: {
        value: 100,
        probe: async () => {
            document.dispatchEvent(new MouseEvent('mousemove'));
            await __sleep(500);
            return Reveal.getRevealElement().style.cursor;
        },
    },
    showHiddenSlides: {
        value: true,
        probe: () => !!document.getElementById('spike-hidden'),
    },

    // Advanced
    viewDistance: {
        value: 0,
        probe: () => {
            Reveal.slide(0, 0);
            return Array.from(
                document.querySelectorAll('.slides > section')
            ).filter((s) => (s as HTMLElement).style.display === 'none').length;
        },
    },
    mobileViewDistance: {
        mobile: true,
        value: 0,
        probe: () => {
            Reveal.slide(0, 0);
            return Array.from(
                document.querySelectorAll('.slides > section')
            ).filter((s) => (s as HTMLElement).style.display === 'none').length;
        },
    },

    // Controls
    controls: {
        value: false,
        probe: () =>
            getComputedStyle(document.querySelector('.reveal .controls')!)
                .display,
    },
    controlsTutorial: {
        arrange: { controlsTutorial: false },
        value: true,
        probe: () => {
            const down = document.querySelector('.controls .navigate-down')!;
            // a highlight already shown is not removed by the option, look at
            // the next one: leave the stack, come back
            down.classList.remove('highlight');
            Reveal.slide(0, 0);
            __goTo('spike-stack-a');
            return down.classList.contains('highlight');
        },
    },
    controlsLayout: {
        value: 'edges',
        probe: () =>
            document
                .querySelector('.reveal .controls')!
                .getAttribute('data-controls-layout'),
    },
    controlsBackArrows: {
        value: 'hidden',
        probe: () =>
            document
                .querySelector('.reveal .controls')!
                .getAttribute('data-controls-back-arrows'),
    },

    // Fragments
    fragments: {
        value: false,
        probe: () => {
            __goTo('spike-frag');
            return document.querySelectorAll('#spike-frag .fragment.visible')
                .length;
        },
    },
    fragmentInURL: {
        arrange: { hash: true },
        value: false,
        probe: () => {
            Reveal.slide(0, 0);
            __goTo('spike-frag');
            Reveal.nextFragment();
            return window.location.hash;
        },
    },

    // Media
    autoPlayMedia: {
        value: true,
        probe: async () => {
            const w = window as any;
            w.__plays = 0;
            HTMLMediaElement.prototype.play = function () {
                w.__plays++;
                return Promise.resolve();
            };
            Reveal.slide(0, 0);
            __goTo('spike-media');
            // the media may reload, then starts on `loadeddata`
            for (let i = 0; i < 10 && !w.__plays; i++) await __sleep(100);
            return w.__plays;
        },
    },
    preloadIframes: {
        value: true,
        probe: async () => {
            __goTo('spike-media'); // right before the slide with the iframe
            Reveal.sync();
            await __sleep(100);
            return document.getElementById('spike-iframe')!.hasAttribute('src');
        },
    },
    previewLinks: {
        value: true,
        probe: () => {
            __goTo('spike-link-slide');
            Reveal.sync();
            const stop = (e: Event) => e.preventDefault();
            window.addEventListener('click', stop);
            document.getElementById('spike-link')!.click();
            window.removeEventListener('click', stop);
            const shown = !!document.querySelector('.r-overlay');
            Reveal.closeOverlay?.();
            return shown;
        },
    },
    preventIframeAutoFocus: {
        value: true,
        probe: async () => {
            __goTo('spike-iframe-slide');
            Reveal.sync();
            await __sleep(300);
            const frame = document.getElementById(
                'spike-iframe'
            ) as HTMLIFrameElement;
            frame.focus();
            frame.dispatchEvent(new Event('load'));
            await __sleep(300);
            return document.activeElement === frame;
        },
    },
};

/**
 * The precise effect each `live` option must have, not just "something
 * changed": a value, or a predicate on (after, before).
 */
type Expectation = unknown | ((after: any, before: any) => boolean);
const EXPECTED: Record<string, Expectation> = {
    navigationMode: ['linear', true],
    loop: 0,
    rtl: true,
    mouseWheel: 1,
    touch: 0,
    overview: false,
    help: false,
    pause: false,
    autoSlide: (after: number) => after > 0,
    autoSlideStoppable: false,
    defaultTiming: '',
    transition: true,
    transitionSpeed: 'slow',
    backgroundTransition: 'zoom',
    autoAnimate: '',
    autoAnimateEasing: 'linear',
    autoAnimateDuration: '3',
    autoAnimateUnmatched: false,
    margin: 0.4,
    minScale: 0.95,
    maxScale: 0.3,
    center: true,
    progress: 'none',
    slideNumber: (after: string, before: string) =>
        !after.includes('/') && before.includes('/'),
    showSlideNumber: 'block',
    hideInactiveCursor: '',
    hideCursorTime: 'none',
    viewDistance: (after: number, before: number) => after > before,
    mobileViewDistance: (after: number, before: number) => after > before,
    controls: 'none',
    controlsTutorial: true,
    controlsLayout: 'edges',
    controlsBackArrows: 'hidden',
    fragments: 2,
    fragmentInURL: (after: string) => !after.endsWith('/0'),
    autoPlayMedia: 1,
    preloadIframes: true,
    previewLinks: true,
    preventIframeAutoFocus: false,
};

test.describe('Presentation tab spike (#67)', () => {
    test('every option of the table has a probe, and no probe is orphan', () => {
        const keys = REVEAL_OPTIONS_META.map((m) => m.key as string);
        expect(keys.filter((key) => !(key in PROBES))).toEqual([]);
        expect(
            Object.keys(PROBES).filter((key) => !keys.includes(key))
        ).toEqual([]);
    });

    test('the `default` of each option is what an untouched reveal uses', async ({
        page,
    }) => {
        await page.goto('/index.html');
        await waitForDeckReady(page);
        // A second, bare reveal instance: no TalkControl default, no plugin.
        const bare = await page.evaluate(async () => {
            const host = document.createElement('div');
            host.className = 'reveal';
            host.style.cssText =
                'position:fixed;left:-9999px;width:10px;height:10px';
            host.innerHTML = '<div class="slides"><section>x</section></div>';
            document.body.appendChild(host);
            const deck = new (window as any).Reveal(host, { embedded: true });
            await deck.initialize();
            const config = deck.getConfig();
            host.remove();
            return config;
        });

        const wrong = REVEAL_OPTIONS_META.flatMap((meta) => {
            const key = meta.key as string;
            // reveal leaves `preventIframeAutoFocus` undefined, which is off
            const actual = bare[key] === undefined ? false : bare[key];
            return actual === meta.default
                ? []
                : [`${key}: reveal ${actual} != table ${meta.default}`];
        });
        expect(wrong).toEqual([]);
    });

    test('the demo runs on the TalkControl defaults, else on the table default', async ({
        page,
    }) => {
        await page.goto('/index.html');
        await waitForDeckReady(page);
        const live = await page.evaluate(() =>
            (window as any).Reveal.getConfig()
        );

        const wrong = REVEAL_OPTIONS_META.flatMap((meta) => {
            const key = meta.key as string;
            const expected =
                key in TC_REVEAL_DEFAULTS
                    ? (TC_REVEAL_DEFAULTS as Record<string, unknown>)[key]
                    : meta.default;
            const actual = live[key] === undefined ? false : live[key];
            return actual === expected
                ? []
                : [`${key}: ${actual} != ${expected}`];
        });
        expect(wrong).toEqual([]);
    });

    for (const meta of REVEAL_OPTIONS_META) {
        const entry = PROBES[meta.key as string];
        if (!entry) continue;

        test.describe(meta.key as string, () => {
            if (entry.mobile) {
                test.use({
                    userAgent:
                        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
                });
            }

            test(`is ${meta.apply}`, async ({ page }) => {
                await useSpikeDeck(page);
                await page.goto('/index.html');
                await waitForDeckReady(page);
                await page.evaluate(INSTALL);
                if (entry.arrange) {
                    await page.evaluate(
                        (o) => (window as any).Reveal.configure(o),
                        entry.arrange
                    );
                }
                const measure = () =>
                    entry.custom
                        ? entry.custom(page)
                        : page.evaluate(entry.probe);
                const before = await measure();
                // A probe must be repeatable, otherwise a difference after
                // `configure()` could come from the probe itself.
                expect(await measure(), 'the probe is not repeatable').toEqual(
                    before
                );
                await page.evaluate(
                    ([key, value]) =>
                        (window as any).Reveal.configure({
                            [key as string]: value,
                        }),
                    [meta.key, entry.value] as const
                );
                const after = await measure();

                if (meta.apply === 'live') {
                    expect(
                        after,
                        `${String(meta.key)} should be live: no observable effect without a reload`
                    ).not.toEqual(before);
                    const wanted = EXPECTED[meta.key as string];
                    expect(
                        typeof wanted === 'function'
                            ? (wanted as (a: unknown, b: unknown) => boolean)(
                                  after,
                                  before
                              )
                            : JSON.stringify(after) === JSON.stringify(wanted),
                        `${String(meta.key)}: expected effect, got ${JSON.stringify(after)} (before ${JSON.stringify(before)})`
                    ).toBe(true);
                } else {
                    expect(
                        after,
                        `${String(meta.key)} is marked reload but changed without a reload`
                    ).toEqual(before);
                }
            });
        });
    }
});

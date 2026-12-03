import { type Page, expect, test } from '@playwright/test';
import { waitForDeckReady } from './helpers';

/**
 * Light <-> dark slide changes (#9). With the default `none` transition the
 * content used to switch at once while the background (a fixed 800 ms fade
 * in reveal.js) was still light: light text on a light page for ~300 ms. The
 * content now follows the background clock (`--tc-bg-transition-duration`).
 */

type RevealWithIndices = {
    getIndices: (el: Element) => { h: number; v: number };
    slide: (h: number, v?: number) => void;
    prev: () => void;
    next: () => void;
};

// Step from the slide before the first dark code slide onto it, and sample the
// opacity of the entering slide and of its background shortly after the switch.
async function sampleSwitch(page: Page, url: string) {
    await page.goto(url);
    await waitForDeckReady(page);
    return page.evaluate(async () => {
        const reveal = window.Reveal as unknown as RevealWithIndices;
        const dark = document.querySelector('.slides section.with-code-dark')!;
        const { h, v } = reveal.getIndices(dark);
        // Start on the slide just before it (reveal only transitions between
        // neighbours), let everything settle, then step onto the dark slide.
        reveal.slide(h, v);
        reveal.prev();
        await new Promise((r) => setTimeout(r, 1200));
        reveal.next();
        await new Promise((r) => setTimeout(r, 120));
        // Effective opacity of the background: a stack background wraps one
        // background per vertical slide, both fade.
        let bgOpacity = 1;
        for (const el of document.querySelectorAll(
            '.reveal .backgrounds .slide-background.present'
        )) {
            bgOpacity *= Number(getComputedStyle(el).opacity);
        }
        const bg = document.querySelector(
            '.reveal .backgrounds .slide-background.present'
        )!;
        return {
            content: Number(getComputedStyle(dark).opacity),
            bgOpacity,
            bgDuration: getComputedStyle(bg).transitionDuration,
        };
    });
}

test.describe('light to dark slide change (#9)', () => {
    for (const transition of ['none', 'fade']) {
        test(`${transition}: the content fades with the background, not before`, async ({
            page,
        }) => {
            const s = await sampleSwitch(
                page,
                `/index.html?data-type=classics&transition=${transition}`
            );
            // 120 ms after the switch the entering slide is still mostly
            // transparent (it was fully opaque from t=0 before the fix).
            expect(s.content).toBeLessThan(0.9);
            // ... and as far along as the background (same clock).
            expect(Math.abs(s.content - s.bgOpacity)).toBeLessThan(0.2);
        });
    }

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
        const s = await sampleSwitch(page, '/index.html?data-type=classics');
        expect(s.bgDuration.split(',')[0]).toBe('0s');
        expect(s.content).toBe(1);
    });
});

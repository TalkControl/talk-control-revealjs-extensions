import type { Page } from '@playwright/test';

declare global {
    interface Window {
        // Exposed by demo/scripts/slides.js for e2e navigation purposes.
        Reveal: {
            isReady: () => boolean;
            slide: (h: number, v?: number) => void;
        };
    }
}

/**
 * Wait until the Reveal deck has finished initializing.
 * @param {Page} page
 */
export async function waitForDeckReady(page: Page): Promise<void> {
    await page.waitForFunction(
        () => typeof window.Reveal !== 'undefined' && window.Reveal.isReady()
    );
    // `isReady()` is true from the start of reveal's set-up, before its
    // `ready` event. The `C` binding of the configurator is registered once
    // `Reveal.initialize()` has resolved, right after that event (#67): wait
    // for it, then one task, so a key pressed next is not lost.
    await page.waitForFunction(() =>
        document.querySelector('.reveal')?.classList.contains('ready')
    );
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve)));
}

/**
 * Navigate to a given slide using the Reveal.js public API, waiting for the
 * deck to be ready first.
 * @param {Page} page
 * @param {number} h horizontal slide index
 * @param {number} v vertical slide index (default 0)
 */
export async function gotoSlide(page: Page, h: number, v = 0): Promise<void> {
    await waitForDeckReady(page);
    await page.evaluate(({ h, v }) => window.Reveal.slide(h, v), { h, v });
}

/**
 * Make the demo load the helpers chapter alone, without the classics/intro
 * slides (about 1600 DOM elements instead of ~4000). For e2e tests whose slides
 * all live in that chapter and that must stay fast under CPU load (#189).
 *
 * The demo content is untouched: the test serves `scripts/slides.js` with its
 * slide list swapped. Call it before `page.goto`. Fails loudly if the demo's
 * init call changes shape.
 * @param {Page} page
 */
export async function useHelpersOnlyDeck(page: Page): Promise<void> {
    await page.route('**/scripts/slides.js', async (route) => {
        const response = await route.fetch();
        const source = await response.text();
        const patched = source.replace(
            'slidesFactory: formation,',
            'slidesFactory: () => helpersSlides().map((path) => ({ path })),'
        );
        if (patched === source) {
            throw new Error(
                'useHelpersOnlyDeck: `slidesFactory: formation,` not found in demo/scripts/slides.js'
            );
        }
        await route.fulfill({ response, body: patched });
    });
}

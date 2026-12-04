import { type Page, expect, test } from '@playwright/test';

import { waitForDeckReady } from './helpers';

/**
 * #35: the columns slides keep working once the theme is in a cascade layer.
 * Their `display: … !important` stays on purpose: reveal.js sets `display` in
 * the `style` attribute of the current slide, and only `!important` beats an
 * inline style (a layer does not). The display of the current slide, of its
 * parts and of the other slides is read back.
 */
const SLIDE = '.reveal .slides section.present.tc-multiple-columns';

const display = (page: Page, selector: string) =>
    page.evaluate(
        (css) => getComputedStyle(document.querySelector(css)!).display,
        selector
    );

test.describe('multiple columns slide', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/index.html');
        await waitForDeckReady(page);
        // Go to the first columns slide, wherever it is in the deck.
        await page.evaluate(() => {
            const slide = document.querySelector('section.tc-multiple-columns');
            const indices = (
                window.Reveal as unknown as {
                    getIndices: (slide: Element) => { h: number; v: number };
                }
            ).getIndices(slide!);
            window.Reveal.slide(indices.h, indices.v);
        });
        await expect(page.locator(SLIDE)).toHaveCount(1);
    });

    test('shows the slide as a row of columns', async ({ page }) => {
        expect(await display(page, SLIDE)).toBe('flex');
        expect(
            await page.evaluate(
                (css) =>
                    getComputedStyle(document.querySelector(css)!)
                        .flexDirection,
                SLIDE
            )
        ).toBe('row');
        expect(await display(page, `${SLIDE} .tc-column`)).toBe('block');
    });

    test('does not lay out a slide that is not current as columns', async ({
        page,
    }) => {
        const other = await page.evaluate(() => {
            const slide = document.querySelector(
                '.reveal .slides section.tc-multiple-columns:not(.present)'
            );
            return slide ? getComputedStyle(slide).display : 'none';
        });
        expect(other).not.toBe('flex');
    });

    test('lays the backgrounds out as columns too', async ({ page }) => {
        const background =
            '.reveal .backgrounds .tc-multiple-columns.slide-background.present';
        await expect(page.locator(background)).toHaveCount(1);
        expect(await display(page, background)).toBe('flex');
        const columns = `${background} div.tc-column`;
        if ((await page.locator(columns).count()) > 0)
            expect(await display(page, columns)).toBe('block');
    });
});

test('columns stay laid out as columns in the PDF export (#35)', async ({
    page,
}) => {
    // reveal.css marks `display: block !important` on every slide for the
    // print: the theme's own `!important` must still win (`tc.guards`).
    await page.goto('/index.html?print-pdf');
    await waitForDeckReady(page);
    await page.emulateMedia({ media: 'print' });
    await expect
        .poll(() =>
            page.evaluate(() => {
                const slide = document.querySelector(
                    'section.tc-multiple-columns'
                );
                return slide ? getComputedStyle(slide).display : 'missing';
            })
        )
        .toBe('flex');
});

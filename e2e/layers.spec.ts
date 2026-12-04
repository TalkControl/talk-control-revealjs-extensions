import { type Page, expect, test } from '@playwright/test';

import { waitForDeckReady } from './helpers';

/**
 * #35: the theme is in `@layer tc` and `tc-override` is declared after it, so
 * a consumer's CSS wins over the library. What the cascade really does is
 * read back with `getComputedStyle` in a real browser (jsdom does not
 * implement layers reliably), on the demo with extra CSS injected after the
 * theme, the way a consumer's stylesheet comes.
 */
const THEME_COLOR = 'rgb(29, 29, 29)'; // default `--tc-heading-color`

const headingColor = (page: Page) =>
    page.evaluate(
        () => getComputedStyle(document.querySelector('.reveal h1')!).color
    );

test.describe('consumer CSS over the layered theme', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/index.html');
        await waitForDeckReady(page);
    });

    test('control: the theme colors the headings', async ({ page }) => {
        expect(await headingColor(page)).toBe(THEME_COLOR);
    });

    test('an unlayered rule wins, even with a lower specificity', async ({
        page,
    }) => {
        // `h1` (0,0,1) is weaker than the theme's `.reveal h1` (0,1,1).
        await page.addStyleTag({ content: 'h1 { color: rgb(255, 0, 0); }' });
        expect(await headingColor(page)).toBe('rgb(255, 0, 0)');
    });

    test('a rule in `tc-override` wins over the theme', async ({ page }) => {
        await page.addStyleTag({
            content:
                '@layer tc-override { .reveal h1 { color: rgb(0, 128, 0); } }',
        });
        expect(await headingColor(page)).toBe('rgb(0, 128, 0)');
    });

    test('a layer first named after the theme wins over it', async ({
        page,
    }) => {
        await page.addStyleTag({
            content: '@layer mine { .reveal h1 { color: rgb(0, 0, 255); } }',
        });
        expect(await headingColor(page)).toBe('rgb(0, 0, 255)');
    });

    test('`tc.theme` beats `tc.reveal`, whichever is written last', async ({
        page,
    }) => {
        // A property neither reveal.css nor the theme sets, same selector and
        // specificity: only the layer order decides.
        await page.addStyleTag({
            content: `
                @layer tc.theme { .reveal h1 { outline-color: rgb(2, 2, 2); } }
                @layer tc.reveal { .reveal h1 { outline-color: rgb(1, 1, 1); } }`,
        });
        expect(
            await page.evaluate(
                () =>
                    getComputedStyle(document.querySelector('.reveal h1')!)
                        .outlineColor
            )
        ).toBe('rgb(2, 2, 2)');
    });

    test('an unlayered `:root` custom property changes the deck', async ({
        page,
    }) => {
        await page.addStyleTag({
            content: ':root { --tc-heading-color: rgb(9, 9, 9); }',
        });
        expect(await headingColor(page)).toBe('rgb(9, 9, 9)');
    });
});

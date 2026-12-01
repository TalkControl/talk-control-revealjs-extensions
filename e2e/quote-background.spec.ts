import { expect, test } from '@playwright/test';

import { waitForDeckReady } from './helpers';

/**
 * #183: the decorative quotation marks of a `quote-slide` are a CSS
 * background on `.slide-background::before`. The stylesheet used to point at
 * a file that did not ship, so the slide silently lost its marks (404).
 */

const BACKGROUND = '.reveal .backgrounds .slide-background.quote-slide';

test('the quote slide background image is declared and actually loads', async ({
    page,
}) => {
    const failed: string[] = [];
    page.on('response', (response) => {
        if (response.status() >= 400) failed.push(response.url());
    });

    await page.goto('/index.html?data-type=helpers');
    await waitForDeckReady(page);

    const declared = await page
        .locator(BACKGROUND)
        .first()
        .evaluate((el) => getComputedStyle(el, '::before').backgroundImage);
    expect(declared).toMatch(/^url\(/);

    // Decode the image the way the browser does: a missing or broken file
    // (404, wrong type) rejects, a valid one has a natural size.
    const size = await page.evaluate(async (value) => {
        const url = /^url\(["']?(.*?)["']?\)$/.exec(value)?.[1] ?? '';
        const image = new Image();
        image.src = new URL(url, document.baseURI).href;
        await image.decode();
        return { width: image.naturalWidth, height: image.naturalHeight };
    }, declared);
    expect(size.width).toBeGreaterThan(0);
    expect(size.height).toBeGreaterThan(0);

    expect(failed).toEqual([]);
});

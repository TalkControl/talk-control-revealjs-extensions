import { type Page, expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * #178: the decision mock-ups of #136 (cards) and #162 (Mermaid) live in
 * `demo/prototypes/`, served by the demo server and by the demo site.
 */

const PAGES = ['index.html', 'cards.html', 'mermaid-theming.html'];

/**
 * Each page links a Google Fonts stylesheet, which blocks the `load` event
 * `page.goto` waits for. The pages under test do not depend on those fonts:
 * answer the request locally so the test needs no network and `goto` no longer
 * waits on a remote server (#189).
 */
test.beforeEach(async ({ page }) => {
    await page.route('https://fonts.googleapis.com/**', (route) =>
        route.fulfill({ contentType: 'text/css', body: '' })
    );
});

function trackErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    return errors;
}

test('the index links to every prototype page', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/prototypes/');

    await expect(page.locator('a[href="cards.html"]')).toBeVisible();
    await expect(page.locator('a[href="mermaid-theming.html"]')).toBeVisible();
    expect(errors).toEqual([]);
});

test('the cards page renders three slides and its controls act', async ({
    page,
}) => {
    const errors = trackErrors(page);
    await page.goto('/prototypes/cards.html');

    await expect(page.locator('#boards .board')).toHaveCount(3);
    const boards = page.locator('#boards');
    const read = (name: string) =>
        boards.evaluate(
            (el, n) => getComputedStyle(el).getPropertyValue(n).trim(),
            name
        );

    const lightAccent = await read('--tc-cards-accent');
    await page.click('[data-theme-pick="blue"]');
    expect(await read('--tc-cards-accent')).not.toBe(lightAccent);

    await page.locator('#radius').fill('28');
    expect(await read('--tc-cards-radius')).toBe('28px');
    expect(errors).toEqual([]);
});

test('the Mermaid page draws six diagrams and follows the deck theme', async ({
    page,
}) => {
    const errors = trackErrors(page);
    await page.goto('/prototypes/mermaid-theming.html');

    await expect(page.locator('.cell svg')).toHaveCount(6, {
        timeout: 30_000,
    });
    const background = () =>
        page
            .locator('.cell')
            .first()
            .evaluate((el) => getComputedStyle(el).backgroundColor);
    const light = await background();

    await page.click('[data-pick="dark"]');
    await expect.poll(background, { timeout: 30_000 }).not.toBe(light);
    await expect(page.locator('.cell svg')).toHaveCount(6, {
        timeout: 30_000,
    });
    expect(errors).toEqual([]);
});

test('no prototype page names a downstream theme', () => {
    for (const file of PAGES) {
        const html = fs.readFileSync(
            path.resolve('demo/prototypes', file),
            'utf8'
        );
        expect(html, file).not.toMatch(/school|institute/i);
    }
});

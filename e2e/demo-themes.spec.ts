import { type Page, expect, test } from '@playwright/test';

import { waitForDeckReady } from './helpers';

/**
 * The demo, in every browser of the matrix (#193): the default (light) theme,
 * the dark theme and the demo's `sample` theme load without any console or
 * page error, and `?print-pdf` lays the whole deck out in `.pdf-page`s.
 * Diagrams and the packed package have their own specs
 * (`mermaid.spec.ts`, `packed-install.spec.ts`).
 */

function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    return errors;
}

// `data-theme` is read from the URL (`src/addons/tc-theme.ts`); the default theme has no value (the attribute is not `dark` nor `sample`).
const THEMES = [
    { name: 'light (default)', query: '', attribute: '' },
    { name: 'dark', query: 'data-theme=dark', attribute: 'dark' },
    { name: 'sample', query: 'data-theme=sample', attribute: 'sample' },
];

for (const { name, query, attribute } of THEMES) {
    test(`the demo loads without console error in the ${name} theme`, async ({
        page,
    }) => {
        const errors = collectErrors(page);
        await page.goto(`/index.html${query ? `?${query}` : ''}`);
        await waitForDeckReady(page);

        await expect(
            page.locator('.reveal .slides section').first()
        ).toBeVisible();
        const theme = await page.evaluate(() =>
            document.body.getAttribute('data-theme')
        );
        if (attribute) expect(theme).toBe(attribute);
        else expect(['dark', 'sample']).not.toContain(theme);
        expect(errors).toEqual([]);
    });

    test(`?print-pdf lays the deck out in pages without console error in the ${name} theme`, async ({
        page,
    }) => {
        const errors = collectErrors(page);
        const params = ['print-pdf', query].filter(Boolean).join('&');
        await page.goto(`/index.html?${params}`);
        await waitForDeckReady(page);

        await expect
            .poll(() => page.locator('.reveal .slides .pdf-page').count(), {
                timeout: 30_000,
            })
            .toBeGreaterThan(10);
        expect(errors).toEqual([]);
    });
}

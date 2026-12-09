/* eslint-disable @typescript-eslint/no-explicit-any */
import { type Page, expect, test } from '@playwright/test';
import { waitForDeckReady } from './helpers';

/**
 * #67, the "Presentation" tab of the configurator: edit the reveal options of
 * the running deck, keep them for the session, and let the URL win.
 *
 * Option names used here are measured in `reveal-options-live.spec.ts`:
 * `loop` and `transition` are live (`Reveal.configure()` is enough),
 * `showHiddenSlides` needs a reload.
 */

const STORAGE_KEY = 'tc:reveal-options:/index.html';
const DIALOG = 'tc-configurator-element [role="dialog"]';

const config = (page: Page, key: string) =>
    page.evaluate((k) => (window as any).Reveal.getConfig()[k], key);

const stored = (page: Page) =>
    page.evaluate((key) => {
        const raw = sessionStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    }, STORAGE_KEY);

async function openPresentation(page: Page): Promise<void> {
    await page.keyboard.press('c');
    await expect(page.locator(DIALOG)).toBeVisible();
    await page.locator('tc-configurator-element #presentation-tab').click();
    await expect(
        page.locator('tc-presentation-element #opt-loop')
    ).toBeVisible();
}

// The `tools` show type is a light deck with no diagram: a page left while
// Mermaid is drawing would log an error that is not about this tab.
const LIGHT = 'data-type=tools';

async function load(page: Page, query = ''): Promise<void> {
    await page.goto(`/index.html?${LIGHT}${query}`);
    await waitForDeckReady(page);
}

test.describe('Presentation tab (#67)', () => {
    let problems: string[];

    test.beforeEach(({ page }) => {
        problems = [];
        page.on('pageerror', (error) => problems.push(`pageerror: ${error}`));
        page.on('console', (message) => {
            if (message.type() === 'error') {
                problems.push(`console.error: ${message.text()}`);
            }
        });
    });

    test.afterEach(() => {
        expect(problems, 'no console error or page error').toEqual([]);
    });

    test('a live option is applied without a reload and kept for the session', async ({
        page,
    }) => {
        await load(page);
        await page.evaluate(() => ((window as any).__noReload = true));
        expect(await config(page, 'loop')).toBe(false);

        await openPresentation(page);
        await page.locator('tc-presentation-element #opt-loop').check();
        await page
            .locator('tc-presentation-element #opt-transition')
            .selectOption({ label: 'zoom' });
        await expect(
            page.locator('tc-presentation-element .changed-count')
        ).toContainText('2 changed for this session');
        await page.locator('tc-configurator-element #applyChange').click();

        // applied on the running deck: no reload, the dialog is closed
        await expect(page.locator(DIALOG)).toBeHidden();
        expect(await page.evaluate(() => (window as any).__noReload)).toBe(
            true
        );
        expect(await config(page, 'loop')).toBe(true);
        await expect(page.locator('.reveal')).toHaveClass(/\bzoom\b/);
        // only the gaps with the code value are stored
        expect(await stored(page)).toEqual({
            v: 1,
            values: { loop: true, transition: 'zoom' },
        });

        // survives a reload of the page
        await page.reload();
        await waitForDeckReady(page);
        expect(await config(page, 'loop')).toBe(true);
        expect(await config(page, 'transition')).toBe('zoom');
        await openPresentation(page);
        await expect(
            page.locator('tc-presentation-element #opt-loop')
        ).toBeChecked();
        await expect(
            page.locator('tc-presentation-element .changed-count')
        ).toContainText('2 changed for this session');
    });

    test('a value brought back to the code value leaves the session storage', async ({
        page,
    }) => {
        await load(page);
        await openPresentation(page);
        await page.locator('tc-presentation-element #opt-loop').check();
        await page.locator('tc-configurator-element #applyChange').click();
        await expect(page.locator(DIALOG)).toBeHidden();
        expect(await stored(page)).toEqual({ v: 1, values: { loop: true } });

        await openPresentation(page);
        await page.locator('tc-presentation-element #opt-loop').uncheck();
        await page.locator('tc-configurator-element #applyChange').click();
        await expect(page.locator(DIALOG)).toBeHidden();

        expect(await config(page, 'loop')).toBe(false);
        expect(await stored(page)).toBeNull();
    });

    test('an option that needs a reload reloads the page, then applies', async ({
        page,
    }) => {
        await load(page);
        await page.evaluate(() => ((window as any).__noReload = true));
        await openPresentation(page);
        // the Display group is collapsed on the first visit
        await page
            .locator(
                'tc-presentation-element details[data-group="display"] summary'
            )
            .click();
        await page
            .locator('tc-presentation-element #opt-showHiddenSlides')
            .check();

        await Promise.all([
            page.waitForEvent('load'),
            page.locator('tc-configurator-element #applyChange').click(),
        ]);
        await waitForDeckReady(page);

        expect(
            await page.evaluate(() => (window as any).__noReload)
        ).toBeUndefined();
        expect(await config(page, 'showHiddenSlides')).toBe(true);
        expect(await stored(page)).toEqual({
            v: 1,
            values: { showHiddenSlides: true },
        });
    });

    test('Reset forgets the session and reloads', async ({ page }) => {
        await load(page);
        await openPresentation(page);
        await page.locator('tc-presentation-element #opt-loop').check();
        await page.locator('tc-configurator-element #applyChange').click();
        await expect(page.locator(DIALOG)).toBeHidden();
        expect(await stored(page)).not.toBeNull();

        await openPresentation(page);
        await Promise.all([
            page.waitForEvent('load'),
            page.locator('tc-presentation-element #resetSession').click(),
        ]);
        await waitForDeckReady(page);

        expect(await stored(page)).toBeNull();
        expect(await config(page, 'loop')).toBe(false);
    });

    test('an option set by the URL is locked, and wins over the session', async ({
        page,
    }) => {
        await page.addInitScript(
            ([key]) =>
                sessionStorage.setItem(
                    key,
                    JSON.stringify({ v: 1, values: { loop: false } })
                ),
            [STORAGE_KEY]
        );
        await load(page, '&loop=true');
        expect(await config(page, 'loop')).toBe(true);

        await openPresentation(page);
        const loop = page.locator('tc-presentation-element #opt-loop');
        await expect(loop).toBeDisabled();
        await expect(loop).toBeChecked();
        // explained with a text, not only with a look
        await expect(
            page.locator(
                'tc-presentation-element [data-option="loop"] .locked-note'
            )
        ).toContainText('Set by the URL');
        await expect(
            page.locator('tc-presentation-element #opt-rtl')
        ).toBeEnabled();
    });

    test('opens with "0 changed" and exposes native switches', async ({
        page,
    }) => {
        await load(page);
        await openPresentation(page);

        await expect(
            page.locator('tc-presentation-element .changed-count')
        ).toContainText('0 changed for this session');
        await expect(
            page.locator('tc-presentation-element #opt-loop')
        ).toHaveAttribute('role', 'switch');
    });

    test('an invalid number blocks Apply, with a visible error and the focus on the field', async ({
        page,
    }) => {
        await load(page);
        await openPresentation(page);
        await page
            .locator(
                'tc-presentation-element details[data-group="display"] summary'
            )
            .click();
        await page.locator('tc-presentation-element #opt-margin').fill('5');

        await expect(
            page.locator('tc-presentation-element #err-margin')
        ).toContainText('Between 0 and 1');
        await page.locator('tc-configurator-element #applyChange').click();

        await expect(page.locator(DIALOG)).toBeVisible();
        await expect(
            page.locator('tc-presentation-element #opt-margin')
        ).toBeFocused();
        expect(await stored(page)).toBeNull();
    });

    test('the Reset and Apply of a reload keep the slide (hash) and add no history entry', async ({
        page,
    }) => {
        await load(page);
        await page.evaluate(() => (window as any).Reveal.slide(3));
        await expect
            .poll(() => page.evaluate(() => location.hash))
            .toContain('/3');
        const entries = await page.evaluate(() => history.length);

        await openPresentation(page);
        await page
            .locator(
                'tc-presentation-element details[data-group="display"] summary'
            )
            .click();
        await page
            .locator('tc-presentation-element #opt-showHiddenSlides')
            .check();
        await Promise.all([
            page.waitForEvent('load'),
            page.locator('tc-configurator-element #applyChange').click(),
        ]);
        await waitForDeckReady(page);
        expect(
            await page.evaluate(() => (window as any).Reveal.getIndices().h)
        ).toBe(3);
        expect(await page.evaluate(() => history.length)).toBe(entries);

        await openPresentation(page);
        await Promise.all([
            page.waitForEvent('load'),
            page.locator('tc-presentation-element #resetSession').click(),
        ]);
        await waitForDeckReady(page);
        expect(
            await page.evaluate(() => (window as any).Reveal.getIndices().h)
        ).toBe(3);
    });

    test('Apply with the Talk Control tab edited keeps the slide too', async ({
        page,
    }) => {
        await load(page);
        await page.evaluate(() => (window as any).Reveal.slide(3));
        await expect
            .poll(() => page.evaluate(() => location.hash))
            .toContain('/3');

        await page.keyboard.press('c');
        await expect(page.locator(DIALOG)).toBeVisible();
        await page.locator('tc-talk-control-element #mode-theme').fill('dark');
        await Promise.all([
            page.waitForEvent('load'),
            page.locator('tc-configurator-element #applyChange').click(),
        ]);
        await waitForDeckReady(page);

        expect(
            await page.evaluate(() => (window as any).Reveal.getIndices().h)
        ).toBe(3);
        expect(page.url()).toContain('data-theme=dark');
    });

    for (const view of ['print-pdf', 'receiver']) {
        test(`?${view}: Reset does not erase the session of the presenter`, async ({
            page,
        }) => {
            await seedSession(page);
            await load(page, `&${view}`);
            // not the C key: reveal removes its keyboard in ?print-pdf, the
            // gear button is the way in for both views
            await page.locator('#tc-configurator-trigger').click();
            await expect(page.locator(DIALOG)).toBeVisible();
            await page
                .locator('tc-configurator-element #presentation-tab')
                .click();
            await Promise.all([
                page.waitForEvent('load'),
                page.locator('tc-presentation-element #resetSession').click(),
            ]);
            await waitForDeckReady(page);

            expect(await stored(page)).toEqual({
                v: 1,
                values: { mouseWheel: true },
            });
        });
    }

    for (const size of [
        { width: 640, height: 400 },
        { width: 375, height: 667 },
    ]) {
        test(`stays usable at ${size.width}x${size.height} (zoom 200%, phone)`, async ({
            page,
        }) => {
            await load(page);
            // resized once loaded: reveal itself throws on Firefox when the
            // deck starts in a 375 px wide window, which is not about this tab
            await page.setViewportSize(size);
            await openPresentation(page);

            const field = page.locator('tc-presentation-element #opt-loop');
            const apply = page.locator('tc-configurator-element #applyChange');
            // intro, legend and toolbar come first: the panel scrolls to the field
            await field.scrollIntoViewIfNeeded();
            await expect(field).toBeInViewport();
            await expect(apply).toBeInViewport();
            const panel = await page
                .locator('tc-configurator-element .tab-content')
                .boundingBox();
            expect(panel!.height).toBeGreaterThan(100);
            const dialog = await page.locator(DIALOG).boundingBox();
            expect(dialog!.width).toBeGreaterThan(size.width * 0.8);
            // the last group is reachable by scrolling the panel
            const advanced = page.locator(
                'tc-presentation-element details[data-group="advanced"] summary'
            );
            await advanced.scrollIntoViewIfNeeded();
            await expect(advanced).toBeInViewport();
            await expect(apply).toBeInViewport();
        });
    }

    test('the normal view reads the session layer', async ({ page }) => {
        await seedSession(page);
        await load(page);
        expect(await config(page, 'mouseWheel')).toBe(true);
    });

    for (const view of ['print-pdf', 'receiver']) {
        test(`?${view} ignores the session layer`, async ({ page }) => {
            await seedSession(page);
            await load(page, `&${view}`);
            expect(await config(page, 'mouseWheel')).toBe(false);
        });
    }
});

/** A session value that tells the views apart: `mouseWheel` is off by default. */
async function seedSession(page: Page): Promise<void> {
    const seed = JSON.stringify({ v: 1, values: { mouseWheel: true } });
    await page.addInitScript(
        ([key, value]) => sessionStorage.setItem(key, value),
        [STORAGE_KEY, seed]
    );
}

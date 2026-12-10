/* eslint-disable @typescript-eslint/no-explicit-any */
import { type Page, expect, test } from '@playwright/test';
import { REVEAL_OPTIONS_META } from '../src/addons/tc-reveal-options-meta';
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

// Safari on macOS only Tabs onto buttons with Alt (see configurator-a11y.spec.ts)
function tabKeysFor(page: Page): string {
    const browserName = page.context().browser()?.browserType().name();
    return browserName === 'webkit' && process.platform === 'darwin'
        ? 'Alt+Tab'
        : 'Tab';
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
        expect(await stored(page)).toEqual({ v: 1, values: { loop: true } });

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

    test.describe('search, modified badge and revert button', () => {
        const panel = 'tc-presentation-element';
        const search = (page: Page) => page.locator(`${panel} #search-options`);
        const groupsState = (page: Page) =>
            page
                .locator(`${panel} details`)
                .evaluateAll((all) =>
                    all.map((d) => [
                        d.getAttribute('data-group'),
                        (d as HTMLDetailsElement).open,
                    ])
                );
        const optionKeys = (page: Page) =>
            page
                .locator(`${panel} .field`)
                .evaluateAll((all) =>
                    all.map((f) => f.getAttribute('data-option'))
                );
        const activeId = (page: Page) =>
            page.evaluate(() => {
                let el: Element | null = document.activeElement;
                while (el?.shadowRoot?.activeElement) {
                    el = el.shadowRoot.activeElement;
                }
                return el?.id || el?.tagName || 'null';
            });

        test('the search filters on label, key and description, in any language, without accents', async ({
            page,
        }) => {
            await load(page);
            await openPresentation(page);

            await search(page).fill('wheel');
            await expect.poll(() => optionKeys(page)).toEqual(['mouseWheel']);
            await expect(page.locator(`${panel} .search-status`)).toHaveText(
                '1 option'
            );
            // groups without a result are gone
            expect(await groupsState(page)).toEqual([['navigation', true]]);

            // the key
            await search(page).fill('SHOWHIDDENSLIDES');
            await expect
                .poll(() => optionKeys(page))
                .toEqual(['showHiddenSlides']);
            // the description (English)
            await search(page).fill('hebrew');
            await expect.poll(() => optionKeys(page)).toEqual(['rtl']);
            // a French label, typed without its accent, on an English deck
            await search(page).fill('defilement auto');
            await expect.poll(() => optionKeys(page)).toContain('autoSlide');

            await search(page).fill('qqqqqq');
            await expect.poll(() => optionKeys(page)).toEqual([]);
            await expect(page.locator(`${panel} .search-status`)).toHaveText(
                'No option matches your search'
            );
            expect(await groupsState(page)).toEqual([]);
        });

        test('groups with a result open, and clearing the search restores the groups as they were', async ({
            page,
        }) => {
            await load(page);
            await openPresentation(page);
            // the user closes Transitions and opens Media
            await page
                .locator(`${panel} details[data-group="transitions"] summary`)
                .click();
            await page
                .locator(`${panel} details[data-group="media"] summary`)
                .click();
            const before = await groupsState(page);
            expect(before.filter(([, open]) => open).map(([g]) => g)).toEqual([
                'navigation',
                'media',
            ]);

            await search(page).fill('hidden slides'); // collapsed Display group
            await expect
                .poll(() => groupsState(page))
                .toEqual([['display', true]]);

            await search(page).fill('');
            await expect.poll(() => groupsState(page)).toEqual(before);
            expect((await optionKeys(page)).length).toBe(40);
        });

        test('typing in the search never triggers a reveal shortcut', async ({
            page,
        }) => {
            await load(page);
            await openPresentation(page);
            await search(page).click();
            await search(page).pressSequentially('npbofs');

            await expect(search(page)).toHaveValue('npbofs');
            const state = await page.evaluate(() => ({
                indices: (window as any).Reveal.getIndices(),
                paused: (window as any).Reveal.isPaused(),
                overview: (window as any).Reveal.isOverview(),
            }));
            expect(state).toEqual({
                indices: { h: 0, v: 0, f: undefined },
                paused: false,
                overview: false,
            });
            await expect(page.locator(DIALOG)).toBeVisible();
        });

        test('Escape in the search empties it first and keeps the dialog open, a second Escape closes it', async ({
            page,
        }) => {
            await load(page);
            await openPresentation(page);
            await search(page).click();
            await search(page).pressSequentially('wheel');
            await expect.poll(() => optionKeys(page)).toEqual(['mouseWheel']);

            await page.keyboard.press('Escape');
            await expect(search(page)).toHaveValue('');
            await expect
                .poll(() => optionKeys(page))
                .toHaveLength(REVEAL_OPTIONS_META.length);
            await expect(page.locator(DIALOG)).toBeVisible();
            expect(await activeId(page)).toBe('search-options');

            await page.keyboard.press('Escape');
            await expect(page.locator(DIALOG)).toBeHidden();
        });

        test('Escape in a non-empty search reaches the dialog neither on keydown nor on keyup', async ({
            page,
        }) => {
            await load(page);
            await openPresentation(page);
            await page.evaluate(() => {
                const seen: string[] = [];
                (window as any).__escapes = seen;
                for (const type of ['keydown', 'keyup']) {
                    document.body.addEventListener(type, (e) => {
                        if ((e as KeyboardEvent).key === 'Escape')
                            seen.push(type);
                    });
                }
            });
            await search(page).click();
            await search(page).pressSequentially('wheel');

            await page.keyboard.press('Escape');

            await expect(search(page)).toHaveValue('');
            await expect(page.locator(DIALOG)).toBeVisible();
            expect(
                await page.evaluate(() => (window as any).__escapes)
            ).toEqual([]);

            // on an empty field the key goes through, both events
            await page.keyboard.press('Escape');
            await expect(page.locator(DIALOG)).toBeHidden();
            expect(
                await page.evaluate(() => (window as any).__escapes)
            ).toEqual(['keydown', 'keyup']);
        });

        test('Apply empties the search that hid the invalid field, then focuses it', async ({
            page,
        }) => {
            await load(page);
            await openPresentation(page);
            await page
                .locator(`${panel} details[data-group="display"] summary`)
                .click();
            await page.locator(`${panel} #opt-margin`).fill('5');
            await search(page).fill('wheel');
            await expect.poll(() => optionKeys(page)).toEqual(['mouseWheel']);
            await expect(page.locator(`${panel} #opt-margin`)).toHaveCount(0);

            await page.locator('tc-configurator-element #applyChange').click();

            await expect(search(page)).toHaveValue('');
            await expect(page.locator(`${panel} #opt-margin`)).toBeFocused();
            await expect(page.locator(DIALOG)).toBeVisible();
            expect(await stored(page)).toBeNull();
        });

        test('a modified field shows a text badge, and the revert button puts the code value back and keeps the focus', async ({
            page,
        }) => {
            await load(page);
            await openPresentation(page);
            const loop = page.locator(`${panel} #opt-loop`);
            const field = page.locator(`${panel} [data-option="loop"]`);
            const counter = page.locator(`${panel} .changed-count`);
            await expect(field.locator('.badge-modified')).toHaveCount(0);
            await expect(page.locator(`${panel} #revert-loop`)).toHaveCount(0);

            await loop.check();
            await expect(field.locator('.badge-modified')).toContainText(
                'Modified'
            );
            await expect(counter).toContainText('1 changed for this session');
            const revert = page.locator(`${panel} #revert-loop`);
            await expect(revert).toHaveAttribute(
                'aria-label',
                'Reset Loop to the code value'
            );

            // keyboard: Tab from the field reaches the button, Enter presses it
            await loop.focus();
            await page.keyboard.press(tabKeysFor(page));
            expect(await activeId(page)).toBe('revert-loop');
            await page.keyboard.press('Enter');

            await expect(loop).not.toBeChecked();
            await expect(field.locator('.badge-modified')).toHaveCount(0);
            await expect(revert).toHaveCount(0);
            await expect(counter).toContainText('0 changed for this session');
            // the focus is on the field, not lost on <body>
            expect(await activeId(page)).toBe('opt-loop');

            // nothing left to save
            await page.locator('tc-configurator-element #applyChange').click();
            expect(await stored(page)).toBeNull();
        });

        test('the revert button restores the value of the code, not the reveal default', async ({
            page,
        }) => {
            // the demo code sets some option(s) away from the reveal default
            await load(page);
            const codeSlideNumber = await page.evaluate(
                () => (window as any).Reveal.getConfig().slideNumber
            );
            await openPresentation(page);
            await page
                .locator(`${panel} details[data-group="display"] summary`)
                .click();
            const select = page.locator(`${panel} #opt-slideNumber`);
            const other = (
                await select
                    .locator('option')
                    .evaluateAll((options) =>
                        options.map((o) => (o as HTMLOptionElement).value)
                    )
            ).find((value) => value !== JSON.stringify(codeSlideNumber))!;
            await select.selectOption(other);
            await page.locator(`${panel} #revert-slideNumber`).click();

            await expect(select).toHaveValue(JSON.stringify(codeSlideNumber));
            await expect(
                page.locator(`${panel} #revert-slideNumber`)
            ).toHaveCount(0);
        });

        test('a field locked by the URL has no badge and no revert button', async ({
            page,
        }) => {
            await load(page, '&loop=true');
            await openPresentation(page);
            await expect(
                page.locator(`${panel} [data-option="loop"] .badge-modified`)
            ).toHaveCount(0);
            await expect(page.locator(`${panel} #revert-loop`)).toHaveCount(0);
            await expect(page.locator(`${panel} .changed-count`)).toContainText(
                '0 changed for this session'
            );
        });

        test('Apply with several invalid fields in closed groups opens all their groups and focuses the first', async ({
            page,
        }) => {
            await load(page);
            await openPresentation(page);
            const open = (group: string) =>
                page
                    .locator(`${panel} details[data-group="${group}"] summary`)
                    .click();
            await open('display');
            await open('advanced');
            await page.locator(`${panel} #opt-margin`).fill('5');
            await page.locator(`${panel} #opt-mobileViewDistance`).fill('99');
            // close them again: the invalid fields are now hidden
            await open('display');
            await open('advanced');
            expect(
                (await groupsState(page))
                    .filter(([, isOpen]) => isOpen)
                    .map(([g]) => g)
            ).toEqual(['navigation', 'transitions']);

            await page.locator('tc-configurator-element #applyChange').click();

            // the dialog stays, nothing is saved, both groups are open
            await expect(page.locator(DIALOG)).toBeVisible();
            expect(await stored(page)).toBeNull();
            await expect
                .poll(async () =>
                    (await groupsState(page))
                        .filter(([, isOpen]) => isOpen)
                        .map(([g]) => g)
                        .sort()
                )
                .toEqual(['advanced', 'display', 'navigation', 'transitions']);
            await expect(page.locator(`${panel} #opt-margin`)).toBeFocused();
            await expect(page.locator(`${panel} #err-margin`)).toContainText(
                'Between 0 and 1.'
            );
            await expect(
                page.locator(`${panel} #err-mobileViewDistance`)
            ).toBeVisible();
        });

        for (const size of [
            { width: 640, height: 400 },
            { width: 375, height: 667 },
        ]) {
            test(`the search is usable at ${size.width}x${size.height}`, async ({
                page,
            }) => {
                await load(page);
                // resized once loaded (reveal throws on Firefox when the deck
                // starts in a 375 px wide window, not about this tab)
                await page.setViewportSize(size);
                await openPresentation(page);
                await page.locator(`${panel} #opt-loop`).check();

                // the field is visible, takes the typing, and filters
                await search(page).scrollIntoViewIfNeeded();
                await expect(search(page)).toBeInViewport();
                await search(page).click();
                await search(page).pressSequentially('hidden slides');
                await expect
                    .poll(() => optionKeys(page))
                    .toEqual(['showHiddenSlides']);
                const status = page.locator(`${panel} .search-status`);
                await expect(status).toHaveText('1 option');
                await expect(status).toBeInViewport();

                // the result is reachable by scrolling the panel, with room to work
                const result = page.locator(`${panel} #opt-showHiddenSlides`);
                await result.scrollIntoViewIfNeeded();
                await expect(result).toBeInViewport();
                const content = await page
                    .locator('tc-configurator-element .tab-content')
                    .boundingBox();
                expect(content!.height).toBeGreaterThan(100);

                // emptying it brings back the other options, and a modified
                // field keeps its revert button reachable by scrolling
                await search(page).fill('');
                await expect
                    .poll(() => optionKeys(page))
                    .toHaveLength(REVEAL_OPTIONS_META.length);
                const revert = page.locator(`${panel} #revert-loop`);
                await revert.scrollIntoViewIfNeeded();
                await expect(revert).toBeInViewport();
            });
        }
    });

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

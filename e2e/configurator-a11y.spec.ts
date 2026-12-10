import { type Page, expect, test } from '@playwright/test';

import { AxeBuilder } from '@axe-core/playwright';
import { REVEAL_OPTIONS_META } from '../src/addons/tc-reveal-options-meta';
import { waitForDeckReady } from './helpers';

/**
 * Issue #106: the configurator dialog (opened with the `C` key, or now also
 * via the visible `#tc-configurator-trigger` button) had no focus trap, no
 * `inert`/focus-management on the rest of the page, and no visible entry
 * point. It also had a redundant `@keydown` handler on its close button that
 * duplicated the native `<button>` behavior for Enter/Space.
 *
 * This file is the automated version of the acceptance criteria:
 *  - `C` opens the dialog.
 *  - Tab cycles within it - it never escapes to the rest of the page.
 *  - Escape closes it, and focus returns to the triggering element.
 *  - The rest of the page is `inert` while the dialog is open.
 *  - A single Enter/Space press on the close button closes the dialog
 *    exactly once (no duplicate handler).
 *
 * Tab containment is asserted structurally (every tab stop is a descendant
 * of `tc-configurator-element`, walking through nested shadow roots:
 * `tc-talk-control-element` -> `tc-tree-slides-element`, etc.) rather than by
 * relying on what happens when Tab is pressed past the last/first focusable
 * element - that boundary behavior (whether focus exits to browser chrome)
 * is not something Chromium/Firefox automation exposes the same way, so the
 * dialog wraps focus itself instead of depending on it.
 */

// Safari/WebKit on macOS does not Tab onto buttons unless the system option
// "Press Tab to highlight each item" is on (Option+Tab reaches them): the
// dialog's buttons would be skipped and the test would not exercise the trap.
// WebKit on Linux (the CI) Tabs onto buttons like the other engines.
function tabKeys(browserName: string): { forward: string; backward: string } {
    const optionTab = browserName === 'webkit' && process.platform === 'darwin';
    return optionTab
        ? { forward: 'Alt+Tab', backward: 'Alt+Shift+Tab' }
        : { forward: 'Tab', backward: 'Shift+Tab' };
}

// Runs in the browser: whether the element is its shadow root's active element.
const isFocused = (el: Element) =>
    (el.getRootNode() as ShadowRoot).activeElement === el;

const TRIGGER_SELECTOR = '#tc-configurator-trigger';
const DIALOG_SELECTOR = 'tc-configurator-element [role="dialog"]';
const CLOSE_BUTTON_SELECTOR =
    'tc-configurator-element #ui-slide-selector-close';

/**
 * `document.activeElement`, resolved through nested shadow roots, reported
 * as a small descriptor usable in assertions (id when present, else the tag
 * name).
 */
async function getDeepActiveElementDescriptor(page: Page): Promise<string> {
    return page.evaluate(() => {
        let active: Element | null = document.activeElement;
        while (active?.shadowRoot?.activeElement) {
            active = active.shadowRoot.activeElement;
        }
        if (!active) return 'null';
        return active.id || active.tagName;
    });
}

/**
 * Whether the currently (deeply) focused element lives inside
 * `tc-configurator-element`'s composed tree.
 */
async function isFocusInsideDialog(page: Page): Promise<boolean> {
    return page.evaluate(() => {
        let active: Element | null = document.activeElement;
        while (active?.shadowRoot?.activeElement) {
            active = active.shadowRoot.activeElement;
        }

        let node: Node | null = active;
        while (node) {
            if (
                node instanceof Element &&
                node.tagName === 'TC-CONFIGURATOR-ELEMENT'
            ) {
                return true;
            }
            const root = node.getRootNode();
            node = root instanceof ShadowRoot ? root.host : node.parentNode;
            if (node === document) return false;
        }
        return false;
    });
}

test.describe('Configurator dialog accessibility (issue #106)', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/index.html');
        await waitForDeckReady(page);
    });

    test('has a visible, keyboard-reachable entry point', async ({ page }) => {
        const trigger = page.locator(TRIGGER_SELECTOR);

        await expect(trigger).toBeVisible();
        await expect(trigger).toHaveAttribute('aria-label', /configurator/i);
        await expect(trigger).not.toHaveAttribute('tabindex', '-1');
    });

    test('"C" opens the dialog, Escape closes it', async ({ page }) => {
        const dialog = page.locator(DIALOG_SELECTOR);
        await expect(dialog).toBeHidden();

        await page.keyboard.press('c');
        await expect(dialog).toBeVisible();

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
    });

    test('the visible trigger opens the dialog and focus returns to it on close', async ({
        page,
    }) => {
        const trigger = page.locator(TRIGGER_SELECTOR);
        const dialog = page.locator(DIALOG_SELECTOR);

        await trigger.focus();
        await page.keyboard.press('Enter');
        await expect(dialog).toBeVisible();

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();

        await expect(trigger).toBeFocused();
    });

    test('rest of the page is inert while the dialog is open, and is restored on close', async ({
        page,
    }) => {
        const reveal = page.locator('.reveal');
        const dialog = page.locator(DIALOG_SELECTOR);

        await expect(reveal).not.toHaveAttribute('inert', '');

        await page.keyboard.press('c');
        await expect(dialog).toBeVisible();
        await expect(reveal).toHaveAttribute('inert', '');

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(reveal).not.toHaveAttribute('inert', '');
    });

    test('Tab never escapes the dialog to the rest of the page', async ({
        page,
        browserName,
    }) => {
        const keys = tabKeys(browserName);
        const dialog = page.locator(DIALOG_SELECTOR);
        await page.keyboard.press('c');
        await expect(dialog).toBeVisible();

        // Enough presses to cycle through every tab stop (close button, the
        // two tabs, the talk-control panel's nested controls, apply button)
        // more than once, in both directions.
        for (let i = 0; i < 20; i++) {
            await page.keyboard.press(keys.forward);
            expect(
                await isFocusInsideDialog(page),
                `Tab #${i + 1} (forward) moved focus outside the dialog (now on ${await getDeepActiveElementDescriptor(page)})`
            ).toBe(true);
        }

        for (let i = 0; i < 20; i++) {
            await page.keyboard.press(keys.backward);
            expect(
                await isFocusInsideDialog(page),
                `Shift+Tab #${i + 1} (backward) moved focus outside the dialog (now on ${await getDeepActiveElementDescriptor(page)})`
            ).toBe(true);
        }
    });

    test('close button fires exactly one close per Enter press (no duplicate handler)', async ({
        page,
    }) => {
        const dialog = page.locator(DIALOG_SELECTOR);
        const closeButton = page.locator(CLOSE_BUTTON_SELECTOR);

        await page.keyboard.press('c');
        await expect(dialog).toBeVisible();

        await page.evaluate(() => {
            const configurator = document.querySelector(
                'tc-configurator-element'
            )!;
            (window as unknown as { __tcCloseCount: number }).__tcCloseCount =
                0;
            configurator.addEventListener('close-ui', () => {
                (window as unknown as { __tcCloseCount: number })
                    .__tcCloseCount++;
            });
        });

        await closeButton.focus();
        await page.keyboard.press('Enter');
        await expect(dialog).toBeHidden();

        const closeCount = await page.evaluate(
            () =>
                (window as unknown as { __tcCloseCount: number }).__tcCloseCount
        );
        expect(closeCount).toBe(1);
    });

    test('close button fires exactly one close per Space press (no duplicate handler)', async ({
        page,
    }) => {
        const dialog = page.locator(DIALOG_SELECTOR);
        const closeButton = page.locator(CLOSE_BUTTON_SELECTOR);

        await page.keyboard.press('c');
        await expect(dialog).toBeVisible();

        await page.evaluate(() => {
            const configurator = document.querySelector(
                'tc-configurator-element'
            )!;
            (window as unknown as { __tcCloseCount: number }).__tcCloseCount =
                0;
            configurator.addEventListener('close-ui', () => {
                (window as unknown as { __tcCloseCount: number })
                    .__tcCloseCount++;
            });
        });

        await closeButton.focus();
        await page.keyboard.press(' ');
        await expect(dialog).toBeHidden();

        const closeCount = await page.evaluate(
            () =>
                (window as unknown as { __tcCloseCount: number }).__tcCloseCount
        );
        expect(closeCount).toBe(1);
    });

    test('the tabs use a roving tabindex: Tab reaches the selected tab, the arrow keys move to the others', async ({
        page,
        browserName,
    }) => {
        const keys = tabKeys(browserName);
        const dialog = page.locator(DIALOG_SELECTOR);
        const tab = (id: string) =>
            page.locator(`tc-configurator-element #${id}-tab`);

        await page.keyboard.press('c');
        await expect(dialog).toBeVisible();

        // Close button -> the selected tab only ("Talk Control").
        for (
            let i = 0;
            i < 2 && !(await tab('talk-control').evaluate(isFocused));
            i++
        ) {
            await page.keyboard.press(keys.forward);
        }
        await expect(tab('talk-control')).toBeFocused();
        await expect(tab('presentation')).toHaveAttribute('tabindex', '-1');

        await page.keyboard.press('ArrowRight');
        await expect(tab('presentation')).toBeFocused();
        await expect(tab('presentation')).toHaveAttribute(
            'aria-selected',
            'true'
        );

        await page.keyboard.press('End');
        await expect(tab('revealjs')).toBeFocused();
        await expect(tab('revealjs')).toHaveAttribute('aria-selected', 'true');

        await page.keyboard.press('Home');
        await expect(tab('talk-control')).toBeFocused();
    });

    test('Tab goes from the selected tab into its panel, which is a tab stop', async ({
        page,
        browserName,
    }) => {
        const keys = tabKeys(browserName);
        await page.keyboard.press('c');
        await expect(page.locator(DIALOG_SELECTOR)).toBeVisible();
        const presentationTab = page.locator(
            'tc-configurator-element #presentation-tab'
        );
        await presentationTab.click();
        await expect(presentationTab).toBeFocused();

        await page.keyboard.press(keys.forward);
        await expect(
            page.locator('tc-configurator-element #presentation-panel')
        ).toBeFocused();
    });

    test('the Presentation tab has no accessibility violation (axe, WCAG A and AA)', async ({
        page,
    }) => {
        await page.keyboard.press('c');
        await expect(page.locator(DIALOG_SELECTOR)).toBeVisible();
        await page.locator('tc-configurator-element #presentation-tab').click();
        // open every group: axe only sees what is displayed
        await page
            .locator('tc-presentation-element details:not([open]) summary')
            .evaluateAll((summaries) =>
                summaries.forEach((summary) => (summary as HTMLElement).click())
            );
        await expect(
            page.locator('tc-presentation-element #opt-previewLinks')
        ).toBeVisible();

        const results = await new AxeBuilder({ page })
            .include([['tc-configurator-element', '#presentation-panel']])
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze();

        expect(
            results.violations.map((v) => ({
                id: v.id,
                nodes: v.nodes.map((n) => n.target),
            }))
        ).toEqual([]);
    });

    for (const direction of ['forward', 'backward'] as const) {
        test(`Tab walks the whole Presentation panel (${direction}): every group, field, Reset, Apply and close`, async ({
            page,
            browserName,
        }) => {
            const key = tabKeys(browserName)[direction];
            await page.keyboard.press('c');
            await expect(page.locator(DIALOG_SELECTOR)).toBeVisible();
            await page
                .locator('tc-configurator-element #presentation-tab')
                .click();
            await page
                .locator('tc-presentation-element details:not([open]) summary')
                .evaluateAll((summaries) =>
                    summaries.forEach((s) => (s as HTMLElement).click())
                );
            await expect(
                page.locator('tc-presentation-element #opt-previewLinks')
            ).toBeVisible();
            // two modified fields: their revert buttons are tab stops too
            await page.locator('tc-presentation-element #opt-loop').check();
            await page.locator('tc-presentation-element #opt-rtl').check();
            await expect(
                page.locator('tc-presentation-element #revert-rtl')
            ).toBeVisible();

            // What a keyboard user must be able to reach.
            const expected = await page.evaluate(() => {
                const dialog = document.querySelector(
                    'tc-configurator-element'
                )!;
                const panel = dialog.shadowRoot!.querySelector(
                    'tc-presentation-element'
                )!.shadowRoot!;
                return [
                    'ui-slide-selector-close',
                    'presentation-tab',
                    'presentation-panel',
                    'resetSession',
                    'applyChange',
                    ...Array.from(panel.querySelectorAll('summary')).map(
                        (s) => `summary:${s.textContent!.trim()}`
                    ),
                    // the search field is one of the inputs; the revert buttons too
                    ...Array.from(
                        panel.querySelectorAll(
                            'input:not([disabled]), select, button.revert-option'
                        )
                    ).map((e) => e.id),
                ];
            });
            // every option has a control, plus summaries, buttons and the search
            expect(expected.length).toBeGreaterThan(REVEAL_OPTIONS_META.length);

            // Start at an end of the dialog with an explicit focus(): after a
            // mouse click WebKit keeps the click as the starting point of
            // Shift+Tab and does not move.
            const start =
                direction === 'forward'
                    ? 'ui-slide-selector-close'
                    : 'applyChange';
            await page.locator(`tc-configurator-element #${start}`).focus();
            const visited: string[] = [start];
            const limit = expected.length * 2;
            for (let i = 0; i < limit; i++) {
                await page.keyboard.press(key);
                const here = await page.evaluate(() => {
                    let a: Element | null = document.activeElement;
                    while (a?.shadowRoot?.activeElement) {
                        a = a.shadowRoot.activeElement;
                    }
                    if (!a) return 'null';
                    return a.tagName === 'SUMMARY'
                        ? `summary:${a.textContent!.trim()}`
                        : a.id || a.tagName;
                });
                expect(
                    await isFocusInsideDialog(page),
                    `focus left the dialog on ${here}`
                ).toBe(true);
                visited.push(here);
                if (expected.every((id) => visited.includes(id))) break;
            }

            expect(
                expected.filter((id) => !visited.includes(id)),
                `not reached by ${key}, visited: ${visited.join(' > ')}`
            ).toEqual([]);
            // the new controls are where a user expects them
            expect(expected).toContain('search-options');
            expect(expected).toContain('revert-loop');
            expect(expected).toContain('revert-rtl');
            const step = direction === 'forward' ? 1 : -1;
            expect(visited.indexOf('revert-loop')).toBe(
                visited.indexOf('opt-loop') + step
            );
            expect(visited.indexOf('search-options')).toBe(
                visited.indexOf('presentation-panel') + step
            );
        });
    }

    async function scanPresentation(page: Page) {
        const results = await new AxeBuilder({ page })
            .include([['tc-configurator-element', '#presentation-panel']])
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze();
        return results.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => n.target),
        }));
    }

    test('the Presentation tab has no accessibility violation while a search is active', async ({
        page,
    }) => {
        await page.keyboard.press('c');
        await expect(page.locator(DIALOG_SELECTOR)).toBeVisible();
        await page.locator('tc-configurator-element #presentation-tab').click();
        await page
            .locator('tc-configurator-element #search-options')
            .fill('slide');
        await expect(
            page.locator('tc-configurator-element .search-status')
        ).toContainText('options');

        expect(await scanPresentation(page)).toEqual([]);
    });

    test('the Presentation tab has no accessibility violation with modified fields and an invalid one', async ({
        page,
    }) => {
        await page.keyboard.press('c');
        await expect(page.locator(DIALOG_SELECTOR)).toBeVisible();
        await page.locator('tc-configurator-element #presentation-tab').click();
        await page
            .locator(
                'tc-configurator-element tc-presentation-element details:not([open]) summary'
            )
            .evaluateAll((summaries) =>
                summaries.forEach((summary) => (summary as HTMLElement).click())
            );
        await page.locator('tc-configurator-element #opt-loop').check();
        await page.locator('tc-configurator-element #opt-rtl').check();
        await page.locator('tc-configurator-element #opt-margin').fill('5');
        await expect(
            page.locator('tc-configurator-element #revert-rtl')
        ).toBeVisible();
        await expect(
            page.locator('tc-configurator-element #err-margin')
        ).toBeVisible();

        expect(await scanPresentation(page)).toEqual([]);
    });
});

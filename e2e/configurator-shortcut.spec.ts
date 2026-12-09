import { type Page, expect, test } from '@playwright/test';
import { waitForDeckReady } from './helpers';

/**
 * #67 PR 3 (and #18): the `C` key opens the configurator through
 * `Reveal.addKeyBinding`, so reveal lists it in its help overlay (`?`).
 * What reveal does not cover is guarded by TalkControl: a field the user types
 * in, and the modifiers.
 */

const DIALOG = 'tc-configurator-element [role="dialog"]';
const TRIGGER = '#tc-configurator-trigger';
// The `tools` show type is a light deck with no diagram: a page left while
// Mermaid is drawing would log an error that is not about the shortcut.
const LIGHT = 'data-type=tools';

async function load(page: Page, query = ''): Promise<void> {
    await page.goto(`/index.html?${LIGHT}${query}`);
    await waitForDeckReady(page);
}

const dialogs = (page: Page) => page.locator('tc-configurator-element');

/** The demo, with `keyboard: false` passed by the code (a consumer's choice). */
async function useKeyboardOff(page: Page): Promise<void> {
    await page.route('**/scripts/slides.js', async (route) => {
        const response = await route.fetch();
        const source = await response.text();
        const patched = source.replace(
            'slidesFactory: formation,',
            'slidesFactory: formation, revealOptions: { keyboard: false },'
        );
        if (patched === source) {
            throw new Error(
                'useKeyboardOff: `slidesFactory: formation,` not found in demo/scripts/slides.js'
            );
        }
        await route.fulfill({ response, body: patched });
    });
}

test.describe('Configurator shortcut (#67, #18)', () => {
    test('C opens the configurator, once per press', async ({ page }) => {
        await load(page);
        await expect(dialogs(page)).toHaveCount(0);

        await page.keyboard.press('c');

        await expect(page.locator(DIALOG)).toBeVisible();
        await expect(dialogs(page)).toHaveCount(1);
        // a second press while it is open neither closes it nor stacks another
        await page.keyboard.press('c');
        await expect(dialogs(page)).toHaveCount(1);
        await expect(page.locator(DIALOG)).toBeVisible();
    });

    test('Escape still closes it, and C opens it again', async ({ page }) => {
        await load(page);
        await page.keyboard.press('c');
        await expect(page.locator(DIALOG)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialogs(page)).toHaveCount(0);

        await page.keyboard.press('c');
        await expect(page.locator(DIALOG)).toBeVisible();
    });

    test('the reveal help overlay (?) lists the shortcut', async ({ page }) => {
        await load(page);
        // `?` is Shift + the slash key; reveal reads the Shift state
        await page.keyboard.press('Shift+Slash');
        const overlay = page.locator('.r-overlay-help');
        await expect(overlay).toBeVisible();
        const row = overlay.locator('tr', {
            has: page.locator('td', { hasText: /^C$/ }),
        });
        await expect(row).toHaveCount(1);
        await expect(row).toContainText(/configurator/i);
    });

    test('C does nothing with Ctrl, Meta or Alt (copy shortcuts)', async ({
        page,
    }) => {
        await load(page);
        for (const modifier of ['Control', 'Meta', 'Alt']) {
            await page.keyboard.press(`${modifier}+c`);
        }
        await expect(dialogs(page)).toHaveCount(0);
    });

    for (const [name, create] of [
        ['input', '<input id="probe">'],
        ['textarea', '<textarea id="probe"></textarea>'],
        [
            'select',
            '<select id="probe"><option>a</option><option>b</option></select>',
        ],
        ['contenteditable', '<div id="probe" contenteditable>x</div>'],
    ]) {
        test(`C does not open it while typing in a ${name}`, async ({
            page,
        }) => {
            await load(page);
            await page.evaluate((markup) => {
                document.body.insertAdjacentHTML('beforeend', markup);
                (document.querySelector('#probe') as HTMLElement).focus();
            }, create);

            await page.keyboard.press('c');

            await expect(dialogs(page)).toHaveCount(0);
        });
    }

    test('typing a c in a field of the configurator keeps it as it is', async ({
        page,
    }) => {
        await load(page);
        await page.keyboard.press('c');
        await expect(page.locator(DIALOG)).toBeVisible();
        await page.locator('tc-configurator-element #presentation-tab').click();
        // The field must exist: no silent pass when the tab changes
        const field = page.locator('tc-presentation-element #opt-loop');
        await expect(field).toBeVisible();
        await field.focus();

        await page.keyboard.press('c');

        await expect(dialogs(page)).toHaveCount(1);
        await expect(page.locator(DIALOG)).toBeVisible();
    });

    test('a held C opens the configurator once, the key repeat does not reopen it', async ({
        page,
    }) => {
        await load(page);
        await page.keyboard.down('c');
        await expect(page.locator(DIALOG)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialogs(page)).toHaveCount(0);

        // still held: the browser repeats the keydown (`repeat` is true)
        await page.keyboard.down('c');
        await page.evaluate(
            () => new Promise((resolve) => setTimeout(resolve, 300))
        );
        await expect(dialogs(page)).toHaveCount(0);
        await page.keyboard.up('c');
    });

    test('keyboard: false: C does nothing, a warning explains it, the gear button still opens', async ({
        page,
    }) => {
        const warnings: string[] = [];
        page.on('console', (message) => {
            if (message.type() === 'warning') warnings.push(message.text());
        });
        await useKeyboardOff(page);
        await load(page);

        await page.keyboard.press('c');
        await expect(dialogs(page)).toHaveCount(0);
        expect(warnings.join('\n')).toMatch(/keyboard.*false/);

        await page.locator(TRIGGER).click();
        await expect(page.locator(DIALOG)).toBeVisible();
    });

    // The views that exist next to the deck. Measured on the direct listener
    // this binding replaced: `C` opened the configurator in both.
    test('?receiver: C opens the configurator once, as it did before the binding', async ({
        page,
    }) => {
        await load(page, '&receiver');
        await page.keyboard.press('c');
        await expect(dialogs(page)).toHaveCount(1);
        await expect(page.locator(DIALOG)).toBeVisible();
    });

    // Reveal unbinds its whole keyboard in the print view, so the binding is
    // silent there (the old direct listener was not). A print layout is no
    // place for a dialog; the gear button stays the way in.
    test('?print-pdf: reveal keeps no keyboard, so C does nothing, the gear button still opens', async ({
        page,
    }) => {
        await load(page, '&print-pdf');
        await page.keyboard.press('c');
        await expect(dialogs(page)).toHaveCount(0);

        await page.locator(TRIGGER).click();
        await expect(page.locator(DIALOG)).toBeVisible();
    });
});

import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { waitForDeckReady } from './helpers';

/**
 * Targeted a11y regression test for issue #103: the slide-selection tree
 * (`tc-tree-slides-element`) and the shortcuts table (`tc-revealjs-element`)
 * must not regress on checkbox/list naming (`label`) or ARIA table
 * structure (`aria-required-children`), independently of the broader
 * `talk-control-a11y` CLI baseline.
 */
const SHELL_ROOT_SELECTOR = '#ui-slide-selector';

/**
 * Both components under test are independent of the deck's size, but axe
 * (and the page load) cost grows with it: the full demo deck is ~4000 DOM
 * elements and, under CPU contention, `goto` + deck ready + `analyze` could
 * exceed the 30 s test timeout (#174). The `tools` show type keeps two
 * slide directories (so the tree still has nested, labelled groups) at about
 * half the DOM, and loads about 3x faster.
 */
const LIGHT_DECK_URL = '/index.html?data-type=tools';

test('slide tree: zero label violations, nested groups correctly named', async ({
    page,
}) => {
    await page.goto(LIGHT_DECK_URL);
    await waitForDeckReady(page);

    await page.keyboard.press('c');
    await page.locator(SHELL_ROOT_SELECTOR).waitFor({ state: 'visible' });

    // Guard: the lighter deck must still exercise nested, labelled groups,
    // otherwise this test would silently stop covering what it is named for.
    await expect(
        page.locator(`${SHELL_ROOT_SELECTOR} ul[aria-label]`)
    ).not.toHaveCount(0);

    const results = await new AxeBuilder({ page })
        .include(SHELL_ROOT_SELECTOR)
        .withRules(['label', 'aria-required-children'])
        .analyze();

    const labelViolations = results.violations.filter(
        (violation) => violation.id === 'label'
    );

    expect(labelViolations).toEqual([]);
    expect(results.violations).toEqual([]);
});

test('shortcuts table: zero aria-required-children violations once the RevealJS tab is shown', async ({
    page,
}) => {
    await page.goto(LIGHT_DECK_URL);
    await waitForDeckReady(page);

    await page.keyboard.press('c');
    await page.locator(SHELL_ROOT_SELECTOR).waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'RevealJS' }).click();
    await page
        .locator(SHELL_ROOT_SELECTOR)
        .locator('[role="table"]')
        .waitFor({ state: 'visible' });

    const results = await new AxeBuilder({ page })
        .include(SHELL_ROOT_SELECTOR)
        .withRules(['label', 'aria-required-children'])
        .analyze();

    expect(results.violations).toEqual([]);
});

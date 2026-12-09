import { type Page, expect, test } from '@playwright/test';

import { waitForDeckReady } from './helpers';

/**
 * Issue #213: in a code block with line numbers (`xml []`, the highlight
 * plugin's `.hljs-ln` table), the theme's own table rules (`tc.theme` layer,
 * from the vendored reveal template) beat reveal.css's `.hljs-ln-*` rules
 * (`tc.reveal` layer) since #35: a layer beats specificity. The cells got a
 * white `border-bottom` (a rule between every line), the table got
 * `margin: auto` (centered, narrow block) and the plugin's own unlayered
 * `.hljs-ln td { padding: 0 }` removed the gap between the numbers and the
 * code (the two-digit `12` touched the code).
 */

const NUMBERS_SLIDE_ID = 'code-line-numbers';
const PLAIN_SLIDE_ID = 'code-plain';

async function gotoSlideById(page: Page, slideId: string): Promise<void> {
    await waitForDeckReady(page);
    await page.evaluate((id) => {
        const section = document.getElementById(id);
        if (!section) throw new Error(`Demo slide "#${id}" not found.`);
        const reveal = window.Reveal as unknown as typeof window.Reveal & {
            getIndices: (el: Element) => { h: number; v: number };
        };
        const { h, v } = reveal.getIndices(section);
        reveal.slide(h, v);
    }, slideId);
    await page.waitForFunction(
        (id) => document.getElementById(id)?.classList.contains('present'),
        slideId
    );
}

interface LineNumbersMeasurement {
    rows: number;
    borderWidths: number[]; // every border-*-width of every td and of the table
    tableLeft: number;
    tableWidth: number;
    codeContentLeft: number; // left edge of the <code> content box
    codeContentWidth: number;
    plainContentLeft: number; // same, on the plain (no numbers) slide, to compare
    gaps: number[]; // per row: code cell left - right edge of the number text
    textFits: boolean; // the widest number fits its cell
    fontSize: number;
    textAlign: string;
}

async function measure(page: Page): Promise<LineNumbersMeasurement> {
    await gotoSlideById(page, PLAIN_SLIDE_ID);
    const plainContentLeft = await page.evaluate((id) => {
        const code = document.querySelector<HTMLElement>(`#${id} pre code`)!;
        const cs = getComputedStyle(code);
        // the deck is scaled: lengths from computed styles need the scale
        const scale = code.getBoundingClientRect().width / code.offsetWidth;
        return (
            code.getBoundingClientRect().left +
            parseFloat(cs.paddingLeft) * scale
        );
    }, PLAIN_SLIDE_ID);

    await gotoSlideById(page, NUMBERS_SLIDE_ID);
    return page.evaluate(
        ({ id, plainContentLeft }) => {
            const section = document.getElementById(id)!;
            const code = section.querySelector<HTMLElement>('pre code')!;
            const table = code.querySelector<HTMLElement>('table.hljs-ln')!;
            const cells = [...table.querySelectorAll('td')];
            const sides = ['top', 'right', 'bottom', 'left'];
            const widths = (el: Element) =>
                sides.map((s) =>
                    parseFloat(
                        getComputedStyle(el).getPropertyValue(
                            `border-${s}-width`
                        )
                    )
                );
            const codeCs = getComputedStyle(code);
            const codeRect = code.getBoundingClientRect();
            // the deck is scaled: lengths from computed styles need the scale
            const scale = codeRect.width / code.offsetWidth;
            const tableRect = table.getBoundingClientRect();
            const numberCells = [
                ...table.querySelectorAll<HTMLElement>('.hljs-ln-numbers'),
            ];
            // The number is drawn by `::before { content: attr(data-line-number) }`:
            // measure its text with a probe using the same font.
            const probe = document.createElement('span');
            probe.style.cssText =
                'position:absolute;visibility:hidden;white-space:pre';
            const numCs = getComputedStyle(numberCells[0]);
            probe.style.font = numCs.font;
            section.appendChild(probe);
            let textFits = true;
            const gaps = numberCells.map((cell) => {
                const div = cell.querySelector<HTMLElement>('.hljs-ln-n')!;
                const divCs = getComputedStyle(div);
                const codeCell = cell.nextElementSibling!;
                const divRect = div.getBoundingClientRect();
                probe.textContent = div.dataset.lineNumber ?? '';
                const textWidth = probe.getBoundingClientRect().width;
                const contentLeft =
                    divRect.left + parseFloat(divCs.paddingLeft) * scale;
                const contentRight =
                    divRect.right - parseFloat(divCs.paddingRight) * scale;
                if (textWidth > contentRight - contentLeft + 0.5)
                    textFits = false;
                // text-align right: the text ends at the content's right edge
                return codeCell.getBoundingClientRect().left - contentRight;
            });
            probe.remove();
            return {
                rows: numberCells.length,
                borderWidths: [...cells, table].flatMap(widths),
                tableLeft: tableRect.left,
                tableWidth: tableRect.width,
                codeContentLeft:
                    codeRect.left + parseFloat(codeCs.paddingLeft) * scale,
                codeContentWidth:
                    codeRect.width -
                    (parseFloat(codeCs.paddingLeft) +
                        parseFloat(codeCs.paddingRight)) *
                        scale,
                plainContentLeft,
                gaps,
                textFits,
                fontSize: parseFloat(numCs.fontSize) * scale,
                textAlign: numCs.textAlign,
            };
        },
        { id: NUMBERS_SLIDE_ID, plainContentLeft }
    );
}

test.describe('code with line numbers (#213)', () => {
    test('rows are not separated by borders', async ({ page }) => {
        await page.goto('/index.html');
        const m = await measure(page);
        expect(m.rows).toBe(12);
        expect(m.borderWidths.every((w) => w === 0)).toBe(true);
    });

    test('the block starts where plain code starts, not centered', async ({
        page,
    }) => {
        await page.goto('/index.html');
        const m = await measure(page);
        // same left edge as the text of a block without numbers (1 px of
        // sub-pixel rounding at most)
        expect(Math.abs(m.tableLeft - m.plainContentLeft)).toBeLessThan(1.5);
        expect(Math.abs(m.tableLeft - m.codeContentLeft)).toBeLessThan(1.5);
        expect(m.tableWidth).toBeLessThanOrEqual(m.codeContentWidth + 1);
    });

    test('the gap between number and code is the same for 1 and 2 digits', async ({
        page,
    }) => {
        await page.goto('/index.html');
        const m = await measure(page);
        expect(m.textAlign).toBe('right');
        expect(m.textFits).toBe(true);
        // a clear space: at least half an em
        for (const gap of m.gaps) {
            expect(gap).toBeGreaterThanOrEqual(m.fontSize * 0.5);
        }
        // and the same on every row, `12` included
        expect(Math.max(...m.gaps) - Math.min(...m.gaps)).toBeLessThan(1);
    });
});

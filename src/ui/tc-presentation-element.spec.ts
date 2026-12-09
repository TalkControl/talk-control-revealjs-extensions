/**
 * @vitest-environment jsdom
 */
import './tc-presentation-element';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REVEAL_OPTIONS_META } from '../addons/tc-reveal-options-meta';
import { REVEAL_OPTION_TEXTS } from '../addons/tc-reveal-options-texts';
import { TcPresentationElement } from './tc-presentation-element';

describe('tc-presentation-element (#67)', () => {
    let element: TcPresentationElement;
    const root = () => element.shadowRoot!;
    const field = (key: string) =>
        root().querySelector(`[data-option="${key}"]`) as HTMLElement;
    const control = (key: string) =>
        root().querySelector(`#opt-${key}`) as
            HTMLInputElement | HTMLSelectElement;

    async function mount(
        props: Partial<TcPresentationElement> = {}
    ): Promise<void> {
        element = document.createElement(
            'tc-presentation-element'
        ) as TcPresentationElement;
        element.base = { transition: 'none' };
        element.values = {};
        Object.assign(element, props);
        document.body.appendChild(element);
        await element.updateComplete;
    }

    beforeEach(() => mount());
    afterEach(() => element.remove());

    it('renders one field per option of the table, in its group', () => {
        for (const meta of REVEAL_OPTIONS_META) {
            const wrapper = field(meta.key);
            expect(wrapper, meta.key).toBeTruthy();
            expect(
                wrapper.closest(`[data-group="${meta.group}"]`)
            ).toBeTruthy();
        }
    });

    it('never renders an option that is not editable', () => {
        for (const key of ['keyboard', 'plugins', 'width', 'hash', 'view']) {
            expect(field(key), key).toBeNull();
            expect(root().querySelector(`#opt-${key}`), key).toBeNull();
        }
    });

    it('opens Navigation and Transitions only, the other groups are collapsed', () => {
        const open = Array.from(root().querySelectorAll('details'))
            .filter((details) => details.open)
            .map((details) => details.getAttribute('data-group'));

        expect(open.sort()).toEqual(['navigation', 'transitions']);
    });

    describe('controls by type', () => {
        it('uses a native checkbox with the switch role for a boolean', () => {
            const input = control('loop') as HTMLInputElement;

            expect(input.tagName).toBe('INPUT');
            expect(input.type).toBe('checkbox');
            expect(input.getAttribute('role')).toBe('switch');
        });

        it('uses a select for an enumeration, with every allowed value', () => {
            const select = control('transition') as HTMLSelectElement;

            expect(select.tagName).toBe('SELECT');
            expect(Array.from(select.options).map((o) => o.text)).toEqual([
                'none',
                'fade',
                'slide',
                'convex',
                'concave',
                'zoom',
            ]);
        });

        it('uses a number input with the bounds of the table', () => {
            const input = control('margin') as HTMLInputElement;

            expect(input.type).toBe('number');
            expect(input.min).toBe('0');
            expect(input.max).toBe('1');
            expect(input.step).toBe('0.01');
        });

        it('shows the effective value: the session value over the code value over the reveal default', async () => {
            await mount({
                base: { transition: 'none' },
                values: { transition: 'zoom', loop: true },
            });

            expect((control('transition') as HTMLSelectElement).value).toBe(
                '"zoom"'
            );
            expect((control('loop') as HTMLInputElement).checked).toBe(true);
            expect((control('rtl') as HTMLInputElement).checked).toBe(false);
            expect(
                (control('transitionSpeed') as HTMLSelectElement).value
            ).toBe('"default"');
        });
    });

    describe('accessibility', () => {
        it('labels every control with a <label for>', () => {
            for (const { key } of REVEAL_OPTIONS_META) {
                const label = root().querySelector(`label[for="opt-${key}"]`);
                expect(
                    label?.textContent
                        ?.trim()
                        .startsWith(REVEAL_OPTION_TEXTS.en[key].label),
                    key
                ).toBe(true);
            }
        });

        it('relates every control to its description with aria-describedby', () => {
            for (const { key } of REVEAL_OPTIONS_META) {
                const ids = control(key)
                    .getAttribute('aria-describedby')!
                    .split(' ');
                expect(ids).toContain(`desc-${key}`);
                for (const id of ids) {
                    expect(
                        root().getElementById(id),
                        `${key} ${id}`
                    ).toBeTruthy();
                }
            }
            expect(root().getElementById('desc-loop')!.textContent).toMatch(
                /first slide/i
            );
        });

        it('marks an option that needs a reload with a text badge, not only a color', () => {
            const badge =
                field('showHiddenSlides').querySelector('.badge-reload')!;
            expect(badge.textContent).toContain('R');
            expect(badge.textContent).toMatch(/reload/i);
            expect(field('loop').querySelector('.badge-reload')).toBeNull();
        });
    });

    describe('changes', () => {
        it('emits option-changed with the typed value for a switch', () => {
            const handler = vi.fn();
            element.addEventListener('option-changed', handler);
            const input = control('loop') as HTMLInputElement;

            input.checked = true;
            input.dispatchEvent(new Event('change', { bubbles: true }));

            expect(handler.mock.calls[0][0].detail).toEqual({
                key: 'loop',
                value: true,
            });
        });

        it('emits the parsed value for a select (boolean and null included)', () => {
            const handler = vi.fn();
            element.addEventListener('option-changed', handler);

            const select = control('autoPlayMedia') as HTMLSelectElement;
            select.value = 'true';
            select.dispatchEvent(new Event('change', { bubbles: true }));
            select.value = 'null';
            select.dispatchEvent(new Event('change', { bubbles: true }));

            expect(handler.mock.calls.map((c) => c[0].detail.value)).toEqual([
                true,
                null,
            ]);
        });

        it('emits a number, and false (autoSlide) or null (defaultTiming) when emptied', () => {
            const handler = vi.fn();
            element.addEventListener('option-changed', handler);
            const emit = (key: string, value: string) => {
                const input = control(key) as HTMLInputElement;
                input.value = value;
                input.dispatchEvent(new Event('input', { bubbles: true }));
            };

            emit('margin', '0.2');
            emit('autoSlide', '');
            emit('defaultTiming', '');

            expect(handler.mock.calls.map((c) => c[0].detail)).toEqual([
                { key: 'margin', value: 0.2 },
                { key: 'autoSlide', value: false },
                { key: 'defaultTiming', value: null },
            ]);
        });

        it('flags a value outside the bounds with aria-invalid', async () => {
            await mount({ values: { margin: 5 } });

            expect(control('margin').getAttribute('aria-invalid')).toBe('true');
            expect(control('loop').hasAttribute('aria-invalid')).toBe(false);
        });
    });

    describe('counter of changed options', () => {
        const counter = () => root().querySelector('.changed-count')!;

        it('counts the options that differ from the code value', async () => {
            await mount({
                base: { transition: 'none' },
                // transition is back at the code value, loop and rtl differ
                values: {
                    transition: 'none',
                    loop: true,
                    rtl: true,
                    touch: true,
                },
            });

            expect(counter().textContent).toMatch(/^\s*2 /);
            expect(counter().textContent).toMatch(/changed for this session/);
            expect(counter().getAttribute('role')).toBe('status');
        });

        it('is French when the language is French', async () => {
            await mount({ lang: 'fr', values: { loop: true } });

            expect(counter().textContent).toMatch(
                /1 .*modifiées pour cette session/
            );
            expect(
                root().querySelector('label[for="opt-loop"]')!.textContent
            ).toMatch(/Reboucler/);
        });
    });

    describe('options set by the URL', () => {
        beforeEach(() =>
            mount({
                lockedKeys: ['loop', 'transition'],
                lockedValues: { loop: true, transition: 'zoom' },
            })
        );

        it('disables the control and shows the URL value', () => {
            const loop = control('loop') as HTMLInputElement;
            const transition = control('transition') as HTMLSelectElement;

            expect(loop.disabled).toBe(true);
            expect(loop.checked).toBe(true);
            expect(transition.disabled).toBe(true);
            expect(transition.value).toBe('"zoom"');
            expect((control('rtl') as HTMLInputElement).disabled).toBe(false);
        });

        it('explains it with a text (and an icon), related to the control', () => {
            const note = field('loop').querySelector('.locked-note')!;

            expect(note.textContent).toMatch(/Set by the URL/);
            expect(note.querySelector('[aria-hidden="true"]')).toBeTruthy();
            expect(control('loop').getAttribute('aria-describedby')).toContain(
                note.id
            );
            expect(field('rtl').querySelector('.locked-note')).toBeNull();
        });

        it('does not count a locked option as changed', () => {
            expect(root().querySelector('.changed-count')!.textContent).toMatch(
                /^\s*0 /
            );
        });
    });

    it('emits reset-session when Reset is clicked', () => {
        const handler = vi.fn();
        element.addEventListener('reset-session', handler);

        (root().querySelector('#resetSession') as HTMLButtonElement).click();

        expect(handler).toHaveBeenCalledTimes(1);
    });

    describe('numbers: validation, locking, emptiness (#67 review)', () => {
        const input = (key: string) => control(key) as HTMLInputElement;
        const errorOf = (key: string) =>
            root().querySelector(`#err-${key}`) as HTMLElement | null;
        const type = (key: string, value: string, badInput = false) => {
            const el = input(key);
            el.value = value;
            if (badInput) {
                Object.defineProperty(el, 'validity', {
                    value: { badInput: true },
                    configurable: true,
                });
            }
            el.dispatchEvent(new Event('input', { bubbles: true }));
        };

        it('shows no aria-invalid on a valid number, and an empty autoSlide (false) as empty', async () => {
            await mount({ values: { margin: 0.5, autoSlide: false } });

            expect(input('margin').hasAttribute('aria-invalid')).toBe(false);
            expect(input('autoSlide').value).toBe('');
            expect(input('autoSlide').hasAttribute('aria-invalid')).toBe(false);
        });

        it('shows a visible error text, tied by aria-describedby, for a value out of bounds', async () => {
            await mount({ values: { margin: 5 } });

            const error = errorOf('margin')!;
            expect(input('margin').getAttribute('aria-invalid')).toBe('true');
            expect(error.textContent).toMatch(/Between 0 and 1/);
            expect(input('margin').getAttribute('aria-describedby')).toContain(
                'err-margin'
            );
        });

        it('rejects a non-integer for an integer option, with a text', async () => {
            await mount({ values: { viewDistance: 2.5 } });

            expect(errorOf('viewDistance')!.textContent).toMatch(
                /whole number/i
            );
        });

        it('does not count an invalid value as changed', async () => {
            await mount({ values: { margin: 5, loop: true } });

            expect(root().querySelector('.changed-count')!.textContent).toMatch(
                /^\s*1 /
            );
        });

        it('a locked number is disabled, shows the URL value, and is never invalid', async () => {
            await mount({
                lockedKeys: ['margin'],
                lockedValues: { margin: 9 },
            });

            expect(input('margin').disabled).toBe(true);
            expect(input('margin').hasAttribute('aria-invalid')).toBe(false);
            expect(errorOf('margin')).toBeNull();
            expect(input('margin').value).toBe('9');
        });

        it('a locked option whose live value is null keeps null (not the code value)', async () => {
            await mount({
                lockedKeys: ['autoPlayMedia'],
                lockedValues: { autoPlayMedia: null },
                base: { autoPlayMedia: true },
            });

            expect((control('autoPlayMedia') as HTMLSelectElement).value).toBe(
                'null'
            );
        });

        it('emptying an option that cannot be empty emits an invalid value, not nothing', () => {
            const handler = vi.fn();
            element.addEventListener('option-changed', handler);

            type('margin', '');

            expect(handler).toHaveBeenCalledTimes(1);
            expect(Number.isNaN(handler.mock.calls[0][0].detail.value)).toBe(
                true
            );
        });

        it('a transient input (validity.badInput, value empty) never means "disabled"', () => {
            const handler = vi.fn();
            element.addEventListener('option-changed', handler);

            type('autoSlide', '', true);

            expect(Number.isNaN(handler.mock.calls[0][0].detail.value)).toBe(
                true
            );
        });

        it('emptying autoSlide on purpose means disabled (false)', () => {
            const handler = vi.fn();
            element.addEventListener('option-changed', handler);

            type('autoSlide', '');

            expect(handler.mock.calls[0][0].detail.value).toBe(false);
        });

        it('explains in the description that an empty autoSlide is off', () => {
            expect(
                root().getElementById('desc-autoSlide')!.textContent
            ).toMatch(/empty/i);
        });
    });

    describe('open groups', () => {
        it('opens the groups it is given instead of the defaults', async () => {
            await mount({ openGroups: ['media'] });

            const open = Array.from(root().querySelectorAll('details'))
                .filter((d) => d.open)
                .map((d) => d.getAttribute('data-group'));
            expect(open).toEqual(['media']);
        });

        it('reports a group that is opened or closed', async () => {
            const handler = vi.fn();
            element.addEventListener('group-toggled', handler);
            const details = root().querySelector(
                'details[data-group="display"]'
            ) as HTMLDetailsElement;

            details.open = true;
            details.dispatchEvent(new Event('toggle'));

            expect(handler.mock.calls[0][0].detail).toEqual({
                group: 'display',
                open: true,
            });
        });
    });

    it('treats a language written fr_FR as French', async () => {
        await mount({ lang: 'fr_FR' });

        expect(
            root().querySelector('label[for="opt-loop"]')!.textContent
        ).toMatch(/Reboucler/);
    });
});

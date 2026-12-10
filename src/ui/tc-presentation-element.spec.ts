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

    describe('autoSlide: 0 and an emptied field are the same (no automatic advance)', () => {
        const counter = () =>
            root().querySelector('.changed-count')!.textContent!;

        it('shows no badge, no revert button and counts 0 when the code gives 0 and the field is emptied', async () => {
            await mount({
                base: { autoSlide: 0 },
                values: { autoSlide: false },
            });

            expect(counter()).toMatch(/^\s*0 /);
            expect(
                field('autoSlide').querySelector('.badge-modified')
            ).toBeNull();
            expect(root().querySelector('#revert-autoSlide')).toBeNull();
            // what the field shows does not change: empty
            expect((control('autoSlide') as HTMLInputElement).value).toBe('');
        });

        it('shows the badge, the button and counts 1 when the code gives 0 and the field holds 5000', async () => {
            await mount({
                base: { autoSlide: 0 },
                values: { autoSlide: 5000 },
            });

            expect(counter()).toMatch(/^\s*1 /);
            expect(
                field('autoSlide').querySelector('.badge-modified')
            ).toBeTruthy();
            expect(root().querySelector('#revert-autoSlide')).toBeTruthy();
        });
    });

    describe('search edge cases', () => {
        const search = () =>
            root().querySelector('#search-options') as HTMLInputElement;
        const fieldCount = () => root().querySelectorAll('.field').length;
        const openGroups = () =>
            Array.from(root().querySelectorAll('details'))
                .filter((d) => d.open)
                .map((d) => d.getAttribute('data-group'));

        it('a query made of spaces only changes nothing: no status, same groups, every field', async () => {
            const before = openGroups();
            search().value = '   ';
            search().dispatchEvent(new Event('input', { bubbles: true }));
            await element.updateComplete;

            expect(
                root().querySelector('.search-status')!.textContent!.trim()
            ).toBe('');
            expect(openGroups()).toEqual(before);
            expect(fieldCount()).toBe(REVEAL_OPTIONS_META.length);
        });

        for (const [name, init] of [
            ['isComposing', { key: 'Escape', isComposing: true }],
            ['keyCode 229 (IME, Safari)', { key: 'Escape', keyCode: 229 }],
        ] as const) {
            it(`does not empty the field while an IME composes (${name})`, async () => {
                search().value = 'whe';
                search().dispatchEvent(new Event('input', { bubbles: true }));
                await element.updateComplete;
                const reached = vi.fn();
                document.body.addEventListener('keydown', reached, {
                    once: true,
                });

                search().dispatchEvent(
                    new KeyboardEvent('keydown', {
                        ...init,
                        bubbles: true,
                        composed: true,
                        cancelable: true,
                    })
                );
                await element.updateComplete;

                expect(search().value).toBe('whe');
                expect(fieldCount()).toBeLessThan(REVEAL_OPTIONS_META.length);
                document.body.removeEventListener('keydown', reached);
            });
        }

        it('keeps the selected option of a select in step with the values, after the user chose', async () => {
            await mount({ base: { transition: 'none' }, values: {} });
            const select = control('transition') as HTMLSelectElement;
            select.value = '"zoom"'; // the user chose
            select.dispatchEvent(new Event('change', { bubbles: true }));
            element.values = { transition: 'zoom' };
            await element.updateComplete;

            element.values = { transition: 'none' }; // revert
            await element.updateComplete;

            expect(select.value).toBe('"none"');
            expect(select.selectedOptions[0].text).toBe('none');
        });

        it('has a search status that stays in the DOM (stable live region) and collapses when empty', () => {
            const status = root().querySelector('.search-status')!;
            expect(status.getAttribute('role')).toBe('status');
            expect(status.classList.contains('empty')).toBe(true);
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

    describe('search (#67)', () => {
        const search = () =>
            root().querySelector('#search-options') as HTMLInputElement;
        const status = () => root().querySelector('.search-status')!;
        const groups = () =>
            Array.from(root().querySelectorAll('details')).map((d) => ({
                group: d.getAttribute('data-group'),
                open: d.open,
            }));
        const fields = () =>
            Array.from(root().querySelectorAll('.field')).map((f) =>
                f.getAttribute('data-option')
            );
        const type = async (value: string) => {
            search().value = value;
            search().dispatchEvent(new Event('input', { bubbles: true }));
            await element.updateComplete;
        };
        // The configurator owns the open groups: play its role here.
        beforeEach(() => {
            element.addEventListener('group-toggled', (e) => {
                const { group, open } = (e as CustomEvent).detail;
                const others = (
                    element.openGroups ?? ['navigation', 'transitions']
                ).filter((g) => g !== group);
                element.openGroups = open ? [...others, group] : others;
            });
        });
        // a user opening or closing a group (the browser fires `toggle`)
        const toggleGroup = async (group: string, open: boolean) => {
            const details = root().querySelector(
                `details[data-group="${group}"]`
            ) as HTMLDetailsElement;
            details.open = open;
            details.dispatchEvent(new Event('toggle'));
            await element.updateComplete;
        };

        it('has a labelled search field of type search', () => {
            expect(search().type).toBe('search');
            expect(
                root().querySelector('label[for="search-options"]')!.textContent
            ).toMatch(/Search options/);
        });

        it('keeps only the matching options, and removes the groups without a match', async () => {
            await type('wheel');

            expect(fields()).toEqual(['mouseWheel']);
            expect(groups().map((g) => g.group)).toEqual(['navigation']);
        });

        it('opens the groups that have results, even collapsed ones', async () => {
            await type('hidden slides'); // showHiddenSlides, in the collapsed Display group

            expect(fields()).toEqual(['showHiddenSlides']);
            expect(groups()).toEqual([{ group: 'display', open: true }]);
        });

        it('matches the key, the description, other languages and accents', async () => {
            await type('showhiddenslides');
            expect(fields()).toEqual(['showHiddenSlides']);
            await type('hebrew');
            expect(fields()).toEqual(['rtl']);
            await type('REBOUCLER');
            expect(fields()).toContain('loop');
        });

        it('announces the number of options in a status region', async () => {
            expect(status().getAttribute('role')).toBe('status');
            await type('wheel');
            expect(status().textContent!.trim()).toBe('1 option');
            await type('slide');
            expect(fields().length).toBeGreaterThan(1);
            expect(status().textContent!.trim()).toMatch(/^\d+ options$/);
            expect(status().textContent!.trim()).toBe(
                `${fields().length} options`
            );
        });

        it('says so when nothing matches, and shows no group', async () => {
            await type('qqqqqq');

            expect(fields()).toEqual([]);
            expect(groups()).toEqual([]);
            expect(status().textContent).toMatch(/No option matches/);
        });

        it('announces in French when the language is French', async () => {
            await mount({ lang: 'fr' });
            await type('qqqqqq');
            expect(status().textContent).toMatch(/Aucune option/);
            await type('boucl');
            expect(status().textContent!.trim()).toBe('1 option');
            expect(
                root().querySelector('label[for="search-options"]')!.textContent
            ).toMatch(/Rechercher/);
        });

        it('restores the open state the groups had before the search', async () => {
            await toggleGroup('transitions', false);
            await toggleGroup('media', true);
            const before = groups();
            expect(before.filter((g) => g.open).map((g) => g.group)).toEqual([
                'navigation',
                'media',
            ]);

            await type('hidden slides');
            expect(groups()).toEqual([{ group: 'display', open: true }]);
            await type('');

            expect(groups()).toEqual(before);
            expect(fields().length).toBe(REVEAL_OPTIONS_META.length);
            expect(status().textContent!.trim()).toBe('');
        });

        it('does not report as a user choice what the search opened', async () => {
            const handler = vi.fn();
            element.addEventListener('group-toggled', handler);
            await type('hidden slides');
            await toggleGroup('display', true); // the toggle event of the search itself
            await type('');

            expect(handler).not.toHaveBeenCalled();
            expect(
                root().querySelector<HTMLDetailsElement>(
                    'details[data-group="display"]'
                )!.open
            ).toBe(false);
        });

        describe('Escape in the field', () => {
            const press = (type: 'keydown' | 'keyup') => {
                const event = new KeyboardEvent(type, {
                    key: 'Escape',
                    bubbles: true,
                    composed: true,
                    cancelable: true,
                });
                const reached = vi.fn();
                document.body.addEventListener(type, reached, { once: true });
                search().dispatchEvent(event);
                document.body.removeEventListener(type, reached);
                return { event, reached };
            };

            it('empties the field first, and the dialog does not see the key (down nor up)', async () => {
                await type('wheel');

                const down = press('keydown');
                await element.updateComplete;
                const up = press('keyup');

                expect(search().value).toBe('');
                expect(fields().length).toBe(REVEAL_OPTIONS_META.length);
                expect(down.reached).not.toHaveBeenCalled();
                expect(up.reached).not.toHaveBeenCalled();
            });

            it('lets the key through (closing the dialog) when the field is already empty', () => {
                const down = press('keydown');
                const up = press('keyup');

                expect(down.reached).toHaveBeenCalled();
                expect(up.reached).toHaveBeenCalled();
            });
        });
    });

    describe('modified badge and revert button (#67)', () => {
        const badge = (key: string) =>
            field(key).querySelector('.badge-modified');
        const revert = (key: string) =>
            field(key).querySelector(
                'button.revert-option'
            ) as HTMLButtonElement | null;

        beforeEach(() =>
            mount({
                base: { transition: 'none' },
                values: { loop: true, transition: 'none', rtl: true },
            })
        );

        it('shows a text badge (and an icon) on a modified field only', () => {
            expect(badge('loop')!.textContent).toContain('Modified');
            expect(
                badge('loop')!.querySelector('[aria-hidden="true"]')
            ).toBeTruthy();
            expect(badge('transition')).toBeNull(); // back at the code value
            expect(badge('margin')).toBeNull(); // never touched
        });

        it('is in French when the language is French', async () => {
            await mount({ lang: 'fr', values: { loop: true } });
            expect(badge('loop')!.textContent).toContain('Modifié');
        });

        it('uses the same definition as the counter', async () => {
            const counter = () =>
                Number(
                    root()
                        .querySelector('.changed-count')!
                        .textContent!.trim()
                        .split(' ')[0]
                );
            expect(counter()).toBe(2);
            expect(root().querySelectorAll('.badge-modified').length).toBe(2);
            expect(root().querySelectorAll('button.revert-option').length).toBe(
                2
            );

            await mount({
                lockedKeys: ['loop'],
                lockedValues: { loop: true },
                values: { loop: true, rtl: true },
            });
            expect(counter()).toBe(1);
            expect(root().querySelectorAll('.badge-modified').length).toBe(1);
            expect(root().querySelectorAll('button.revert-option').length).toBe(
                1
            );
        });

        it('shows no badge and no revert button on an invalid value (not counted either)', async () => {
            await mount({ values: { margin: 5 } });
            expect(badge('margin')).toBeNull();
            expect(revert('margin')).toBeNull();
        });

        it('has a revert button named after the option, only on a modified field', () => {
            expect(revert('loop')!.getAttribute('aria-label')).toBe(
                'Reset Loop to the code value'
            );
            expect(revert('loop')!.type).toBe('button');
            expect(revert('transition')).toBeNull();
            expect(revert('margin')).toBeNull();
        });

        it('names the option in French too', async () => {
            await mount({ lang: 'fr', values: { loop: true } });
            expect(revert('loop')!.getAttribute('aria-label')).toBe(
                'Remettre Reboucler à la valeur du code'
            );
        });

        it('has no badge and no revert button on a field locked by the URL', async () => {
            await mount({
                lockedKeys: ['loop'],
                lockedValues: { loop: true },
                values: { loop: true },
            });
            expect(badge('loop')).toBeNull();
            expect(revert('loop')).toBeNull();
        });

        it('emits the code value, and puts the focus on the field (never lost)', () => {
            const handler = vi.fn();
            element.addEventListener('option-changed', handler);

            revert('loop')!.click();

            expect(handler.mock.calls[0][0].detail).toEqual({
                key: 'loop',
                value: false,
            });
            expect(root().activeElement).toBe(control('loop'));
        });

        it('reverts to the code value of the code, not to the reveal default', async () => {
            await mount({
                base: { transition: 'none' },
                values: { transition: 'zoom' },
            });
            const handler = vi.fn();
            element.addEventListener('option-changed', handler);

            revert('transition')!.click();

            expect(handler.mock.calls[0][0].detail).toEqual({
                key: 'transition',
                value: 'none',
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

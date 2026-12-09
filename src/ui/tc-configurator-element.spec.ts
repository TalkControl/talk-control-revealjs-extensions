/**
 * @vitest-environment jsdom
 */
import './tc-configurator-element';
import './tc-revealjs-element';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TcConfiguratorElement } from './tc-configurator-element';

describe('TcConfiguratorElement (issue #106 - a11y)', () => {
    let element: TcConfiguratorElement;

    beforeEach(async () => {
        element = document.createElement(
            'tc-configurator-element'
        ) as TcConfiguratorElement;
        document.body.appendChild(element);
        await element.updateComplete;
    });

    afterEach(() => {
        element.remove();
    });

    it('moves initial focus into the dialog (the close button) once rendered', () => {
        const closeButton = element.shadowRoot!.querySelector(
            '#ui-slide-selector-close'
        );

        expect(element.shadowRoot!.activeElement).toBe(closeButton);
    });

    describe('close button (no duplicate Enter/Space handling)', () => {
        it('has no custom keydown handler left on it - only the native button behavior', () => {
            const closeButton = element.shadowRoot!.querySelector(
                '#ui-slide-selector-close'
            )!;

            // A native <button> already fires 'click' on its own for Enter/Space;
            // dispatching the keydown directly (bypassing that native behavior)
            // must not by itself trigger a close - there must be no leftover
            // custom keydown listener duplicating it.
            const handler = vi.fn();
            element.addEventListener('close-ui', handler);

            closeButton.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'Enter',
                    bubbles: true,
                    cancelable: true,
                })
            );
            closeButton.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: ' ',
                    bubbles: true,
                    cancelable: true,
                })
            );

            expect(handler).not.toHaveBeenCalled();
        });

        it('dispatches close-ui exactly once per click', () => {
            const closeButton = element.shadowRoot!.querySelector(
                '#ui-slide-selector-close'
            ) as HTMLButtonElement;
            const handler = vi.fn();
            element.addEventListener('close-ui', handler);

            closeButton.click();

            expect(handler).toHaveBeenCalledTimes(1);
        });
    });

    describe('focus trap', () => {
        it('wraps Tab from the last focusable element back to the first', () => {
            const applyButton = element.shadowRoot!.querySelector(
                '#applyChange'
            ) as HTMLButtonElement;
            const closeButton = element.shadowRoot!.querySelector(
                '#ui-slide-selector-close'
            );
            applyButton.focus();

            const dialog =
                element.shadowRoot!.querySelector('[role="dialog"]')!;
            const event = new KeyboardEvent('keydown', {
                key: 'Tab',
                bubbles: true,
                cancelable: true,
            });
            dialog.dispatchEvent(event);

            expect(event.defaultPrevented).toBe(true);
            expect(element.shadowRoot!.activeElement).toBe(closeButton);
        });

        it('wraps Shift+Tab from the first focusable element back to the last', () => {
            const closeButton = element.shadowRoot!.querySelector(
                '#ui-slide-selector-close'
            ) as HTMLButtonElement;
            const applyButton =
                element.shadowRoot!.querySelector('#applyChange');
            closeButton.focus();

            const dialog =
                element.shadowRoot!.querySelector('[role="dialog"]')!;
            const event = new KeyboardEvent('keydown', {
                key: 'Tab',
                shiftKey: true,
                bubbles: true,
                cancelable: true,
            });
            dialog.dispatchEvent(event);

            expect(event.defaultPrevented).toBe(true);
            expect(element.shadowRoot!.activeElement).toBe(applyButton);
        });

        it('does not interfere with Tab presses that stay within the dialog', () => {
            const talkControlTab = element.shadowRoot!.querySelector(
                '#talk-control-tab'
            ) as HTMLButtonElement;
            talkControlTab.focus();

            const dialog =
                element.shadowRoot!.querySelector('[role="dialog"]')!;
            const event = new KeyboardEvent('keydown', {
                key: 'Tab',
                bubbles: true,
                cancelable: true,
            });
            dialog.dispatchEvent(event);

            expect(event.defaultPrevented).toBe(false);
        });
    });

    describe('tab switching keeps focus on the selected tab button (issue #131)', () => {
        it('stays on the "Talk Control" tab button after switching away and back to it', async () => {
            const talkControlTab = element.shadowRoot!.querySelector(
                '#talk-control-tab'
            ) as HTMLButtonElement;
            const revealjsTab = element.shadowRoot!.querySelector(
                '#revealjs-tab'
            ) as HTMLButtonElement;

            // Switching away and back remounts the nested
            // <tc-talk-control-element> (conditionally rendered per tab):
            // it must not grab focus for itself and fight with `selectTab`'s
            // own focus() call on the tab button.
            revealjsTab.click();
            await element.updateComplete;
            talkControlTab.click();
            await element.updateComplete;

            expect(element.shadowRoot!.activeElement).toBe(talkControlTab);
        });
    });

    describe('tab buttons are reachable with the Tab key', () => {
        it('uses a roving tabindex: only the selected tab is a tab stop', async () => {
            const tabs = Array.from(
                element.shadowRoot!.querySelectorAll('[role="tab"]')
            ) as HTMLButtonElement[];

            expect(tabs).toHaveLength(3);
            expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);

            tabs[1].click();
            await element.updateComplete;

            expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, 0, -1]);
        });

        it('moves with the arrow keys from the focused tab', async () => {
            const [talkControlTab, presentationTab] = Array.from(
                element.shadowRoot!.querySelectorAll('[role="tab"]')
            ) as HTMLButtonElement[];

            presentationTab.focus();
            presentationTab.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'ArrowLeft',
                    bubbles: true,
                    composed: true,
                })
            );
            await element.updateComplete;

            expect(talkControlTab.getAttribute('aria-selected')).toBe('true');
            expect(element.shadowRoot!.activeElement).toBe(talkControlTab);
        });
    });

    it('is a modal dialog', () => {
        expect(
            element
                .shadowRoot!.querySelector('[role="dialog"]')!
                .getAttribute('aria-modal')
        ).toBe('true');
    });

    describe('tab keyboard model (#67 non-regression)', () => {
        const tabsOf = () =>
            Array.from(
                element.shadowRoot!.querySelectorAll('[role="tab"]')
            ) as HTMLButtonElement[];
        let lastEvent: KeyboardEvent;
        const press = async (tab: HTMLElement, key: string) => {
            tab.focus();
            lastEvent = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
                composed: true,
            });
            tab.dispatchEvent(lastEvent);
            await element.updateComplete;
        };
        const selectedIndex = () =>
            tabsOf().findIndex(
                (tab) => tab.getAttribute('aria-selected') === 'true'
            );

        it.each([
            ['ArrowRight', 1],
            ['ArrowDown', 1],
        ])('%s moves to the next tab, selects and focuses it', async (key) => {
            const tabs = tabsOf();
            await press(tabs[0], key);

            expect(lastEvent.defaultPrevented).toBe(true);
            expect(selectedIndex()).toBe(1);
            expect(element.shadowRoot!.activeElement).toBe(tabs[1]);
        });

        it.each(['ArrowRight', 'ArrowDown'])(
            '%s on the last tab wraps to the first',
            async (key) => {
                const tabs = tabsOf();
                await press(tabs[tabs.length - 1], key);

                expect(selectedIndex()).toBe(0);
            }
        );

        it.each(['ArrowLeft', 'ArrowUp'])(
            '%s on the first tab wraps to the last',
            async (key) => {
                const tabs = tabsOf();
                await press(tabs[0], key);

                expect(selectedIndex()).toBe(tabs.length - 1);
                expect(element.shadowRoot!.activeElement).toBe(
                    tabs[tabs.length - 1]
                );
            }
        );

        it('Home goes to the first tab and End to the last', async () => {
            const tabs = tabsOf();
            await press(tabs[0], 'End');
            expect(selectedIndex()).toBe(tabs.length - 1);

            await press(tabs[tabs.length - 1], 'Home');
            expect(selectedIndex()).toBe(0);
        });

        it('ignores keys that are not navigation keys', async () => {
            const tabs = tabsOf();
            await press(tabs[0], 'a');

            expect(lastEvent.defaultPrevented).toBe(false);
            expect(selectedIndex()).toBe(0);
        });

        it('gives every tab a panel that is a tab stop (tabindex 0) and labelled by its tab', () => {
            const tabs = tabsOf();
            const panels = Array.from(
                element.shadowRoot!.querySelectorAll('[role="tabpanel"]')
            ) as HTMLElement[];

            expect(panels).toHaveLength(tabs.length);
            tabs.forEach((tab, index) => {
                const panel = element.shadowRoot!.getElementById(
                    tab.getAttribute('aria-controls')!
                )!;
                expect(panel).toBe(panels[index]);
                expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
                expect(panel.getAttribute('tabindex')).toBe('0');
            });
        });

        it('keeps the scrolling container out of the tab order (Firefox focuses it otherwise, ahead of the panel)', () => {
            const container =
                element.shadowRoot!.querySelector('.tab-content')!;

            expect(container.getAttribute('tabindex')).toBe('-1');
        });

        it('shows only the panel of the selected tab', async () => {
            const tabs = tabsOf();
            await press(tabs[0], 'ArrowRight');
            const panels = Array.from(
                element.shadowRoot!.querySelectorAll('[role="tabpanel"]')
            ) as HTMLElement[];

            expect(panels.map((panel) => panel.hidden)).toEqual(
                tabs.map((_, index) => index !== 1)
            );
        });
    });

    describe('tabs are driven by one table (#67)', () => {
        it('renders Talk Control, Presentation and RevealJS, in that order', () => {
            const tabs = Array.from(
                element.shadowRoot!.querySelectorAll('[role="tab"]')
            );

            expect(tabs.map((tab) => tab.id)).toEqual([
                'talk-control-tab',
                'presentation-tab',
                'revealjs-tab',
            ]);
            expect(tabs.map((tab) => tab.textContent!.trim())).toEqual([
                'Talk Control',
                'Presentation',
                'RevealJS',
            ]);
        });

        it('mounts the content of the selected tab only', async () => {
            const has = (tag: string) =>
                element.shadowRoot!.querySelector(tag) !== null;

            expect(has('tc-talk-control-element')).toBe(true);
            expect(has('tc-presentation-element')).toBe(false);

            (
                element.shadowRoot!.querySelector(
                    '#presentation-tab'
                ) as HTMLButtonElement
            ).click();
            await element.updateComplete;

            expect(has('tc-presentation-element')).toBe(true);
            expect(has('tc-talk-control-element')).toBe(false);
        });

        it('keeps navigationMode out of the RevealJS tab (it moved to Presentation)', async () => {
            (
                element.shadowRoot!.querySelector(
                    '#revealjs-tab'
                ) as HTMLButtonElement
            ).click();
            await element.updateComplete;
            const revealjs = element.shadowRoot!.querySelector(
                'tc-revealjs-element'
            )!;
            await (revealjs as unknown as { updateComplete: Promise<void> })
                .updateComplete;

            expect(
                revealjs.shadowRoot!.querySelector(
                    'input[name="navigationMode"]'
                )
            ).toBeNull();
        });
    });

    describe('Presentation tab: Apply and Reset (#67)', () => {
        const KEY = () => `tc:reveal-options:${window.location.pathname}`;
        const reload = vi.fn();
        const configure = vi.fn();

        const stored = () => {
            const raw = sessionStorage.getItem(KEY());
            return raw ? JSON.parse(raw) : null;
        };
        const presentation = () =>
            element.shadowRoot!.querySelector(
                'tc-presentation-element'
            ) as HTMLElement & { updateComplete: Promise<boolean> };
        const control = (key: string) =>
            presentation().shadowRoot!.querySelector(
                `#opt-${key}`
            ) as HTMLInputElement & HTMLSelectElement;
        const change = async (key: string, value: string | boolean) => {
            const input = control(key);
            if (typeof value === 'boolean') {
                input.checked = value;
            } else {
                input.value = value;
            }
            input.dispatchEvent(new Event('change', { bubbles: true }));
            await element.updateComplete;
            await presentation().updateComplete;
        };
        const apply = async () => {
            (
                element.shadowRoot!.querySelector(
                    '#applyChange'
                ) as HTMLButtonElement
            ).click();
            await element.updateComplete;
        };

        async function open(
            props: Partial<TcConfiguratorElement> = {}
        ): Promise<void> {
            element.remove();
            element = document.createElement(
                'tc-configurator-element'
            ) as TcConfiguratorElement;
            element.revealBase = { transition: 'none' };
            element.reload = reload;
            element.configureReveal = configure;
            Object.assign(element, props);
            document.body.appendChild(element);
            await element.updateComplete;
            (
                element.shadowRoot!.querySelector(
                    '#presentation-tab'
                ) as HTMLButtonElement
            ).click();
            await element.updateComplete;
            await presentation().updateComplete;
        }

        beforeEach(() => {
            sessionStorage.clear();
            reload.mockClear();
            configure.mockClear();
        });
        afterEach(() => {
            sessionStorage.clear();
            window.history.replaceState({}, '', '/');
        });

        it('writes only the gaps with the code value in the session storage', async () => {
            await open();
            await change('transition', '"zoom"');
            await change('loop', true);
            await change('rtl', false); // same as the reveal default
            await apply();

            expect(stored()).toEqual({
                v: 1,
                values: { transition: 'zoom', loop: true },
            });
        });

        it('applies the changed live options with Reveal.configure() and does not reload', async () => {
            await open();
            await change('transition', '"zoom"');
            await change('loop', true);
            await apply();

            expect(configure).toHaveBeenCalledTimes(1);
            expect(configure).toHaveBeenCalledWith({
                transition: 'zoom',
                loop: true,
            });
            expect(reload).not.toHaveBeenCalled();
        });

        it('closes the configurator once applied without a reload', async () => {
            await open();
            const closed = vi.fn();
            element.addEventListener('close-ui', closed);
            await change('loop', true);
            await apply();

            expect(closed).toHaveBeenCalledTimes(1);
        });

        it('reloads when an option that needs a reload changed, and applies the live ones without a reload', async () => {
            await open();
            await change('showHiddenSlides', true);
            await change('transition', '"zoom"');
            await apply();

            expect(reload).toHaveBeenCalledTimes(1);
            expect(configure).toHaveBeenCalledWith({ transition: 'zoom' });
            expect(stored()?.values).toEqual({
                showHiddenSlides: true,
                transition: 'zoom',
            });
        });

        it('replaces the history entry on reload instead of adding one', async () => {
            const push = vi.spyOn(history, 'pushState');
            const replace = vi.spyOn(history, 'replaceState');
            window.history.replaceState({}, '', '/#/3');
            replace.mockClear();
            await open();
            await change('showHiddenSlides', true);
            await apply();

            expect(reload).toHaveBeenCalledTimes(1);
            expect(push).not.toHaveBeenCalled();
            expect(replace.mock.calls[replace.mock.calls.length - 1][2]).toBe(
                '/#/3'
            );
            push.mockRestore();
            replace.mockRestore();
        });

        it('does nothing when no value changed', async () => {
            await open();
            await apply();

            expect(configure).not.toHaveBeenCalled();
            expect(reload).not.toHaveBeenCalled();
            expect(stored()).toBeNull();
        });

        it('forgets a value brought back to the code value', async () => {
            sessionStorage.setItem(
                KEY(),
                JSON.stringify({ v: 1, values: { transition: 'zoom' } })
            );
            await open();
            expect(control('transition').value).toBe('"zoom"');
            await change('transition', '"none"');
            await apply();

            expect(stored()).toBeNull();
            expect(configure).toHaveBeenCalledWith({ transition: 'none' });
        });

        it('starts from the saved session values', async () => {
            sessionStorage.setItem(
                KEY(),
                JSON.stringify({ v: 1, values: { loop: true } })
            );
            await open();

            expect(control('loop').checked).toBe(true);
            expect(
                presentation().shadowRoot!.querySelector('.changed-count')!
                    .textContent
            ).toMatch(/^\s*1 /);
        });

        it('reloads when the Talk Control tab was touched', async () => {
            await open();
            const tab = element.shadowRoot!.querySelector(
                '#talk-control-tab'
            ) as HTMLButtonElement;
            tab.click();
            await element.updateComplete;
            element
                .shadowRoot!.querySelector('tc-talk-control-element')!
                .dispatchEvent(
                    new CustomEvent('config-changed', {
                        detail: { theme: 'x', i18n: '', type: '' },
                        bubbles: true,
                        composed: true,
                    })
                );
            await apply();

            expect(reload).toHaveBeenCalledTimes(1);
        });

        it('locks the options set by the URL: neither applied nor overwritten', async () => {
            window.history.replaceState({}, '', '/?loop=true');
            sessionStorage.setItem(
                KEY(),
                JSON.stringify({ v: 1, values: { loop: false, rtl: true } })
            );
            await open({
                revealUrlKeys: ['loop'],
                getRevealConfig: () => ({ loop: true }),
            });

            expect(control('loop').disabled).toBe(true);
            expect(control('loop').checked).toBe(true);

            await change('mouseWheel', true);
            await apply();

            expect(configure).toHaveBeenCalledWith({ mouseWheel: true });
            expect(stored()?.values).toEqual({
                loop: false,
                rtl: true,
                mouseWheel: true,
            });
        });

        it.each(['?print-pdf', '?receiver'])(
            'Apply and Reset leave the session entry alone under %s',
            async (search) => {
                sessionStorage.setItem(
                    KEY(),
                    JSON.stringify({ v: 1, values: { loop: true } })
                );
                window.history.replaceState({}, '', `/${search}`);
                await open();
                await apply();
                (
                    presentation().shadowRoot!.querySelector(
                        '#resetSession'
                    ) as HTMLButtonElement
                ).click();

                expect(stored()).toEqual({ v: 1, values: { loop: true } });
            }
        );

        it('blocks Apply on an invalid value: nothing saved, applied or closed, focus on the field', async () => {
            await open();
            const closed = vi.fn();
            element.addEventListener('close-ui', closed);
            await change('loop', true);
            const margin = control('margin');
            margin.value = '5';
            margin.dispatchEvent(new Event('input', { bubbles: true }));
            await element.updateComplete;
            await presentation().updateComplete;
            await apply();
            await presentation().updateComplete;

            expect(configure).not.toHaveBeenCalled();
            expect(reload).not.toHaveBeenCalled();
            expect(closed).not.toHaveBeenCalled();
            expect(stored()).toBeNull();
            expect(presentation().shadowRoot!.activeElement).toBe(
                control('margin')
            );
        });

        it('opens the group of the first invalid field, and goes back to the tab if needed', async () => {
            await open();
            const margin = control('margin');
            margin.value = '5';
            margin.dispatchEvent(new Event('input', { bubbles: true }));
            await element.updateComplete;
            (
                element.shadowRoot!.querySelector(
                    '#revealjs-tab'
                ) as HTMLButtonElement
            ).click();
            await element.updateComplete;
            await apply();
            await element.updateComplete;
            await presentation().updateComplete;

            expect(
                element
                    .shadowRoot!.querySelector('#presentation-tab')!
                    .getAttribute('aria-selected')
            ).toBe('true');
            const group = presentation().shadowRoot!.querySelector(
                'details[data-group="display"]'
            ) as HTMLDetailsElement;
            expect(group.open).toBe(true);
        });

        it('opens the group of EVERY invalid field (not only the first) and focuses the first', async () => {
            await open();
            const typeNumber = async (key: string, value: string) => {
                const input = control(key);
                input.value = value;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                await element.updateComplete;
                await presentation().updateComplete;
            };
            await typeNumber('margin', '5'); // display, collapsed
            await typeNumber('mobileViewDistance', '99'); // advanced, collapsed
            const isOpen = (group: string) =>
                presentation().shadowRoot!.querySelector<HTMLDetailsElement>(
                    `details[data-group="${group}"]`
                )!.open;
            expect(isOpen('display') || isOpen('advanced')).toBe(false);

            await apply();
            await element.updateComplete;
            await presentation().updateComplete;

            expect(isOpen('display')).toBe(true);
            expect(isOpen('advanced')).toBe(true);
            expect(presentation().shadowRoot!.activeElement?.id).toBe(
                'opt-margin'
            );
        });

        it('empties the search before focusing an invalid field, so it is on screen', async () => {
            await open();
            const input = control('margin');
            input.value = '5';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await element.updateComplete;
            await presentation().updateComplete;
            const search = presentation().shadowRoot!.querySelector(
                '#search-options'
            ) as HTMLInputElement;
            search.value = 'wheel';
            search.dispatchEvent(new Event('input', { bubbles: true }));
            await presentation().updateComplete;
            expect(control('margin')).toBeNull();

            await apply();
            await element.updateComplete;
            await presentation().updateComplete;

            expect(search.value).toBe('');
            expect(presentation().shadowRoot!.activeElement?.id).toBe(
                'opt-margin'
            );
        });

        it('a second Apply without reopening does not apply again', async () => {
            await open();
            await change('transition', '"zoom"');
            await apply();
            expect(configure).toHaveBeenCalledTimes(1);

            await apply();
            expect(configure).toHaveBeenCalledTimes(1);
        });

        it('keeps the groups opened or closed when the tab changes', async () => {
            await open();
            const details = () =>
                presentation().shadowRoot!.querySelector(
                    'details[data-group="media"]'
                ) as HTMLDetailsElement;
            details().open = true;
            details().dispatchEvent(new Event('toggle'));
            await element.updateComplete;
            (
                element.shadowRoot!.querySelector(
                    '#talk-control-tab'
                ) as HTMLButtonElement
            ).click();
            await element.updateComplete;
            (
                element.shadowRoot!.querySelector(
                    '#presentation-tab'
                ) as HTMLButtonElement
            ).click();
            await element.updateComplete;
            await presentation().updateComplete;

            expect(details().open).toBe(true);
        });

        it('Reset removes the session entry then reloads', async () => {
            sessionStorage.setItem(
                KEY(),
                JSON.stringify({ v: 1, values: { loop: true } })
            );
            await open();

            (
                presentation().shadowRoot!.querySelector(
                    '#resetSession'
                ) as HTMLButtonElement
            ).click();

            expect(stored()).toBeNull();
            expect(reload).toHaveBeenCalledTimes(1);
        });

        it('uses the language of the deck for the texts', async () => {
            await open({ i18n: 'fr' });

            expect(
                presentation().shadowRoot!.querySelector(
                    'label[for="opt-loop"]'
                )!.textContent
            ).toMatch(/Reboucler/);
        });
    });

    describe('buildConfigurationUrl (issue #67)', () => {
        const build = () =>
            (
                element as unknown as { buildConfigurationUrl(): string }
            ).buildConfigurationUrl();

        afterEach(() => window.history.replaceState({}, '', '/'));

        it('keeps the query parameters the configurator does not own', () => {
            window.history.replaceState(
                {},
                '',
                '/?show-notes=true&transition=fade&receiver&data-theme=old'
            );
            element.theme = 'dark';
            element.i18n = 'fr';
            element.type = '';

            const params = new URLSearchParams(build());

            expect(params.get('show-notes')).toBe('true');
            expect(params.get('transition')).toBe('fade');
            expect(params.has('receiver')).toBe(true);
            expect(params.get('data-theme')).toBe('dark');
            expect(params.get('data-lang')).toBe('fr');
            expect(params.has('data-type')).toBe(false);
        });

        it('drops a configurator parameter that was emptied', () => {
            window.history.replaceState({}, '', '/?data-type=training');
            element.type = '';

            expect(build()).toBe('/');
        });

        it('keeps the hash, so a reload stays on the same slide', () => {
            window.history.replaceState({}, '', '/?data-type=x#/3/1');
            element.type = 'tools';

            expect(build()).toBe('?data-type=tools#/3/1');
        });

        it('keeps the hash when no parameter is left', () => {
            window.history.replaceState({}, '', '/?data-type=x#/3');
            element.type = '';

            expect(build()).toBe('/#/3');
        });
    });
});

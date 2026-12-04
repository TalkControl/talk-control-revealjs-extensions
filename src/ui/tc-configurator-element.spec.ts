/**
 * @vitest-environment jsdom
 */
import './tc-configurator-element';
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
        it('keeps both tab buttons in the tab order, whichever is selected', async () => {
            const tabs = Array.from(
                element.shadowRoot!.querySelectorAll('[role="tab"]')
            ) as HTMLButtonElement[];

            expect(tabs).toHaveLength(2);
            expect(tabs.every((tab) => tab.tabIndex === 0)).toBe(true);

            tabs[1].click();
            await element.updateComplete;

            expect(tabs.every((tab) => tab.tabIndex === 0)).toBe(true);
        });

        it('moves with the arrow keys from the focused tab, not from the selected one', async () => {
            const [talkControlTab, revealjsTab] = Array.from(
                element.shadowRoot!.querySelectorAll('[role="tab"]')
            ) as HTMLButtonElement[];

            // "Talk Control" is selected, but the user tabbed onto "RevealJS"
            // without activating it: ArrowLeft goes to the previous tab.
            revealjsTab.focus();
            revealjsTab.dispatchEvent(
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

            expect(build()).toBe('');
        });
    });
});

/**
 * @vitest-environment jsdom
 */
import { TcShortcutHost, TcUiConfig } from './tc-ui-config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { html, render } from 'lit-html';
import { SlidePath } from '../models';
import { _handle_parameter } from '../utils/helper';
import { getSlidesSelected } from '../utils/storage-service';

vi.mock('lit-html', () => ({
    html: vi.fn((strings, ...values) => ({ strings, values })),
    render: vi.fn(),
}));

vi.mock('../utils/helper', () => ({
    _handle_parameter: vi.fn(),
}));

vi.mock('../utils/storage-service', () => ({
    getSlidesSelected: vi.fn(),
}));

const HTML = `
<!DOCTYPE html>
      <html>
        <body>
          <div class="reveal">
            <div class="slides" data-theme="dark" data-type="presentation" data-lang="fr"></div>
          </div>
        </body>
      </html>
`;

const BASE_URL =
    'http://localhost:3000?data-theme=light&data-type=workshop&data-lang=en';

const fakeReveal = () => ({
    addKeyBinding: vi.fn<TcShortcutHost['addKeyBinding']>(),
});

describe('TcUiConfig', () => {
    let tcUiConfig: TcUiConfig;
    let mockSlides: SlidePath[];

    beforeEach(() => {
        document.body.innerHTML = HTML;
        window.location.href = BASE_URL;

        mockSlides = [
            { path: 'intro/welcome.md' },
            { path: 'chapter1/basics.md' },
            { path: 'conclusion.md' },
        ];

        vi.mocked(getSlidesSelected).mockReturnValue([
            { index: 0, check: true, prefix: '', path: '/' },
            { index: 1, check: false, prefix: '', path: '/' },
        ]);

        vi.mocked(_handle_parameter).mockImplementation(
            (_urlParams, urlKey, _element, _dataKey, defaultValue) => {
                if (urlKey === 'data-theme') return 'light';
                if (urlKey === 'data-type') return 'workshop';
                if (urlKey === 'data-lang') return 'en';
                return defaultValue;
            }
        );

        tcUiConfig = new TcUiConfig(mockSlides, 'fr', 'dark', 'presentation');
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    describe('Constructor and Initialization', () => {
        it('should initialize with correct default state', () => {
            expect(tcUiConfig['state']).toEqual({
                show: false,
                slidesEntries: expect.any(Array),
                theme: 'light', // mocked value for _handle_parameter
                defaultTheme: 'dark',
                type: 'workshop', // mocked value for _handle_parameter
                defaultType: 'presentation',
                language: 'en', // mocked value for _handle_parameter
                defaultLanguage: 'fr',
            });
        });

        it('should call initModes during initialization', () => {
            expect(_handle_parameter).toHaveBeenCalledTimes(3);
            expect(_handle_parameter).toHaveBeenCalledWith(
                expect.any(URLSearchParams),
                'data-theme',
                expect.any(HTMLElement),
                'data-theme',
                ''
            );
        });

        it('should add keyup event listener to document.body', () => {
            const addEventListenerSpy = vi.spyOn(
                document.body,
                'addEventListener'
            );
            new TcUiConfig(mockSlides, 'fr', 'dark', 'presentation');

            expect(addEventListenerSpy).toHaveBeenCalledWith(
                'keyup',
                expect.any(Function)
            );
        });

        it('has no direct keydown listener: the C key goes through reveal (#67)', () => {
            const addEventListenerSpy = vi.spyOn(
                document.body,
                'addEventListener'
            );
            const instance = new TcUiConfig(
                mockSlides,
                'fr',
                'dark',
                'presentation'
            );
            vi.spyOn(instance, 'resetOrCreateUI').mockImplementation(() => {});

            expect(addEventListenerSpy).not.toHaveBeenCalledWith(
                'keydown',
                expect.anything()
            );
            document.body.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'c', bubbles: true })
            );
            expect(instance['state'].show).toBe(false);
        });
    });

    describe('registerShortcut (#67)', () => {
        it('registers C (keyCode 67) with the key label and a description for the help overlay', () => {
            const reveal = fakeReveal();

            tcUiConfig.registerShortcut(reveal);

            expect(reveal.addKeyBinding).toHaveBeenCalledTimes(1);
            expect(reveal.addKeyBinding).toHaveBeenCalledWith(
                {
                    keyCode: 67,
                    key: 'C',
                    description: 'Open the TalkControl configurator',
                },
                expect.any(Function)
            );
        });

        it('opens the UI from the registered callback', () => {
            const reveal = fakeReveal();
            vi.spyOn(tcUiConfig, 'resetOrCreateUI').mockImplementation(
                () => {}
            );
            tcUiConfig.registerShortcut(reveal);
            const callback = reveal.addKeyBinding.mock.calls[0][1] as (
                e: KeyboardEvent
            ) => void;

            callback(new KeyboardEvent('keydown', { key: 'c', keyCode: 67 }));

            expect(tcUiConfig['state'].show).toBe(true);
        });
    });

    describe('slidesToTree', () => {
        it('should convert slides to tree entries correctly', () => {
            const result = tcUiConfig.slidesToTree(mockSlides);

            expect(result).toHaveLength(3);
            expect(result[0]).toEqual({
                prefix: 'intro',
                path: 'welcome.md',
                index: 0,
                check: true,
            });
            expect(result[1]).toEqual({
                prefix: 'chapter1',
                path: 'basics.md',
                index: 1,
                check: false,
            });
            expect(result[2]).toEqual({
                prefix: undefined,
                path: 'conclusion.md',
                index: 2,
                check: true,
            });
        });

        it('should handle slides without prefix', () => {
            const slidesWithoutPrefix: SlidePath[] = [{ path: 'simple.md' }];
            const result = tcUiConfig.slidesToTree(slidesWithoutPrefix);

            expect(result[0]).toEqual({
                prefix: undefined,
                path: 'simple.md',
                index: 0,
                check: true,
            });
        });
    });

    describe('Keyboard Event Handling', () => {
        // What reveal does: one document keydown listener calling the binding.
        let reveal: ReturnType<typeof fakeReveal>;
        let onKeyDown: (e: KeyboardEvent) => void;

        beforeEach(() => {
            reveal = fakeReveal();
            tcUiConfig.registerShortcut(reveal);
            onKeyDown = reveal.addKeyBinding.mock.calls[0][1] as (
                e: KeyboardEvent
            ) => void;
            document.addEventListener('keydown', onKeyDown);
        });

        afterEach(() => {
            document.removeEventListener('keydown', onKeyDown);
        });

        it('should open UI when "c" key is pressed', () => {
            const keyEvent = new KeyboardEvent('keydown', { key: 'c' });
            const resetOrCreateUISpy = vi
                .spyOn(tcUiConfig, 'resetOrCreateUI')
                .mockImplementation(() => {});

            tcUiConfig.openFromShortcut(keyEvent);

            expect(tcUiConfig['state'].show).toBe(true);
            expect(resetOrCreateUISpy).toHaveBeenCalled();
        });

        it('should open UI when "C" key is pressed', () => {
            const keyEvent = new KeyboardEvent('keydown', { key: 'C' });
            const resetOrCreateUISpy = vi
                .spyOn(tcUiConfig, 'resetOrCreateUI')
                .mockImplementation(() => {});

            tcUiConfig.openFromShortcut(keyEvent);

            expect(tcUiConfig['state'].show).toBe(true);
            expect(resetOrCreateUISpy).toHaveBeenCalled();
        });

        it('should not open UI when "c" is pressed with modifier keys', () => {
            for (const modifier of [
                'ctrlKey',
                'shiftKey',
                'metaKey',
                'altKey',
            ]) {
                tcUiConfig.openFromShortcut(
                    new KeyboardEvent('keydown', {
                        key: 'c',
                        [modifier]: true,
                    })
                );
            }

            expect(tcUiConfig['state'].show).toBe(false);
        });

        it('prevents the default of the keydown that opens the UI, so no c is typed into the dialog', () => {
            vi.spyOn(tcUiConfig, 'resetOrCreateUI').mockImplementation(
                () => {}
            );
            const keyEvent = new KeyboardEvent('keydown', {
                key: 'c',
                cancelable: true,
            });

            tcUiConfig.openFromShortcut(keyEvent);

            expect(tcUiConfig['state'].show).toBe(true);
            expect(keyEvent.defaultPrevented).toBe(true);
        });

        it('does not throw when reveal calls the callback with a bare { keyCode } (Reveal.triggerKey)', () => {
            vi.spyOn(tcUiConfig, 'resetOrCreateUI').mockImplementation(
                () => {}
            );
            const callback = reveal.addKeyBinding.mock.calls[0][1] as (
                e: unknown
            ) => void;

            expect(() => callback({ keyCode: 67 })).not.toThrow();
            expect(tcUiConfig['state'].show).toBe(true);
        });

        it('opens once, with no second render, when the callback is called while it is open', () => {
            const render = vi
                .spyOn(tcUiConfig, 'resetOrCreateUI')
                .mockImplementation(() => {});

            tcUiConfig.openFromShortcut(new KeyboardEvent('keydown'));
            tcUiConfig.openFromShortcut(new KeyboardEvent('keydown'));

            expect(render).toHaveBeenCalledTimes(1);
        });

        it('leaves the key alone (no preventDefault) when the UI is already open', () => {
            vi.spyOn(tcUiConfig, 'resetOrCreateUI').mockImplementation(
                () => {}
            );
            tcUiConfig.openFromShortcut(new KeyboardEvent('keydown'));
            const second = new KeyboardEvent('keydown', {
                key: 'c',
                cancelable: true,
            });

            tcUiConfig.openFromShortcut(second);

            expect(second.defaultPrevented).toBe(false);
        });

        it('should not open UI on an auto-repeated "c" keydown', () => {
            tcUiConfig.openFromShortcut(
                new KeyboardEvent('keydown', { key: 'c', repeat: true })
            );

            expect(tcUiConfig['state'].show).toBe(false);
        });

        it('should not open UI on "c" keyup anymore (issue #139)', () => {
            tcUiConfig['_keyUpHandler'](
                new KeyboardEvent('keyup', { key: 'c' })
            );

            expect(tcUiConfig['state'].show).toBe(false);
        });

        it('should not open UI on Ctrl+C / Cmd+C, whichever key is released first (issue #139)', () => {
            const resetOrCreateUISpy = vi
                .spyOn(tcUiConfig, 'resetOrCreateUI')
                .mockImplementation(() => {});

            // Real-world sequence: modifier down, C down (modifier flag
            // set), modifier released first, then C released (flag unset).
            // All of it dispatched through the registered callback.
            for (const modifier of ['ctrlKey', 'metaKey']) {
                document.body.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'c',
                        [modifier]: true,
                        bubbles: true,
                    })
                );
                document.body.dispatchEvent(
                    new KeyboardEvent('keyup', { key: 'c', bubbles: true })
                );
            }

            expect(tcUiConfig['state'].show).toBe(false);
            expect(resetOrCreateUISpy).not.toHaveBeenCalled();
        });

        describe('while typing in an editable element (issue #139)', () => {
            const pressCOn = (element: HTMLElement) => {
                document.body.appendChild(element);
                element.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'c',
                        bubbles: true,
                        composed: true,
                    })
                );
                element.remove();
            };

            it.each(['input', 'textarea', 'select'])(
                'does not open UI from a <%s>',
                (tag) => {
                    pressCOn(document.createElement(tag));
                    expect(tcUiConfig['state'].show).toBe(false);
                }
            );

            it('does not open UI from a contenteditable element', () => {
                const div = document.createElement('div');
                // jsdom does not implement `isContentEditable`.
                Object.defineProperty(div, 'isContentEditable', {
                    value: true,
                });
                pressCOn(div);
                expect(tcUiConfig['state'].show).toBe(false);
            });

            it('does not open UI from an input inside a shadow root', () => {
                const host = document.createElement('div');
                const input = document.createElement('input');
                host.attachShadow({ mode: 'open' }).appendChild(input);
                document.body.appendChild(host);

                input.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'c',
                        bubbles: true,
                        composed: true,
                    })
                );
                host.remove();

                expect(tcUiConfig['state'].show).toBe(false);
            });

            it('still opens UI from a non-editable element', () => {
                vi.spyOn(tcUiConfig, 'resetOrCreateUI').mockImplementation(
                    () => {}
                );
                pressCOn(document.createElement('div'));
                expect(tcUiConfig['state'].show).toBe(true);
            });
        });

        it('should close UI when Escape key is pressed and UI is shown', () => {
            tcUiConfig['state'].show = true;

            const mockElement = document.createElement('div');
            mockElement.id = 'ui-slide-selector';
            document.body.appendChild(mockElement);

            const keyEvent = new KeyboardEvent('keyup', { key: 'Escape' });
            tcUiConfig['_keyUpHandler'](keyEvent);

            expect(tcUiConfig['state'].show).toBe(false);
        });

        it('should not close UI when Escape is pressed but UI is not shown', () => {
            tcUiConfig['state'].show = false;
            const closeUISpy = vi.spyOn(tcUiConfig, 'closeUI');

            const keyEvent = new KeyboardEvent('keyup', { key: 'Escape' });
            tcUiConfig['_keyUpHandler'](keyEvent);

            expect(closeUISpy).not.toHaveBeenCalled();
        });
    });

    describe('UI Management', () => {
        it('should close UI and remove element from DOM', () => {
            const mockElement = document.createElement('div');
            mockElement.id = 'ui-slide-selector';
            document.body.appendChild(mockElement);

            tcUiConfig['state'].show = true;
            tcUiConfig.closeUI();

            expect(tcUiConfig['state'].show).toBe(false);
            expect(document.querySelector('#ui-slide-selector')).toBeNull();
        });

        it('should create new UI element if it does not exist', () => {
            tcUiConfig['state'].show = true;
            const initUISpy = vi
                .spyOn(tcUiConfig, 'initUI')
                .mockImplementation(vi.fn());

            tcUiConfig.resetOrCreateUI();

            const element = document.querySelector('#ui-slide-selector');
            expect(element).toBeTruthy();
            expect(element?.id).toBe('ui-slide-selector');
            expect(initUISpy).toHaveBeenCalledWith(element);
        });

        it('should reuse existing UI element', () => {
            const existingElement = document.createElement('div');
            existingElement.id = 'ui-slide-selector';
            document.body.appendChild(existingElement);

            tcUiConfig['state'].show = true;
            const initUISpy = vi
                .spyOn(tcUiConfig, 'initUI')
                .mockImplementation(vi.fn());

            tcUiConfig.resetOrCreateUI();

            expect(initUISpy).toHaveBeenCalledWith(existingElement);
            expect(
                document.querySelectorAll('#ui-slide-selector')
            ).toHaveLength(1);
        });

        it('should call render with correct template in initUI', () => {
            const mockElement = document.createElement('div');

            tcUiConfig.initUI(mockElement);

            expect(html).toHaveBeenCalled();
            expect(render).toHaveBeenCalledWith(
                expect.any(Object),
                mockElement
            );
        });
    });

    describe('reveal binding (#67)', () => {
        it('gives the configurator the code values, the URL keys and the reveal callbacks', () => {
            const base = { transition: 'none' } as never;
            const getConfig = vi.fn(() => ({}));
            const configure = vi.fn();
            tcUiConfig.setRevealBinding({
                base,
                urlKeys: ['loop'],
                getConfig,
                configure,
            });
            vi.mocked(html).mockClear();

            tcUiConfig.initUI(document.createElement('div'));

            const values = vi.mocked(html).mock.calls[0].slice(1);
            expect(values).toContain(base);
            expect(values).toContainEqual(['loop']);
            expect(values).toContain(getConfig);
            expect(values).toContain(configure);
        });

        it('falls back on empty values until the binding is set', () => {
            vi.mocked(html).mockClear();

            tcUiConfig.initUI(document.createElement('div'));

            const values = vi.mocked(html).mock.calls[0].slice(1);
            expect(values).toContainEqual({});
            expect(values).toContainEqual([]);
        });
    });

    describe('Integration Tests', () => {
        it('should handle complete workflow: open UI with keyboard, then close with escape', () => {
            const openKeyEvent = new KeyboardEvent('keydown', { key: 'c' });
            tcUiConfig.openFromShortcut(openKeyEvent);

            expect(tcUiConfig['state'].show).toBe(true);
            expect(document.querySelector('#ui-slide-selector')).toBeTruthy();

            const closeKeyEvent = new KeyboardEvent('keyup', { key: 'Escape' });
            tcUiConfig['_keyUpHandler'](closeKeyEvent);

            expect(tcUiConfig['state'].show).toBe(false);
            expect(document.querySelector('#ui-slide-selector')).toBeNull();
        });
    });

    describe('Visible trigger button (issue #106)', () => {
        it('creates a keyboard-reachable, labelled trigger button on init', () => {
            const button = document.querySelector(
                '#tc-configurator-trigger'
            ) as HTMLButtonElement;

            expect(button).toBeTruthy();
            expect(button.tagName).toBe('BUTTON');
            expect(button.getAttribute('aria-label')).toMatch(/configurator/i);
            expect(button.hasAttribute('disabled')).toBe(false);
            expect(button.getAttribute('tabindex')).not.toBe('-1');
        });

        it('does not create a second trigger button on a later call', () => {
            tcUiConfig.createTriggerButton();

            expect(
                document.querySelectorAll('#tc-configurator-trigger')
            ).toHaveLength(1);
        });

        it('opens the UI when the trigger button is clicked', () => {
            const openUISpy = vi.spyOn(tcUiConfig, 'openUI');
            const button = document.querySelector(
                '#tc-configurator-trigger'
            ) as HTMLButtonElement;

            button.click();

            expect(openUISpy).toHaveBeenCalled();
            expect(tcUiConfig['state'].show).toBe(true);
        });
    });

    describe('Inert on the rest of the page while open (issue #106)', () => {
        it('makes every sibling of the dialog container inert once opened', () => {
            tcUiConfig.openUI();

            const container = document.querySelector('#ui-slide-selector')!;
            const siblings = Array.from(document.body.children).filter(
                (el) => el !== container
            );

            expect(siblings.length).toBeGreaterThan(0);
            for (const sibling of siblings) {
                expect(sibling.hasAttribute('inert')).toBe(true);
            }
            expect(container.hasAttribute('inert')).toBe(false);
        });

        it('removes inert from every sibling once closed', () => {
            tcUiConfig.openUI();
            tcUiConfig.closeUI();

            const siblings = Array.from(document.body.children);
            for (const sibling of siblings) {
                expect(sibling.hasAttribute('inert')).toBe(false);
            }
        });
    });

    describe('Focus restoration (issue #106)', () => {
        it('restores focus to the element that triggered the opening', () => {
            const button = document.querySelector(
                '#tc-configurator-trigger'
            ) as HTMLButtonElement;
            button.focus();
            expect(document.activeElement).toBe(button);

            // lit-html is mocked in this file, so the configurator never
            // actually renders/moves focus into itself here - that cross-
            // module behavior (tc-configurator-element's own initial-focus
            // handling) is covered by tc-configurator-element.spec.ts. This
            // test only exercises TcUiConfig's own responsibility: capturing
            // what had focus on open, and restoring it on close.
            tcUiConfig.openUI();

            tcUiConfig.closeUI();
            expect(document.activeElement).toBe(button);
        });

        it('does not throw when the triggering element is no longer in the DOM', () => {
            const transientButton = document.createElement('button');
            document.body.appendChild(transientButton);
            transientButton.focus();

            tcUiConfig.openUI();
            transientButton.remove();

            expect(() => tcUiConfig.closeUI()).not.toThrow();
        });
    });
});

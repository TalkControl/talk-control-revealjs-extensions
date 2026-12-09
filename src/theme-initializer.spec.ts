/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TYPE } from './utils/const';
import Reveal from 'reveal.js';
import { TcUiConfig } from './addons/tc-ui-config';
import { ThemeInitializer } from './theme-initializer';
import { postManageMultiplesColumns } from './addons/tc-multiples-cols';
import { render } from 'lit-html';
// Mocks
vi.mock('reveal.js', () => ({
    default: {
        initialize: vi.fn().mockResolvedValue(undefined),
        configure: vi.fn(),
        getQueryHash: vi.fn().mockReturnValue({}),
    },
}));

vi.mock('lit-html', () => ({
    html: (strings: TemplateStringsArray, ...values: unknown[]) => ({
        strings,
        values,
    }),
    render: vi.fn(),
}));

vi.mock('./theme-plugin', () => {
    return {
        default: vi.fn(() => {
            return () => ({
                id: 'talk-control-theme',
                init: vi.fn(),
            });
        }),
        TalkControlTheme: vi.fn().mockImplementation(() => ({
            postprocess: vi.fn(),
        })),
    };
});

vi.mock('./addons/tc-i18n', () => ({
    i18n: vi.fn().mockImplementation(() => []),
}));

vi.mock('./utils/storage-service', () => ({
    getSlidesToUse: vi
        .fn()
        .mockImplementation(() => [
            { path: 'slide1.md' },
            { path: 'slide2.md' },
        ]),
}));

vi.mock('./addons/tc-data-type', () => ({
    getShowType: vi.fn().mockImplementation(() => DEFAULT_TYPE),
}));

vi.mock('./addons/tc-multiples-cols', () => ({
    manageMultiplesColumns: vi.fn(),
    postManageMultiplesColumns: vi.fn(),
}));

vi.mock('./addons/tc-ui-config');

// Get a representation of this mock class
const I18nMocked = vi.mocked(await import('./addons/tc-i18n'));
const ThemeMocked = vi.mocked(await import('./theme-plugin'));

describe('ThemeInitializer', () => {
    let slidesElement: HTMLElement;
    const mockSlides = [{ path: 'slide1.md' }, { path: 'slide2.md' }];
    const mockSlidesFactory = vi.fn();
    mockSlidesFactory.mockReturnValue(mockSlides);
    const mockTcMarkedOptions = {
        knowStyles: ['style1'],
        fontIcons: [],
    };
    const mockTcI18nOptions = {
        defaultLang: 'EN',
        baseMarkdownPath: '/markdown',
    };
    const mockCustomBackgroundOptions = {
        basePath: './',
        mapBackgrounds: () => {
            return {
                'slide-1': 'image.jpg',
            };
        },
    };
    const mockTcThemeOptions = {
        defaultTheme: '',
    };
    const mockOptions = {
        activeCopyClipboard: true,
        slidesFactory: mockSlidesFactory,
        tcMarkedOptions: mockTcMarkedOptions,
        tcI18nOptions: mockTcI18nOptions,
        tcThemeOptions: mockTcThemeOptions,
        tcCustomBackgroundOptions: mockCustomBackgroundOptions,
        defaultSlidesType: 'on-stage',
    };

    beforeEach(() => {
        vi.clearAllMocks();

        // Setup DOM
        document.body.innerHTML = '<div class="slides"></div>';
        slidesElement = document.querySelector('.slides')!;
    });

    describe('init', () => {
        it('should return early if no .slides elements', async () => {
            document.body.innerHTML = '';

            try {
                await ThemeInitializer.init(mockOptions);
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toBe('No slides found');
            }
        });
        it('should return early if no slidesFactory', async () => {
            document.body.innerHTML = '';

            try {
                // Use any here to force giving an incomplete parameters (method ask in javascript)
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                await (ThemeInitializer as any).init({});
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toBe('No slide factory function');
            }
        });

        it('should init Reveal.js with correct default options even if there is just the slide factory', async () => {
            await ThemeInitializer.init({
                slidesFactory: mockSlidesFactory,
            });

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({
                    controls: true,
                    progress: true,
                    history: true,
                    center: false,
                    width: 1920,
                    height: 1080,
                    slideNumber: 'c/t',
                    showSlideNumber: 'speaker',
                    showNotes: false,
                    pdfMaxPagesPerSlide: 1,
                    pdfSeparateFragments: true,
                })
            );
        });
        it('should init Reveal.js with correct default options', async () => {
            await ThemeInitializer.init(mockOptions);

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({
                    controls: true,
                    progress: true,
                    history: true,
                    center: false,
                    width: 1920,
                    height: 1080,
                    slideNumber: 'c/t',
                    showSlideNumber: 'speaker',
                    showNotes: false,
                    pdfMaxPagesPerSlide: 1,
                    pdfSeparateFragments: true,
                })
            );
        });

        it('should call slidesFactory', async () => {
            await ThemeInitializer.init(mockOptions);

            expect(mockSlidesFactory).toHaveBeenCalled();
        });
        it('should call renderer', async () => {
            await ThemeInitializer.init(mockOptions);

            expect(render).toHaveBeenCalledWith(
                expect.anything(),
                slidesElement
            );
        });
        it('should call i18n', async () => {
            await ThemeInitializer.init(mockOptions);

            expect(I18nMocked.i18n).toHaveBeenCalledWith({
                defaultLang: mockTcI18nOptions.defaultLang,
                slides: mockSlides,
                baseMarkdownPath: mockTcI18nOptions.baseMarkdownPath,
            });
        });

        it('registers the C shortcut with reveal once Reveal.initialize() has resolved, never before (#67)', async () => {
            let resolveInit!: () => void;
            vi.mocked(Reveal.initialize).mockReturnValueOnce(
                new Promise((resolve) => {
                    resolveInit = () => resolve(undefined as never);
                })
            );

            const initPromise = ThemeInitializer.init(mockOptions);
            await vi.waitFor(() =>
                expect(Reveal.initialize).toHaveBeenCalled()
            );
            const uiConfig = vi.mocked(TcUiConfig).mock.instances[0];
            expect(uiConfig.registerShortcut).not.toHaveBeenCalled();

            resolveInit();
            await initPromise;

            expect(uiConfig.registerShortcut).toHaveBeenCalledTimes(1);
            expect(uiConfig.registerShortcut).toHaveBeenCalledWith(Reveal);
        });

        it('should call multiple columns', async () => {
            await ThemeInitializer.init(mockOptions);

            expect(postManageMultiplesColumns).toHaveBeenCalled();
        });

        it('should await ensureLoaded of every configured icon pack before initializing Reveal', async () => {
            let resolveEnsureLoaded!: () => void;
            const ensureLoaded = vi.fn().mockReturnValue(
                new Promise<void>((resolve) => {
                    resolveEnsureLoaded = resolve;
                })
            );

            const initPromise = ThemeInitializer.init({
                ...mockOptions,
                tcMarkedOptions: {
                    ...mockTcMarkedOptions,
                    fontIcons: [
                        {
                            keyword: 'feather',
                            copyKeyword: 'copy',
                            htmlAttribute: 'data-feather',
                            ensureLoaded,
                        },
                    ],
                },
            });

            // Flush the earlier awaited steps (i18n, slidesRenderer…) so
            // execution actually reaches the ensureLoaded call, without
            // resolving it yet.
            await vi.waitFor(() => expect(ensureLoaded).toHaveBeenCalled());
            // Reveal.initialize must not run before ensureLoaded resolves.
            expect(Reveal.initialize).not.toHaveBeenCalled();

            resolveEnsureLoaded();
            await initPromise;

            expect(Reveal.initialize).toHaveBeenCalled();
        });

        it('should not fail when a configured icon pack has no ensureLoaded', async () => {
            await ThemeInitializer.init({
                ...mockOptions,
                tcMarkedOptions: {
                    ...mockTcMarkedOptions,
                    fontIcons: [
                        {
                            keyword: 'fa',
                            copyKeyword: 'fa-copy',
                            htmlAttribute: 'class',
                        },
                    ],
                },
            });

            expect(Reveal.initialize).toHaveBeenCalled();
        });
        it('should call Plugin with correct params', async () => {
            await ThemeInitializer.init(mockOptions);

            expect(ThemeMocked.default).toHaveBeenCalledWith({
                activeCopyClipboard: mockOptions.activeCopyClipboard,
                tcCustomBackgroundOptions: mockCustomBackgroundOptions,
                tcThemeOptions: mockTcThemeOptions,
                tcMarkedOptions: mockTcMarkedOptions,
                defaultSlidesType: mockOptions.defaultSlidesType,
            });
        });

        it('should call Plugin with correct params and empty values', async () => {
            const mockOptionsWithEmptyValues = {
                slidesFactory: mockSlidesFactory,
                tcMarkedOptions: mockTcMarkedOptions,
                tcI18nOptions: mockTcI18nOptions,
                tcThemeOptions: mockTcThemeOptions,
                tcCustomBackgroundOptions: mockCustomBackgroundOptions,
            };
            await ThemeInitializer.init(mockOptionsWithEmptyValues);

            expect(ThemeMocked.default).toHaveBeenCalledWith({
                activeCopyClipboard: true,
                tcCustomBackgroundOptions: mockCustomBackgroundOptions,
                tcThemeOptions: mockTcThemeOptions,
                tcMarkedOptions: mockTcMarkedOptions,
                defaultSlidesType: undefined,
            });
        });
    });

    describe('revealOptions', () => {
        it('passes the TC default transition to initialize and never calls configure afterwards', async () => {
            await ThemeInitializer.init(mockOptions);

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({ transition: 'none' })
            );
            expect(Reveal.configure).not.toHaveBeenCalled();
        });

        it('forwards any reveal option given in revealOptions', async () => {
            await ThemeInitializer.init({
                ...mockOptions,
                revealOptions: {
                    loop: true,
                    transition: 'fade',
                    width: 1280,
                    keyboard: { 80: 'prev' },
                },
            });

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({
                    loop: true,
                    transition: 'fade',
                    width: 1280,
                    height: 1080,
                    keyboard: { 80: 'prev' },
                })
            );
        });

        it('lets data-* attributes win over revealOptions', async () => {
            slidesElement.dataset.pdfMaxPagesPerSlide = '3';

            await ThemeInitializer.init({
                ...mockOptions,
                revealOptions: { pdfMaxPagesPerSlide: 7 },
            });

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({ pdfMaxPagesPerSlide: 3 })
            );
        });

        it('keeps revealOptions when no data-* attribute is set', async () => {
            await ThemeInitializer.init({
                ...mockOptions,
                revealOptions: { pdfMaxPagesPerSlide: 7, showNotes: true },
            });

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({
                    pdfMaxPagesPerSlide: 7,
                    showNotes: true,
                })
            );
        });

        it('lets the session layer win over data-* and revealOptions', async () => {
            sessionStorage.setItem(
                `tc:reveal-options:${window.location.pathname}`,
                JSON.stringify({ v: 1, values: { transition: 'zoom' } })
            );

            await ThemeInitializer.init({
                ...mockOptions,
                revealOptions: { transition: 'fade' },
            });

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({ transition: 'zoom' })
            );
            sessionStorage.clear();
        });

        it('never takes plugins from revealOptions: TC plugins first, then init plugins', async () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            const userPlugin = () => ({ id: 'user' });
            const ignored = () => ({ id: 'ignored' });

            await ThemeInitializer.init({
                ...mockOptions,
                plugins: [userPlugin],
                revealOptions: { plugins: [ignored] },
            });

            const { plugins } = vi.mocked(Reveal.initialize).mock.calls[0][0]!;
            expect(plugins).toContain(userPlugin);
            expect(plugins).not.toContain(ignored);
            expect(plugins![plugins!.length - 1]).toBe(userPlugin);
        });

        it('warns when the consumer sets keyboard: false', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            await ThemeInitializer.init({
                ...mockOptions,
                revealOptions: { keyboard: false },
            });

            expect(warn).toHaveBeenCalledWith(
                expect.stringContaining('keyboard')
            );
        });
    });

    describe('PDF Configuration', () => {
        it('should configure shownotes from URL', async () => {
            // Simuler un paramètre URL
            const searchParams = new URLSearchParams(
                '?show-notes=separate-page'
            );
            vi.spyOn(window, 'location', 'get').mockReturnValue({
                ...window.location,
                search: searchParams.toString(),
            });

            await ThemeInitializer.init(mockOptions);

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({
                    showNotes: 'separate-page',
                })
            );
        });

        it('should configure pdfMaxPagesPerSlides from data attributes', async () => {
            slidesElement.dataset.pdfMaxPagesPerSlide = '3';

            await ThemeInitializer.init(mockOptions);

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({
                    pdfMaxPagesPerSlide: 3,
                })
            );
        });

        it('should configure pdfSeperateFragments from data attributes', async () => {
            slidesElement.dataset.pdfDontSeparateFragments = '';

            await ThemeInitializer.init(mockOptions);

            expect(Reveal.initialize).toHaveBeenCalledWith(
                expect.objectContaining({
                    pdfSeparateFragments: false,
                })
            );
        });
    });
});

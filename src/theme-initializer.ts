import { DEFAULT_LANGUAGE, DEFAULT_THEME, DEFAULT_TYPE } from './utils/const';
import {
    RevealOptions,
    resolveRevealOptions,
    revealUrlKeys,
} from './addons/tc-reveal-options';
import {
    RevealTalkControlMarkdownPlugin,
    TalkControlMarkedOptions,
} from './marked/tc-marked-plugin';
import { RootPart, html, render } from 'lit-html';
import { TcI18nConfig, i18n } from './addons/tc-i18n';

import Reveal from 'reveal.js';
import RevealHighlight from 'reveal.js/plugin/highlight';
import RevealNotes from 'reveal.js/plugin/notes';
import type { RevealPluginFactory } from 'reveal.js';
import RevealTalkControlThemePlugin from './theme-plugin';
import RevealZoom from 'reveal.js/plugin/zoom';

import { SlidePath } from './models';
import { TcCustomBackgroundOptions } from './addons/tc-custom-background';
import { TcThemeOptions } from './addons/tc-theme';
import { TcUiConfig } from './addons/tc-ui-config';
import { getShowType } from './addons/tc-data-type';
import { getSlidesToUse } from './utils/storage-service';
import { loadRevealOptions } from './utils/reveal-options-storage';
import { postManageMultiplesColumns } from './addons/tc-multiples-cols';

/**
 * Default values to let undefined in options and simplify the usage
 */

const DEFAULT_CUSTOM_BACKGROUND: TcCustomBackgroundOptions = {
    basePath: './',
    mapBackgrounds: () => {
        return {};
    },
};

const DEFAULT_MARKED_OPTIONS: TalkControlMarkedOptions = {};

const DEFAULT_I18N_OPTIONS: TcI18nConfig = {
    baseMarkdownPath: 'markdown',
};

const DEFAULT_THEME_OPTIONS = {};

/**
 *
 */
export interface ThemeInitializerOptions {
    slidesFactory: (showType?: string) => SlidePath[]; // Function to retrieve the slides informations
    activeCopyClipboard?: boolean; // Default applied is true
    tcMarkedOptions?: TalkControlMarkedOptions; // Deal with the font icons
    tcI18nOptions?: TcI18nConfig; // Deal with the i18n options
    tcCustomBackgroundOptions?: TcCustomBackgroundOptions; // Deal with the custom background options
    tcThemeOptions?: TcThemeOptions; // Deal with the theme options
    slidesRenderer?: (element: HTMLElement, slides: SlidePath[]) => RootPart; // Function to render the slides defautl use litHTML
    defaultSlidesType?: string; // Default applied is "on-stage"
    plugins?: RevealPluginFactory[]; // Additionnal RevealJS plugin to add (will be add at the end of the process)
    /**
     * Any reveal.js option. Precedence, weakest first: TalkControl defaults,
     * this object, `data-*` attributes (`show-notes`, `pdf-*`), the options
     * saved in the session storage, then the URL query string.
     * `plugins` is ignored here (use the `plugins` option above).
     */
    revealOptions?: RevealOptions;
}

export const ThemeInitializer = {
    /**
     * @param {() => Array.<string>} slidesFactory
     */
    async init({
        activeCopyClipboard = true,
        slidesFactory,
        tcMarkedOptions = DEFAULT_MARKED_OPTIONS,
        tcI18nOptions = DEFAULT_I18N_OPTIONS,
        tcCustomBackgroundOptions = DEFAULT_CUSTOM_BACKGROUND,
        tcThemeOptions = DEFAULT_THEME_OPTIONS,
        defaultSlidesType,
        slidesRenderer = defaultSlideRenderer,
        plugins = [],
        revealOptions = {},
    }: ThemeInitializerOptions) {
        if (!slidesFactory) {
            throw new Error('No slide factory function');
        }

        const importSlideElement: HTMLElement | null =
            document.querySelector('.slides');
        if (importSlideElement == null) throw new Error('No slides found');

        // Retrieve the data type parameter to apply to a subset of slides
        const showType = getShowType(defaultSlidesType);

        // Retrieve the slide path list
        const slides = slidesFactory(showType);

        // Init the uiConfig
        const uiConfig = new TcUiConfig(
            slides,
            tcI18nOptions.defaultLang ?? DEFAULT_LANGUAGE,
            tcThemeOptions.defaultTheme ?? DEFAULT_THEME,
            defaultSlidesType ?? DEFAULT_TYPE
        );

        // Check if we use a subset store in the session storage
        const slidesToUse = getSlidesToUse(slides);

        const { baseMarkdownPath, defaultLang } = tcI18nOptions;
        const slideI18n = await i18n({
            slides: slidesToUse,
            baseMarkdownPath,
            defaultLang,
        });

        // Generate all the DOM code corresponding to slides
        await slidesRenderer(importSlideElement, slideI18n);

        // Notes aren't shown by default
        const dataLayer = checkPdfConfiguration(importSlideElement);

        const talkControlMarkedPlugin = new RevealTalkControlMarkdownPlugin(
            tcMarkedOptions
        );

        // Let every configured icon pack finish its one-time async load (eg.
        // a lazy-loaded library) before Reveal starts rendering the first
        // slide, so there's no flash of un-replaced icon placeholders. A
        // pack without `ensureLoaded` (ie. not lazy-loaded) is a no-op here.
        await Promise.all(
            (tcMarkedOptions.fontIcons ?? []).map((fontIconPack) =>
                fontIconPack.ensureLoaded?.()
            )
        );

        const pluginsToApply = [
            talkControlMarkedPlugin.getPlugin(), // We don't use RevealMarkdown because we have to add custom marked extensions
            RevealTalkControlThemePlugin({
                activeCopyClipboard,
                tcCustomBackgroundOptions,
                tcMarkedOptions,
                tcThemeOptions,
                defaultSlidesType,
            }),
            RevealZoom,
            RevealNotes,
            RevealHighlight,
        ];

        if (plugins && plugins.length > 0) {
            pluginsToApply.push(...plugins);
        }

        // The URL (last layer) is applied by Reveal.initialize() itself:
        // never apply the session layer with Reveal.configure() afterwards.
        const urlKeys = revealUrlKeys(window.location.search);
        const { merged, base } = resolveRevealOptions({
            revealOptions,
            dataLayer,
            session: loadRevealOptions(),
            urlKeys,
        });
        uiConfig.setRevealBinding({
            base,
            urlKeys,
            getConfig: () => Reveal.getConfig(),
            configure: (options) => Reveal.configure(options),
        });

        // Init the Reveal Engine
        return Reveal.initialize({
            ...merged,
            plugins: pluginsToApply,
        }).then(() => {
            // `Reveal.addKeyBinding` does not exist before `initialize()`
            // (the singleton is a shell until then): measured, it throws.
            uiConfig.registerShortcut(Reveal);
            postManageMultiplesColumns();
            return;
        });
    },
};

/**
 * Render the html
 */
function defaultSlideRenderer(
    element: HTMLElement,
    slides: SlidePath[]
): RootPart {
    const slidesToRender = slides;

    return render(
        html`
            ${slidesToRender.map(
                (slide) => html`
                    <section
                        data-markdown="./markdown/${slide.path}"
                        data-separator="##==##"
                        data-separator-vertical="##--##"
                        data-separator-notes="^Notes:"></section>
                `
            )}
        `,
        element
    );
}

type CheckPdfConfigurationResult = Pick<
    RevealOptions,
    'showNotes' | 'pdfMaxPagesPerSlide' | 'pdfSeparateFragments'
>;

/**
 * Check the pdf configuration to apply it. Only the values actually set
 * (URL or `data-*`) are returned, so that they win over `revealOptions`;
 * the TalkControl defaults live in `TC_REVEAL_DEFAULTS`.
 * @param {HTMLElement} importSlideElement
 * @returns the configuration variables set by the page
 */
function checkPdfConfiguration(
    importSlideElement: HTMLElement
): CheckPdfConfigurationResult {
    const urlParams = new URLSearchParams(window.location.search);

    const result: CheckPdfConfigurationResult = {};

    // Notes aren't shown by default (TC_REVEAL_DEFAULTS)
    // eg. <div class="slides" data-show-notes="any other value" /> => false
    if (urlParams.has('show-notes')) {
        const urlValue = urlParams.get('show-notes');
        importSlideElement.dataset.showNotes = urlValue ?? 'true';
    }
    if (importSlideElement.dataset.showNotes !== undefined) {
        if (importSlideElement.dataset.showNotes == 'separate-page') {
            // eg. <div class="slides" data-show-notes="separate-page"/>
            // TODO: remove this cast when this cast when this PR will be merged
            // https://github.com/DefinitelyTyped/DefinitelyTyped/pull/70587
            result.showNotes = 'separate-page' as unknown as boolean;
        } else {
            // eg. <div class="slides" data-show-notes/>
            result.showNotes = importSlideElement.dataset.showNotes == '';
        }
    }

    // eg. <div class="slides" data-pdf-max-pages-per-slide="<number>"/>
    if (urlParams.has('pdf-max-pages-per-slide')) {
        const urlValue = urlParams.get('pdf-max-pages-per-slide');
        importSlideElement.dataset.pdfMaxPagesPerSlide = `${urlValue ? +urlValue : 0}`;
    }
    if (importSlideElement.dataset.pdfMaxPagesPerSlide != null) {
        result.pdfMaxPagesPerSlide =
            +importSlideElement.dataset.pdfMaxPagesPerSlide;
    }

    // Fragments are separated by default (TC_REVEAL_DEFAULTS)
    if (urlParams.has('pdf-dont-separate-fragments')) {
        importSlideElement.dataset.pdfDontSeparateFragments = 'true';
    }
    if (importSlideElement.dataset.pdfDontSeparateFragments == '') {
        // eg. <div class="slides" data-pdf-dont-separate-fragments/>
        result.pdfSeparateFragments = false;
    }

    return result;
}

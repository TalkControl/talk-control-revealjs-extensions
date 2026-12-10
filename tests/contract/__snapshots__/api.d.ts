import { CSSResult } from 'lit';
import { LitElement } from 'lit';
import { default as Reveal } from 'reveal.js';
import { RevealApi } from 'reveal.js';
import { RevealConfig } from 'reveal.js';
import { RevealPlugin } from 'reveal.js';
import { RevealPluginFactory } from 'reveal.js';
import { RootPart } from 'lit-html';
import { TemplateResult } from 'lit-html';
import { TemplateResult as TemplateResult_2 } from 'lit';

export declare function featherIconPack(): MarkedTcIconsOptions;

export declare function fontAwesomeIconPack(): MarkedTcIconsOptions;

/**
 * Since CSS makes use of data-* attributes, we need to persist URL parameters there, giving
 * them priority over anything that would already be there.
 * @param {*} urlParams = new URLSearchParams(window.location.search)
 * @param {*} queryParam  = Search parameter (theme, type, data-lang)
 * @param {*} slidesElement = the html Elements corresponding to the slides
 * @param {*} htmlParam  = the data-* attribute to set (data-theme-slides, data-type-show, data-lang)
 * @param {*} defaultValue the default value of the attribute
 * @returns
 */
export declare function _handle_parameter(urlParams: URLSearchParams, queryParam: string, slidesElement: HTMLElement, htmlParam: string, defaultValue: string): string;

/**
 * Dynamically imports the ES module at the given vendor-relative path
 * (Mermaid's ESM build, #92). Cached per resolved URL: a second concurrent
 * call for the same URL returns the same promise/module namespace. A
 * rejected import is wrapped in {@link TcVendorLoadError} and removed from
 * the cache so a later call can retry.
 */
export declare function loadVendorModule<T = unknown>(path: string): Promise<T>;

/**
 * Injects `<link rel="stylesheet">` for the given vendor-relative path and
 * resolves once it has loaded.
 *
 * Deduplicated per resolved URL: two concurrent calls for the same asset
 * share one `<link>` and one promise. Does not re-inject if a stylesheet
 * with that exact URL is already present in the DOM (e.g. a consumer that
 * added its own). A failed load removes the cache entry, so a later call
 * can retry.
 */
export declare function loadVendorStylesheet(path: string): Promise<void>;

declare interface MarkedTcIconsOptions {
    /**
     * Copy icon Keyword to identify the copy icon
     */
    copyKeyword: string;
    /**
     * Keyword to identify the icon to use
     */
    keyword: string;
    /**
     * true if we have to se the keyword in final tag (default false)
     */
    includesKeyword?: boolean;
    /**
     * set the html attribute to use for the main tag
     */
    htmlAttribute: string;
    /**
     * true if the value of icon (draw to use) should be in the innerHTML of the tag (default false)
     */
    iconInTag?: boolean;
    /**
     * function that could be called to init the icons after the parsing
     * @returns
     */
    initFunction?: () => void;
    /**
     * Optional one-time async load step for a pack whose underlying library
     * is lazy-loaded (e.g. a dynamic `import()`, a vendored stylesheet/module
     * via `tc-vendor-loader`). When present, `ThemeInitializer.init` awaits
     * it, for every configured pack, before `Reveal.initialize` - so the
     * library is ready before the first Markdown render/`ready` event calls
     * `initFunction`. Must never reject: a failed load should resolve
     * anyway (after logging), so a missing pack never blocks slide
     * rendering. Safe to call more than once - implementations are expected
     * to cache their own load promise.
     * @returns a promise that never rejects
     */
    ensureLoaded?: () => Promise<void>;
}

declare interface MarkedTcQrCodeOptions {
    /**
     * Default alt text used for every QR code that doesn't set its own
     * `tc-qrcode-alt="..."` override. Use the `{{text}}` placeholder for the
     * encoded text.
     *
     * Can be a single string (applied regardless of language), or a map keyed by
     * the `data-lang` language code (same convention as the `tc-i18n` addon, eg.
     * `EN`/`FR`) to localize the message according to the current slide language.
     *
     * When omitted, the legacy English message
     * ("qrcode with base64 information, original text is: ...") is used unchanged.
     */
    defaultAlt?: string | Record<string, string>;
}

export declare function materialSymbolsIconPack(options?: MaterialSymbolsPackOptions): MarkedTcIconsOptions;

export declare interface MaterialSymbolsPackOptions {
    /**
     * Families to load. Defaults to all three. Unknown values are ignored
     * with a warning; an empty (or fully invalid) list falls back to the
     * default.
     */
    variants?: MaterialSymbolsVariant[];
}

export declare type MaterialSymbolsVariant = 'outlined' | 'rounded' | 'sharp';

/**
 * @deprecated Use `RevealPluginFactory` (native reveal.js 6 type) instead.
 * Kept as an alias for consumers of the former `PluginFunction` type.
 */
export declare type PluginFunction = RevealPluginFactory;

/**
 * Resolves a vendor-relative path (e.g. `'fonts/font-awesome/css/all.min.css'`)
 * against the vendor folder, always next to the library's own module.
 *
 * Throws synchronously for a path that escapes the vendor folder (`..`
 * segment) or that is already absolute (root-relative or a full URL): such a
 * path is a programming error in a pack's `load()`, not something a consumer
 * should silently get away with.
 */
export declare function resolveVendorUrl(path: string): URL;

export { Reveal }

export { RevealApi }

export { RevealConfig }

declare interface RevealConfig_2 {
    /** Chosen in the "Presentation" tab; only changes which shortcuts are listed. */
    navigationMode?: unknown;
}

export declare interface RevealMarkdownPlugin {
    id: string;
    readonly marked: TcMarkedEngine | null;
    init(reveal: RevealApi): void | Promise<void>;
    processSlides(): void;
    convertSlides(): void;
    slidify(): void;
}

/** Local alias: the public name of the reveal.js options type. */
export declare type RevealOptions = RevealConfig;

export { RevealPlugin }

export { RevealPluginFactory }

export declare interface SlidePath {
    path: string;
}

export declare interface SlideTreeEntry {
    prefix: string;
    path: string;
    index: number;
    check: boolean;
}

declare type TabId = (typeof TABS)[number]['id'];

/**
 * The tabs of the dialog. One table drives the markup, the keyboard (arrows,
 * Home, End, roving tabindex) and the typing of the selected tab.
 */
declare const TABS: readonly [{
    readonly id: "talk-control";
    readonly label: "Talk Control";
    readonly render: (host: TcConfiguratorElement) => TemplateResult_2;
}, {
    readonly id: "presentation";
    readonly label: "Presentation";
    readonly render: (host: TcConfiguratorElement) => TemplateResult_2;
}, {
    readonly id: "revealjs";
    readonly label: "RevealJS";
    readonly render: (host: TcConfiguratorElement) => TemplateResult_2;
}];

declare interface TalkControlMarkedOptions {
    fontIcons?: MarkedTcIconsOptions[];
    knowStyles?: string[];
    qrcode?: MarkedTcQrCodeOptions;
    admonitionOptions?: TcAdmonitionOptions;
    mermaid?: TcMermaidOptions;
}

/**
 * TalkControl defaults for reveal. One single object, used by `init` and
 * (later) by the "back to the code value" action of the UI.
 */
export declare const TC_REVEAL_DEFAULTS: Readonly<RevealOptions>;

/**
 * Options for the admonition marked extension (see `src/marked/marked-tc-admonition.ts`).
 */
export declare interface TcAdmonitionOptions {
    /**
     * Opt-in accessibility enhancement (disabled by default to keep the default
     * markup unchanged for backward compatibility).
     *
     * Today, an admonition's type (e.g. "Note", "Warning") is only conveyed through
     * decorative CSS (`content: '📝 Note'` in `admonition.scss`): it isn't translated,
     * it's read inconsistently (or not at all) by screen readers, and when it is read
     * the emoji is announced literally.
     *
     * When enabled, the type is additionally exposed as real, visually-hidden text in
     * the DOM — translated according to the slides' current `data-lang` (built-in
     * `EN`/`FR`, plus any language supplied via `labels`) — and the admonition
     * paragraph is given `role="note"`. To avoid announcing the type twice, the
     * decorative CSS content is hidden whenever this option is active (see the
     * `.tc-admonition-a11y` modifier in `admonition.scss`).
     */
    accessibleTypeLabel?: boolean;
    /**
     * Translated type labels for languages beyond the built-in `EN`/`FR`, keyed by
     * the same `data-lang` value the deck already uses (see `tc-i18n`), then by
     * admonition type (`note`, `warning`, ... or a custom `tc-admonition-type`).
     * Only used when `accessibleTypeLabel` is enabled. A language entry here is
     * merged with (and takes priority over) a built-in `EN`/`FR` translation for
     * the same key, so this can also be used to override a single built-in label.
     *
     * @example
     * ```javascript
     * labels: {
     *     ES: { note: 'Nota', warning: 'Advertencia' },
     * }
     * ```
     */
    labels?: Record<string, Record<string, string>>;
}

export declare class TcConfiguratorElement extends LitElement {
    static shadowRootOptions: {
        delegatesFocus: boolean;
        clonable?: boolean;
        customElementRegistry?: CustomElementRegistry | null;
        mode: ShadowRootMode;
        serializable?: boolean;
        slotAssignment?: SlotAssignmentMode;
    };
    slides: SlideTreeEntry[];
    theme: string;
    defaultTheme: string;
    type: string;
    defaultType: string;
    i18n: string;
    defaultI18n: string;
    /** Layers 1 to 3 of the reveal options: what the code gives, without the session. */
    revealBase: RevealOptions;
    /** Names of the query parameters of the URL: they lock the matching options. */
    revealUrlKeys: readonly string[];
    /** The live reveal configuration, to show the value a locked option has. */
    getRevealConfig: () => RevealOptions;
    /** Applies options to the running deck (`Reveal.configure`). */
    configureReveal: (options: RevealOptions) => void;
    /** Reloads the page; replaceable so tests do not navigate. */
    reload: () => void;
    private selectedTab;
    private isApplying;
    /** Session values saved when the dialog opened, then after each Apply. */
    private savedSession;
    /** One value per editable reveal option, as shown in the form. */
    private revealValues;
    /** Groups of the Presentation tab shown open, kept when the tab is left. */
    private openGroups;
    /** Talk Control tab edited: theme, language, type or slides need a reload. */
    private talkControlTouched;
    protected willUpdate(changed: Map<PropertyKey, unknown>): void;
    private get lockedKeys();
    render(): TemplateResult_2<1>;
    renderTalkControlTab(): TemplateResult_2;
    renderPresentationTab(): TemplateResult_2;
    renderRevealjsTab(): TemplateResult_2;
    selectTab(tab: TabId): void;
    private handleTabKeydown;
    /**
     * Focus trap: keeps Tab / Shift+Tab navigation inside the dialog so it
     * never escapes to the rest of the page, including across the shadow
     * roots of the nested `tc-talk-control-element` / `tc-revealjs-element`.
     */
    private handleDialogKeydown;
    firstUpdated(): void;
    /**
     * Moves initial focus into the dialog when it opens, so keyboard users
     * land inside the focus trap rather than on whatever was focused (or
     * the document body) before it appeared.
     */
    private focusFirstElement;
    private onConfigChanged;
    private onGroupToggled;
    /**
     * Brings the invalid fields of the Presentation tab into view: opens the
     * group of every one of them (not only the first), clears the search, and
     * focuses the first in reading order.
     */
    private focusFirstInvalid;
    private markTalkControlTouched;
    private onOptionChanged;
    /**
     * Reset: forget what this session changed, then reload so the page starts
     * again from what the code gives.
     */
    private resetSession;
    /**
     * Apply: saves the gaps with the code value in the session storage,
     * applies the changed `live` options with `Reveal.configure()`, and only
     * reloads when an option that needs it changed, or the Talk Control tab
     * was edited (theme, language, type, slides).
     */
    applyConfiguration(): void;
    private buildConfigurationUrl;
    closeUI(): void;
    static styles: CSSResult;
}

declare interface TcCustomBackgroundMap {
    [key: string]: string;
}

declare interface TcCustomBackgroundOptions {
    basePath: string;
    mapBackgrounds: (theme?: string) => TcCustomBackgroundMap;
}

declare interface TcI18nConfig {
    baseMarkdownPath: string;
    defaultLang?: string;
}

/**
 * Minimal contract of the marked engine embedded by the reveal.js markdown
 * plugin. Declared locally so that the public types do not depend on a
 * particular `marked` version.
 */
export declare interface TcMarkedEngine {
    use(...extensions: unknown[]): unknown;
    parse(src: string): string | Promise<string>;
}

export declare interface TcMermaidOptions {
    /**
     * Passed as is to `mermaid.initialize()`, over the TalkControl defaults
     * (`startOnLoad: false`, `securityLevel: 'strict'`, the theme and the
     * font of the deck). See https://mermaid.js.org/config/schema-docs/config.html
     */
    config?: Record<string, unknown>;
    /**
     * Maps a `data-theme` of the deck to a Mermaid theme. Default:
     * `{ dark: 'dark' }`, any other `data-theme` gives `'default'`.
     */
    themes?: Record<string, string>;
}

export declare class TcRevealjsElement extends LitElement {
    revealOptions: RevealConfig_2;
    private shortcuts;
    private editMode;
    static styles: CSSResult;
    protected firstUpdated(): void;
    protected updated(changedProperties: Map<string | number | symbol, unknown>): void;
    private updateShortcuts;
    private handleShortcutChange;
    render(): TemplateResult<1>;
    renderFooterEdit(): TemplateResult<1>;
}

export declare class TcTalkControlElement extends LitElement {
    static shadowRootOptions: {
        delegatesFocus: boolean;
        clonable?: boolean;
        customElementRegistry?: CustomElementRegistry | null;
        mode: ShadowRootMode;
        serializable?: boolean;
        slotAssignment?: SlotAssignmentMode;
    };
    slides: SlideTreeEntry[];
    theme: string;
    defaultTheme: string;
    type: string;
    defaultType: string;
    i18n: string;
    defaultI18n: string;
    private validationErrors;
    private isDirty;
    render(): TemplateResult<1>;
    private onSlideSelected;
    private onThemeInput;
    private onLanguageInput;
    private onTypeInput;
    private onFormInput;
    private onFormChange;
    private markAsDirty;
    private emitConfigChange;
    /**
     * Validation du thème
     */
    private validateTheme;
    /**
     * Validation de la langue
     */
    private validateLanguage;
    /**
     * Validation du type
     */
    private validateType;
    /**
     * Validation complète du formulaire
     */
    private validateForm;
    /**
     * Vérifier si le formulaire est valide
     */
    private isFormValid;
    /**
     * Définir une erreur de validation
     */
    private setValidationError;
    /**
     * Effacer une erreur de validation
     */
    private clearValidationError;
    /**
     * Gestion générale des erreurs
     */
    private handleError;
    /**
     * Méthode publique pour réinitialiser le formulaire
     */
    resetForm(): void;
    /**
     * Méthode publique pour valider le formulaire
     */
    validate(): boolean;
    /**
     * Méthode publique pour obtenir la configuration actuelle
     */
    getConfiguration(): {
        theme: string;
        i18n: string;
        type: string;
        slides: SlideTreeEntry[];
        isValid: boolean;
        isDirty: boolean;
    };
    static styles: CSSResult;
}

declare interface TcThemeOptions {
    defaultTheme?: string;
}

/**
 * The tree checkbox element
 *
 * @csspart button - The button
 */
export declare class TcTreeSlidesElement extends LitElement {
    slides: SlideTreeEntry[];
    private treeArray;
    render(): TemplateResult<1>;
    /**
     *
     * @param {*} key the prefix of the tree. Key could be a path if no prefix
     * @param {*} value the array of path under the prefix. Value could be null if no prefix.
     * @returns the render litHTML Method
     */
    renderTreeElement(key: string | SlideTreeEntry, value?: SlideTreeEntry[] | undefined): TemplateResult<1>;
    /**
     * Method that render a leaf of the tree
     * @param {*} slide : a slide element with path, index, check, prefix
     * @returns the render method
     */
    renderLiElement(slide: SlideTreeEntry): TemplateResult<1>;
    /**
     * Handler method that deals with the checkbox of the prefix.
     * This method will update the state and the session storage and reset the UI
     * @param {*} event : click event
     * @param {*} prefix : the prefix of the slides (to update the state of children slides)
     */
    checkPrefix(event: InputEvent, prefix: string): void;
    /**
     * Handler method that deals with the checkbox of a slide.
     * This method will update the state and the session storage and reset the UI
     * @param {*} event : click event
     * @param {*} index : the index of the slide in the state
     */
    checkSlide(event: InputEvent, index: number): void;
    /**
     *
     * Utilities methods
     */
    fireSlidesSelected(): void;
    /**
     * Method to recalculate the slides
     */
    recalculateSlides(): void;
    /**
     * Transform the slides array to a tree structure to render it
     * it will only allow a one level tree depth.
     *
     * All the path with no prefix will be in the first element of the array
     * @returns the tree structure of slides in an array
     */
    createTreeFromSlides(slidesEntries: SlideTreeEntry[]): (SlideTreeEntry[] | [string, SlideTreeEntry[]])[];
    static styles: CSSResult;
}

/**
 * Error raised when a vendored asset (stylesheet or module) fails to load.
 * Callers (`ThemeInitializer.init`, the async icon pack wrappers) are
 * expected to catch it, log it, and keep going without the asset: a missing
 * icon pack must never prevent the slides from rendering.
 */
export declare class TcVendorLoadError extends Error {
    readonly url: string;
    readonly kind: VendorAssetKind;
    readonly cause?: unknown;
    constructor(url: string, kind: VendorAssetKind, cause?: unknown);
}

export declare const ThemeInitializer: {
    /**
     * @param {() => Array.<string>} slidesFactory
     */
    init({ activeCopyClipboard, slidesFactory, tcMarkedOptions, tcI18nOptions, tcCustomBackgroundOptions, tcThemeOptions, defaultSlidesType, slidesRenderer, plugins, revealOptions, }: ThemeInitializerOptions): Promise<void>;
};

/**
 *
 */
export declare interface ThemeInitializerOptions {
    slidesFactory: (showType?: string) => SlidePath[];
    activeCopyClipboard?: boolean;
    tcMarkedOptions?: TalkControlMarkedOptions;
    tcI18nOptions?: TcI18nConfig;
    tcCustomBackgroundOptions?: TcCustomBackgroundOptions;
    tcThemeOptions?: TcThemeOptions;
    slidesRenderer?: (element: HTMLElement, slides: SlidePath[]) => RootPart;
    defaultSlidesType?: string;
    plugins?: RevealPluginFactory[];
    /**
     * Any reveal.js option. Precedence, weakest first: TalkControl defaults,
     * this object, `data-*` attributes (`show-notes`, `pdf-*`), the options
     * saved in the session storage, then the URL query string.
     * `plugins` is ignored here (use the `plugins` option above).
     */
    revealOptions?: RevealOptions;
}

/**
 * Loader for assets vendored into `dist/vendor/` (icon packs fonts/CSS,
 * Mermaid's ESM build, …). Every icon pack and #92 (Mermaid) share this
 * single mechanism instead of each inventing its own `<link>` injection or
 * dynamic `import()`.
 *
 * The vendor folder is always resolved next to the library's own module
 * (`new URL('./vendor/', import.meta.url)`) — see `docs/vendor.md` for the
 * consumer-facing contract and `scripts/copy-vendor.ts` for how
 * `dist/vendor/` is populated at build time.
 */
declare type VendorAssetKind = 'stylesheet' | 'script' | 'module';

/**
 * Waits for the given CSS font-face specs (e.g.
 * `'900 1em "Font Awesome 6 Free"'`) to finish loading via
 * `document.fonts.load`, up to `timeoutMs`. Used after
 * {@link loadVendorStylesheet} to avoid a flash of missing icons before the
 * first Markdown render.
 *
 * Never rejects: a font that fails to load, or isn't loaded within the
 * timeout, is simply not waited for any further — the slides still render,
 * possibly without that icon/font.
 */
export declare function waitForFonts(specs: string[], timeoutMs?: number): Promise<void>;

export { }


declare global {
    interface HTMLElementTagNameMap {
        'tc-configurator-element': TcConfiguratorElement;
    }
}


declare global {
    interface HTMLElementTagNameMap {
        'tc-presentation-element': TcPresentationElement;
    }
}


declare global {
    interface HTMLElementTagNameMap {
        'tc-revealjs-element': TcRevealjsElement;
    }
}


declare global {
    interface HTMLElementTagNameMap {
        'tc-talk-control-element': TcTalkControlElement;
    }
}


declare global {
    interface HTMLElementTagNameMap {
        'tc-tree-slides-element': TcTreeSlidesElement;
    }
}

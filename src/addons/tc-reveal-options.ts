import { EDITABLE_REVEAL_KEYS, RevealOptions } from './tc-reveal-options-meta';

export type { RevealOptions } from './tc-reveal-options-meta';

/** Where the effective value of an option comes from. */
export type RevealOptionSource =
    'default' | 'code' | 'data' | 'session' | 'url';

/**
 * TalkControl defaults for reveal. One single object, used by `init` and
 * (later) by the "back to the code value" action of the UI.
 */
export const TC_REVEAL_DEFAULTS: Readonly<RevealOptions> = Object.freeze({
    controls: true,
    progress: true,
    history: true,
    center: false,
    width: 1920,
    height: 1080,
    slideNumber: 'c/t',
    showSlideNumber: 'speaker',
    transition: 'none',
    showNotes: false,
    pdfMaxPagesPerSlide: 1,
    pdfSeparateFragments: true,
} satisfies RevealOptions);

export interface ResolveRevealOptionsInput {
    /** Layer 1, defaults to {@link TC_REVEAL_DEFAULTS}. */
    defaults?: RevealOptions;
    /** Layer 2: `revealOptions` given to `ThemeInitializer.init`. */
    revealOptions?: RevealOptions;
    /** Layer 3: values set through `data-*` attributes on `.slides`. */
    dataLayer?: RevealOptions;
    /** Layer 4: values saved in the session storage. */
    session?: RevealOptions;
    /** Print and speaker views must not read the session. */
    ignoreSession?: boolean;
    /** Keys present in the query string: reveal applies them itself. */
    urlKeys?: readonly string[];
}

export interface ResolvedRevealOptions {
    /** Layers 1 to 4, to give to `Reveal.initialize()` (layer 5, the URL, is applied by reveal). */
    merged: RevealOptions;
    /** Layers 1 to 3: the "code value" the UI can go back to. */
    base: RevealOptions;
    sources: Partial<Record<keyof RevealOptions, RevealOptionSource>>;
}

/**
 * Precedence, weakest first: TalkControl defaults, `revealOptions`, `data-*`,
 * session storage, then the URL (applied natively by `Reveal.initialize`,
 * never through `Reveal.configure()` afterwards).
 */
export function resolveRevealOptions({
    defaults = TC_REVEAL_DEFAULTS,
    revealOptions = {},
    dataLayer = {},
    session = {},
    ignoreSession = false,
    urlKeys = [],
}: ResolveRevealOptionsInput): ResolvedRevealOptions {
    const code = sanitizeRevealOptions(revealOptions);

    const sessionLayer: RevealOptions = {};
    if (!ignoreSession) {
        for (const [key, value] of Object.entries(session)) {
            if (EDITABLE_REVEAL_KEYS.has(key)) {
                (sessionLayer as Record<string, unknown>)[key] = value;
            }
        }
    }

    const base: RevealOptions = { ...defaults, ...code, ...dataLayer };
    const merged: RevealOptions = { ...base, ...sessionLayer };

    const sources: ResolvedRevealOptions['sources'] = {};
    const mark = (layer: object, source: RevealOptionSource) => {
        for (const key of Object.keys(layer)) {
            sources[key as keyof RevealOptions] = source;
        }
    };
    mark(defaults, 'default');
    mark(code, 'code');
    mark(dataLayer, 'data');
    mark(sessionLayer, 'session');
    for (const key of urlKeys) {
        sources[key as keyof RevealOptions] = 'url';
    }

    return { merged, base, sources };
}

/**
 * Strips what `revealOptions` must not carry (`plugins`, merged explicitly by
 * `init`) and warns about a keyboard the consumer switched off.
 */
function sanitizeRevealOptions(revealOptions: RevealOptions): RevealOptions {
    const { plugins, ...rest } = revealOptions;
    if (plugins !== undefined) {
        console.warn(
            '[TalkControl] `revealOptions.plugins` is ignored: pass your plugins through the `plugins` option of `ThemeInitializer.init`, they are added after the TalkControl ones.'
        );
    }
    if (rest.keyboard === false) {
        console.warn(
            '[TalkControl] `revealOptions.keyboard` is false: every reveal keyboard shortcut is off, including `C` that opens the configurator. The gear button still opens it.'
        );
    }
    return rest;
}

/**
 * Names of the query parameters reveal applies itself. Reveal only reads
 * `key=value` (a bare `?transition` does nothing), so only those lock an option.
 */
export function revealUrlKeys(search: string): string[] {
    return [...search.matchAll(/([A-Z0-9]+?)=([\w.%-]*)/gi)].map(
        (match) => match[1]
    );
}

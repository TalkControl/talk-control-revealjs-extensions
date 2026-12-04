import type { RevealConfig } from 'reveal.js';

/** Local alias: the public name of the reveal.js options type. */
export type RevealOptions = RevealConfig;

export type RevealOptionGroup =
    | 'navigation'
    | 'transitions'
    | 'display'
    | 'controls'
    | 'fragments'
    | 'media'
    | 'advanced';

type OptionValue = string | number | boolean | null;

/**
 * Describes one reveal option that the user may edit at runtime. The table
 * only lists what is editable: every other reveal option is still accepted
 * by `revealOptions`, it just has no entry here (and is therefore never
 * read from, nor written to, the session storage).
 *
 * `apply` is conservative: `live` means reading `Reveal.configure()` shows
 * the option is re-read on the fly, `reload` means doubt or init-only.
 * Neither verdict is proven by an end-to-end test yet (see the spike in #67).
 */
export interface RevealOptionMeta {
    key: keyof RevealOptions;
    type: 'boolean' | 'number' | 'string' | 'tristate';
    control: 'switch' | 'select' | 'number';
    /** Allowed values of a select; `number | false` options also list them. */
    values?: readonly OptionValue[];
    min?: number;
    max?: number;
    step?: number;
    /** For `number | false` options (eg. autoSlide): `false` is also valid. */
    allowFalse?: boolean;
    /** For `number | null` options (eg. defaultTiming): `null` is also valid. */
    allowNull?: boolean;
    group: RevealOptionGroup;
    apply: 'live' | 'reload';
    /** Option or value only available from this reveal version. */
    since?: '6.0';
}

const TRANSITIONS = ['none', 'fade', 'slide', 'convex', 'concave', 'zoom'];

const bool = (
    key: keyof RevealOptions,
    group: RevealOptionGroup,
    apply: 'live' | 'reload' = 'live',
    since?: '6.0'
): RevealOptionMeta => ({
    key,
    type: 'boolean',
    control: 'switch',
    group,
    apply,
    ...(since ? { since } : {}),
});

const num = (
    key: keyof RevealOptions,
    group: RevealOptionGroup,
    bounds: Pick<RevealOptionMeta, 'min' | 'max' | 'step'>,
    extra: Pick<RevealOptionMeta, 'allowFalse' | 'allowNull'> = {},
    apply: 'live' | 'reload' = 'live'
): RevealOptionMeta => ({
    key,
    type: 'number',
    control: 'number',
    group,
    apply,
    ...bounds,
    ...extra,
});

const select = (
    key: keyof RevealOptions,
    group: RevealOptionGroup,
    values: readonly OptionValue[],
    type: RevealOptionMeta['type'] = 'string'
): RevealOptionMeta => ({
    key,
    type,
    control: 'select',
    values,
    group,
    apply: 'live',
});

export const REVEAL_OPTIONS_META: readonly RevealOptionMeta[] = [
    // Navigation (11)
    select('navigationMode', 'navigation', ['default', 'linear', 'grid']),
    bool('loop', 'navigation'),
    bool('rtl', 'navigation'),
    bool('mouseWheel', 'navigation'),
    bool('touch', 'navigation'),
    bool('overview', 'navigation'),
    bool('help', 'navigation'),
    bool('pause', 'navigation'),
    num('autoSlide', 'navigation', { min: 0, step: 100 }, { allowFalse: true }),
    bool('autoSlideStoppable', 'navigation'),
    num(
        'defaultTiming',
        'navigation',
        { min: 0, step: 1 },
        { allowNull: true }
    ),

    // Transitions (7)
    select('transition', 'transitions', TRANSITIONS),
    select('transitionSpeed', 'transitions', ['default', 'fast', 'slow']),
    select('backgroundTransition', 'transitions', TRANSITIONS),
    bool('autoAnimate', 'transitions'),
    select('autoAnimateEasing', 'transitions', [
        'ease',
        'linear',
        'ease-in',
        'ease-out',
        'ease-in-out',
    ]),
    num('autoAnimateDuration', 'transitions', { min: 0, max: 10, step: 0.1 }),
    bool('autoAnimateUnmatched', 'transitions'),

    // Display (12). width and height are doubtful (CSS variables, layout of
    // the backgrounds and of the markdown): reload until proven live.
    num('width', 'display', { min: 1, step: 1 }, {}, 'reload'),
    num('height', 'display', { min: 1, step: 1 }, {}, 'reload'),
    num('margin', 'display', { min: 0, max: 1, step: 0.01 }),
    num('minScale', 'display', { min: 0.01, max: 10, step: 0.1 }),
    num('maxScale', 'display', { min: 0.01, max: 10, step: 0.1 }),
    bool('center', 'display'),
    bool('progress', 'display'),
    select(
        'slideNumber',
        'display',
        [false, true, 'h.v', 'h/v', 'c', 'c/t'],
        'string'
    ),
    select('showSlideNumber', 'display', ['all', 'print', 'speaker']),
    bool('hideInactiveCursor', 'display'),
    num('hideCursorTime', 'display', { min: 0, step: 100 }),
    bool('showHiddenSlides', 'display', 'reload'),

    // Advanced (2)
    num('viewDistance', 'advanced', { min: 0, max: 20, step: 1 }),
    num('mobileViewDistance', 'advanced', { min: 0, max: 20, step: 1 }),

    // Controls (4)
    select('controls', 'controls', [true, false, 'speaker'], 'string'),
    bool('controlsTutorial', 'controls'),
    select('controlsLayout', 'controls', ['bottom-right', 'edges']),
    select('controlsBackArrows', 'controls', ['faded', 'hidden', 'visible']),

    // Fragments (2)
    bool('fragments', 'fragments'),
    bool('fragmentInURL', 'fragments'),

    // Media (3 + preventIframeAutoFocus, reveal 6)
    select('autoPlayMedia', 'media', [null, true, false], 'tristate'),
    select('preloadIframes', 'media', [null, true, false], 'tristate'),
    bool('previewLinks', 'media'),
    bool('preventIframeAutoFocus', 'media', 'live', '6.0'),
];

/** Keys the session layer is allowed to carry. */
export const EDITABLE_REVEAL_KEYS: ReadonlySet<string> = new Set(
    REVEAL_OPTIONS_META.map((meta) => meta.key as string)
);

/**
 * Checks a raw value (eg. read back from the session storage) against the
 * table. Keys that are not in the table are never valid.
 */
export function isValidRevealOptionValue(key: string, value: unknown): boolean {
    const meta = REVEAL_OPTIONS_META.find((m) => m.key === key);
    if (!meta) return false;

    if (meta.control === 'select') {
        return meta.values!.includes(value as OptionValue);
    }
    if (meta.control === 'switch') {
        return typeof value === 'boolean';
    }
    if (value === false) return meta.allowFalse === true;
    if (value === null) return meta.allowNull === true;
    if (typeof value !== 'number' || !Number.isFinite(value)) return false;
    if (meta.min !== undefined && value < meta.min) return false;
    if (meta.max !== undefined && value > meta.max) return false;
    return true;
}

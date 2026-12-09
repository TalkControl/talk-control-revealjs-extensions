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
 * `apply` is proven, not assumed: `live` means `Reveal.configure()` makes the
 * change visible without a reload (`e2e/reveal-options-live.spec.ts` checks
 * an observable effect for each one), `reload` means it needs a new page.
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
    /** Whole numbers only. */
    integer?: boolean;
    /** For `number | false` options (eg. autoSlide): `false` is also valid. */
    allowFalse?: boolean;
    /** For `number | null` options (eg. defaultTiming): `null` is also valid. */
    allowNull?: boolean;
    group: RevealOptionGroup;
    apply: 'live' | 'reload';
    /**
     * Value reveal uses when nothing sets the option (reveal 6.0.2). The UI
     * needs it to tell "same as the code" from "changed" when the code does
     * not set the option; a TalkControl default or `revealOptions` wins.
     */
    default: OptionValue;
    /** Option or value only available from this reveal version. */
    since?: '6.0';
}

const TRANSITIONS = ['none', 'fade', 'slide', 'convex', 'concave', 'zoom'];

const bool = (
    key: keyof RevealOptions,
    group: RevealOptionGroup,
    defaultValue: boolean,
    apply: 'live' | 'reload' = 'live',
    since?: '6.0'
): RevealOptionMeta => ({
    key,
    type: 'boolean',
    control: 'switch',
    group,
    apply,
    default: defaultValue,
    ...(since ? { since } : {}),
});

const num = (
    key: keyof RevealOptions,
    group: RevealOptionGroup,
    defaultValue: number | null,
    bounds: Pick<RevealOptionMeta, 'min' | 'max' | 'step' | 'integer'>,
    extra: Pick<RevealOptionMeta, 'allowFalse' | 'allowNull'> = {},
    apply: 'live' | 'reload' = 'live'
): RevealOptionMeta => ({
    key,
    type: 'number',
    control: 'number',
    group,
    apply,
    default: defaultValue,
    ...bounds,
    ...extra,
});

const select = (
    key: keyof RevealOptions,
    group: RevealOptionGroup,
    values: readonly OptionValue[],
    defaultValue: OptionValue,
    type: RevealOptionMeta['type'] = 'string',
    apply: 'live' | 'reload' = 'live'
): RevealOptionMeta => ({
    key,
    type,
    control: 'select',
    values,
    group,
    apply,
    default: defaultValue,
});

export const REVEAL_OPTIONS_META: readonly RevealOptionMeta[] = [
    // Navigation (11)
    select(
        'navigationMode',
        'navigation',
        ['default', 'linear', 'grid'],
        'default'
    ),
    bool('loop', 'navigation', false),
    bool('rtl', 'navigation', false),
    bool('mouseWheel', 'navigation', false),
    bool('touch', 'navigation', true),
    bool('overview', 'navigation', true),
    bool('help', 'navigation', true),
    bool('pause', 'navigation', true),
    num(
        'autoSlide',
        'navigation',
        0,
        { min: 0, step: 100, integer: true },
        { allowFalse: true }
    ),
    bool('autoSlideStoppable', 'navigation', true),
    num(
        'defaultTiming',
        'navigation',
        null,
        { min: 0, step: 1, integer: true },
        { allowNull: true }
    ),

    // Transitions (7)
    select('transition', 'transitions', TRANSITIONS, 'slide'),
    select(
        'transitionSpeed',
        'transitions',
        ['default', 'fast', 'slow'],
        'default'
    ),
    select('backgroundTransition', 'transitions', TRANSITIONS, 'fade'),
    bool('autoAnimate', 'transitions', true),
    select(
        'autoAnimateEasing',
        'transitions',
        ['ease', 'linear', 'ease-in', 'ease-out', 'ease-in-out'],
        'ease'
    ),
    num('autoAnimateDuration', 'transitions', 1, {
        min: 0,
        max: 10,
        step: 0.1,
    }),
    bool('autoAnimateUnmatched', 'transitions', true),

    // Display (10). `width` and `height` are not editable: the TalkControl
    // theme is tuned for 1920x1080, they stay a code-only setting.
    // `showHiddenSlides` needs a reload: reveal removes the hidden slides from
    // the DOM once, at start-up (measured by e2e/reveal-options-live.spec.ts).
    num('margin', 'display', 0.04, { min: 0, max: 1, step: 0.01 }),
    num('minScale', 'display', 0.2, { min: 0.01, max: 10, step: 0.1 }),
    num('maxScale', 'display', 2, { min: 0.01, max: 10, step: 0.1 }),
    bool('center', 'display', true),
    bool('progress', 'display', true),
    select(
        'slideNumber',
        'display',
        [false, true, 'h.v', 'h/v', 'c', 'c/t'],
        false,
        'string'
    ),
    select('showSlideNumber', 'display', ['all', 'print', 'speaker'], 'all'),
    bool('hideInactiveCursor', 'display', true),
    num('hideCursorTime', 'display', 5000, {
        min: 0,
        step: 100,
        integer: true,
    }),
    bool('showHiddenSlides', 'display', false, 'reload'),

    // Advanced (2)
    num('viewDistance', 'advanced', 3, {
        min: 0,
        max: 20,
        step: 1,
        integer: true,
    }),
    num('mobileViewDistance', 'advanced', 2, {
        min: 0,
        max: 20,
        step: 1,
        integer: true,
    }),

    // Controls (4)
    select('controls', 'controls', [true, false, 'speaker'], true, 'string'),
    bool('controlsTutorial', 'controls', true),
    select(
        'controlsLayout',
        'controls',
        ['bottom-right', 'edges'],
        'bottom-right'
    ),
    select(
        'controlsBackArrows',
        'controls',
        ['faded', 'hidden', 'visible'],
        'faded'
    ),

    // Fragments (2)
    bool('fragments', 'fragments', true),
    bool('fragmentInURL', 'fragments', true),

    // Media (3 + preventIframeAutoFocus, reveal 6)
    select('autoPlayMedia', 'media', [null, true, false], null, 'tristate'),
    select('preloadIframes', 'media', [null, true, false], null, 'tristate'),
    bool('previewLinks', 'media', false),
    bool('preventIframeAutoFocus', 'media', false, 'live', '6.0'),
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
    if (meta.integer && !Number.isInteger(value)) return false;
    if (meta.min !== undefined && value < meta.min) return false;
    if (meta.max !== undefined && value > meta.max) return false;
    return true;
}

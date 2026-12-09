import { REVEAL_OPTIONS_META, RevealOptions } from './tc-reveal-options-meta';

type Values = Record<string, unknown>;

const metaOf = (key: string) => REVEAL_OPTIONS_META.find((m) => m.key === key);

/**
 * The value the page gives an option without the session layer: TalkControl
 * defaults, `revealOptions` and `data-*` (`base`), else the reveal default.
 */
export function codeValue(base: RevealOptions, key: string): unknown {
    if (key in base) return (base as Values)[key];
    return metaOf(key)?.default;
}

/**
 * Whether two values of an option mean the same. `autoSlide` is the one
 * option where `0` and `false` are the same thing (no automatic advance), and
 * the form gives `false` when its field is emptied.
 */
export function sameOptionValue(key: string, a: unknown, b: unknown): boolean {
    if (key === 'autoSlide') {
        const off = (v: unknown) => v === 0 || v === false;
        if (off(a) && off(b)) return true;
    }
    return a === b;
}

/**
 * The one definition of "modified": the value differs from the code value.
 * The counter, the badge, the revert button and the session storage all use it.
 */
export function isModified(
    base: RevealOptions,
    value: unknown,
    key: string
): boolean {
    return !sameOptionValue(key, value, codeValue(base, key));
}

/** The value in force once the session layer is on top of the code. */
export function effectiveValue(
    base: RevealOptions,
    saved: RevealOptions,
    key: string
): unknown {
    return key in saved ? (saved as Values)[key] : codeValue(base, key);
}

export interface RevealApplyInput {
    /** Layers 1 to 3 (see `resolveRevealOptions`). */
    base: RevealOptions;
    /** The session layer currently saved. */
    saved: RevealOptions;
    /** The values of the form, one per editable option. */
    next: Values;
    /** Options set by the URL: the UI neither applies nor overwrites them. */
    lockedKeys: ReadonlySet<string>;
    /** Whether changing this option needs a new page (default: from the table). */
    needsReload?: (key: string) => boolean;
}

export interface RevealApplyPlan {
    /** What to save: only the gaps with the code value. */
    session: RevealOptions;
    /** What `Reveal.configure()` must receive: the changed `live` options. */
    live: RevealOptions;
    /** A changed option only takes effect after a reload. */
    reload: boolean;
}

/**
 * Computes what "Apply" does. Only the editable, unlocked options present in
 * `next` are looked at; a locked option keeps whatever the session holds.
 */
export function planRevealApply({
    base,
    saved,
    next,
    lockedKeys,
    needsReload = (key) => metaOf(key)?.apply === 'reload',
}: RevealApplyInput): RevealApplyPlan {
    const session: Values = {};
    const live: Values = {};
    let reload = false;

    for (const { key } of REVEAL_OPTIONS_META) {
        if (lockedKeys.has(key)) {
            if (key in saved) session[key] = (saved as Values)[key];
            continue;
        }
        if (!(key in next)) continue;

        const value = next[key];
        if (isModified(base, value, key)) session[key] = value;
        if (!sameOptionValue(key, value, effectiveValue(base, saved, key))) {
            if (needsReload(key)) reload = true;
            else live[key] = value;
        }
    }

    return {
        session: session as RevealOptions,
        live: live as RevealOptions,
        reload,
    };
}

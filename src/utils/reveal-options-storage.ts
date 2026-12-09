import {
    RevealOptions,
    isValidRevealOptionValue,
} from '../addons/tc-reveal-options-meta';

const STORAGE_VERSION = 1;

/** One entry per deck: the pathname keeps two decks of one origin apart. */
export function revealOptionsStorageKey(): string {
    return `tc:reveal-options:${window.location.pathname}`;
}

/**
 * The speaker (`receiver`) and print views must neither read nor write the
 * options chosen in the presenter's window.
 */
export function isSessionLayerDisabled(): boolean {
    const params = new URLSearchParams(window.location.search);
    return params.has('receiver') || params.has('print-pdf');
}

/**
 * Reads the saved options. Never throws: blocked storage, malformed JSON,
 * an unknown version or an invalid value all fall back to "nothing saved".
 */
export function loadRevealOptions(): RevealOptions {
    if (isSessionLayerDisabled()) return {};
    try {
        const raw = sessionStorage.getItem(revealOptionsStorageKey());
        if (!raw) return {};
        const parsed = JSON.parse(raw) as {
            v?: number;
            values?: Record<string, unknown>;
        };
        if (
            parsed?.v !== STORAGE_VERSION ||
            typeof parsed.values !== 'object'
        ) {
            return {};
        }
        const result: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(parsed.values ?? {})) {
            if (isValidRevealOptionValue(key, value)) result[key] = value;
        }
        return result as RevealOptions;
    } catch {
        return {};
    }
}

/**
 * Saves only what differs from `base` (the value the code gives). A no-op in
 * the speaker and print views, and when the storage is unavailable.
 */
export function saveRevealOptions(
    values: RevealOptions,
    base: RevealOptions
): void {
    if (isSessionLayerDisabled()) return;
    const diff: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(values)) {
        if (
            isValidRevealOptionValue(key, value) &&
            value !== (base as Record<string, unknown>)[key]
        ) {
            diff[key] = value;
        }
    }
    try {
        sessionStorage.setItem(
            revealOptionsStorageKey(),
            JSON.stringify({ v: STORAGE_VERSION, values: diff })
        );
    } catch {
        // Storage blocked or full: the options just won't survive a reload.
    }
}

export function clearRevealOptions(): void {
    if (isSessionLayerDisabled()) return;
    try {
        sessionStorage.removeItem(revealOptionsStorageKey());
    } catch {
        // Nothing to clear when the storage is unavailable.
    }
}

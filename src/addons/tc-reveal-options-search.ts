import { REVEAL_OPTIONS_META } from './tc-reveal-options-meta';
import { REVEAL_OPTION_TEXTS } from './tc-reveal-options-texts';

/** Lower case, no accents, no surrounding spaces: what two spellings share. */
export function normalizeSearch(text: string): string {
    return text
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .trim();
}

/** The searchable text of an option: its key, and its label and description in every language. */
const HAYSTACKS = new Map<string, string>(
    REVEAL_OPTIONS_META.map(({ key }) => {
        const texts = Object.values(REVEAL_OPTION_TEXTS).map(
            (dictionary) => dictionary[key as string]
        );
        const parts = [
            key as string,
            ...texts.flatMap((t) => (t ? [t.label, t.description] : [])),
        ];
        return [key as string, normalizeSearch(parts.join('\n'))];
    })
);

/**
 * The keys of the options that match `query`, in table order. Every word of
 * the query must appear (in any order) in the key, the label or the
 * description, whatever the language of the deck: someone looking for
 * "reboucler" on an English deck still finds `loop`.
 */
export function matchingKeys(query: string): string[] {
    const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
    return REVEAL_OPTIONS_META.map((meta) => meta.key as string).filter((key) =>
        words.every((word) => HAYSTACKS.get(key)!.includes(word))
    );
}

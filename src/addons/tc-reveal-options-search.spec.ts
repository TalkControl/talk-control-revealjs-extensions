import { describe, expect, it } from 'vitest';
import { matchingKeys, normalizeSearch } from './tc-reveal-options-search';
import { REVEAL_OPTIONS_META } from './tc-reveal-options-meta';

describe('normalizeSearch', () => {
    it('ignores case, accents and surrounding spaces', () => {
        expect(normalizeSearch('  Défilement ÉCRAN ')).toBe('defilement ecran');
    });
});

describe('matchingKeys', () => {
    const all = REVEAL_OPTIONS_META.map((m) => m.key as string);

    it('keeps every option for an empty or blank query', () => {
        expect(matchingKeys('')).toEqual(all);
        expect(matchingKeys('   ')).toEqual(all);
    });

    it('matches the label', () => {
        expect(matchingKeys('Mouse wheel')).toContain('mouseWheel');
        expect(matchingKeys('mouse wheel')).not.toContain('loop');
    });

    it('matches the key, whatever the case', () => {
        expect(matchingKeys('showhiddenslides')).toEqual(['showHiddenSlides']);
    });

    it('matches the description', () => {
        // description of `rtl`: "for Arabic or Hebrew"
        expect(matchingKeys('hebrew')).toEqual(['rtl']);
    });

    it('searches the texts of every language, whatever the deck language', () => {
        // French label of `loop`: "Reboucler"; English description of `rtl`
        expect(matchingKeys('reboucler')).toContain('loop');
        expect(matchingKeys('arabic')).toContain('rtl');
    });

    it('is accent-insensitive in both directions', () => {
        // "Contrôles" is a French text: typing it without accent still matches
        expect(matchingKeys('defilement auto')).toContain('autoSlide');
        expect(matchingKeys('défilement auto')).toContain('autoSlide');
    });

    it('requires every word of the query (in any order)', () => {
        expect(matchingKeys('wheel mouse')).toContain('mouseWheel');
        expect(matchingKeys('wheel zzzz')).toEqual([]);
    });

    it('returns nothing when no text matches', () => {
        expect(matchingKeys('qqqqqq')).toEqual([]);
    });
});

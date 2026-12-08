import {
    GROUP_LABELS,
    REVEAL_OPTION_TEXTS,
    UI_TEXTS,
    resolveUiLang,
} from './tc-reveal-options-texts';
import { describe, expect, it } from 'vitest';
import { REVEAL_OPTIONS_META } from './tc-reveal-options-meta';

describe('reveal options texts', () => {
    const langs = ['en', 'fr'] as const;

    it.each(langs)(
        'has a label and a description for every option in %s',
        (lang) => {
            for (const { key } of REVEAL_OPTIONS_META) {
                const text = REVEAL_OPTION_TEXTS[lang][key];
                expect(text?.label, `${lang} label of ${key}`).toBeTruthy();
                expect(text?.label).not.toBe(key);
                expect(
                    text?.description,
                    `${lang} description of ${key}`
                ).toBeTruthy();
            }
        }
    );

    it.each(langs)(
        'has no text for an option that is not in the table (%s)',
        (lang) => {
            const keys = new Set(
                REVEAL_OPTIONS_META.map((m) => m.key as string)
            );
            for (const key of Object.keys(REVEAL_OPTION_TEXTS[lang])) {
                expect(keys.has(key), `${lang} ${key}`).toBe(true);
            }
        }
    );

    it.each(langs)('names every group in %s', (lang) => {
        for (const group of new Set(REVEAL_OPTIONS_META.map((m) => m.group))) {
            expect(GROUP_LABELS[lang][group], `${lang} ${group}`).toBeTruthy();
            expect(GROUP_LABELS[lang][group]).not.toBe('');
        }
    });

    it('has the same interface strings in both languages', () => {
        expect(Object.keys(UI_TEXTS.fr).sort()).toEqual(
            Object.keys(UI_TEXTS.en).sort()
        );
    });

    it('picks French for fr and fr-*, English otherwise', () => {
        expect(resolveUiLang('fr')).toBe('fr');
        expect(resolveUiLang('fr-CA')).toBe('fr');
        expect(resolveUiLang('fr_FR')).toBe('fr');
        expect(resolveUiLang('FR')).toBe('fr');
        expect(resolveUiLang('fra')).toBe('en');
        expect(resolveUiLang('frisian')).toBe('en');
        expect(resolveUiLang('en')).toBe('en');
        expect(resolveUiLang('de')).toBe('en');
        expect(resolveUiLang('')).toBe('en');
    });
});

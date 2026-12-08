import {
    EDITABLE_REVEAL_KEYS,
    REVEAL_OPTIONS_META,
    isValidRevealOptionValue,
} from './tc-reveal-options-meta';
import { describe, expect, it } from 'vitest';

const countOf = (group: string) =>
    REVEAL_OPTIONS_META.filter((m) => m.group === group).length;

describe('REVEAL_OPTIONS_META', () => {
    it('exposes the 40 editable options (width and height stay code-only)', () => {
        expect(REVEAL_OPTIONS_META).toHaveLength(40);
        expect(new Set(REVEAL_OPTIONS_META.map((m) => m.key)).size).toBe(40);
    });

    it('groups them as planned', () => {
        expect(countOf('navigation')).toBe(11);
        expect(countOf('transitions')).toBe(7);
        expect(countOf('display')).toBe(10);
        expect(countOf('advanced')).toBe(2);
        expect(countOf('controls')).toBe(4);
        expect(countOf('fragments')).toBe(2);
        expect(countOf('media')).toBe(4); // 3 + preventIframeAutoFocus
    });

    it.each([
        'keyboard',
        'width',
        'height',
        'pdfPageHeightOffset',
        'keyboardCondition',
        'plugins',
        'dependencies',
        'pdfMaxPagesPerSlide',
        'pdfSeparateFragments',
        'showNotes',
        'view',
        'embedded',
        'hash',
        'history',
    ])('never exposes %s', (key) => {
        expect(EDITABLE_REVEAL_KEYS.has(key)).toBe(false);
    });

    it('gives every select a non-empty values list and every number sane bounds', () => {
        for (const meta of REVEAL_OPTIONS_META) {
            if (meta.control === 'select') {
                expect(meta.values?.length, meta.key).toBeGreaterThan(0);
            }
            if (meta.min !== undefined && meta.max !== undefined) {
                expect(meta.min, meta.key).toBeLessThan(meta.max);
            }
        }
    });

    it('gives every option a default that its own validation accepts', () => {
        for (const meta of REVEAL_OPTIONS_META) {
            expect(
                isValidRevealOptionValue(meta.key, meta.default),
                `${meta.key} default ${String(meta.default)}`
            ).toBe(true);
        }
    });

    it('flags the reveal 6 only entries with since', () => {
        const meta = REVEAL_OPTIONS_META.find(
            (m) => m.key === 'preventIframeAutoFocus'
        );
        expect(meta?.since).toBe('6.0');
    });
});

describe('isValidRevealOptionValue', () => {
    it('validates booleans', () => {
        expect(isValidRevealOptionValue('loop', true)).toBe(true);
        expect(isValidRevealOptionValue('loop', 'true')).toBe(false);
    });
    it('validates enum values', () => {
        expect(isValidRevealOptionValue('transition', 'zoom')).toBe(true);
        expect(isValidRevealOptionValue('transition', 'bogus')).toBe(false);
        expect(isValidRevealOptionValue('slideNumber', 'c/t')).toBe(true);
        expect(isValidRevealOptionValue('slideNumber', false)).toBe(true);
        expect(isValidRevealOptionValue('controls', 'speaker')).toBe(true);
        expect(isValidRevealOptionValue('autoPlayMedia', null)).toBe(true);
    });
    it('validates numbers and their bounds', () => {
        expect(isValidRevealOptionValue('margin', 0.1)).toBe(true);
        expect(isValidRevealOptionValue('margin', 5)).toBe(false);
        expect(isValidRevealOptionValue('margin', Number.NaN)).toBe(false);
        expect(isValidRevealOptionValue('autoSlide', false)).toBe(true);
        expect(isValidRevealOptionValue('autoSlide', 3000)).toBe(true);
        expect(isValidRevealOptionValue('autoSlide', -1)).toBe(false);
    });
    it('rejects null unless the option allows it', () => {
        expect(isValidRevealOptionValue('margin', null)).toBe(false);
        expect(isValidRevealOptionValue('defaultTiming', null)).toBe(true);
        expect(isValidRevealOptionValue('autoSlide', null)).toBe(false);
    });
    it('rejects a non-integer for an integer option', () => {
        expect(isValidRevealOptionValue('viewDistance', 2.5)).toBe(false);
        expect(isValidRevealOptionValue('viewDistance', 2)).toBe(true);
        expect(isValidRevealOptionValue('autoSlide', 12.5)).toBe(false);
        expect(isValidRevealOptionValue('hideCursorTime', 100.5)).toBe(false);
        expect(isValidRevealOptionValue('margin', 0.25)).toBe(true);
    });
    it('rejects keys outside the table', () => {
        expect(isValidRevealOptionValue('keyboard', false)).toBe(false);
        expect(isValidRevealOptionValue('nope', 1)).toBe(false);
    });
});

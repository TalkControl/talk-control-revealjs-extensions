/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    clearRevealOptions,
    loadRevealOptions,
    revealOptionsStorageKey,
    saveRevealOptions,
} from './reveal-options-storage';

const setUrl = (url: string) => window.history.replaceState({}, '', url);

describe('reveal-options-storage', () => {
    beforeEach(() => {
        sessionStorage.clear();
        setUrl('/deck-a/');
    });
    afterEach(() => vi.restoreAllMocks());

    it('scopes the key by pathname', () => {
        expect(revealOptionsStorageKey()).toBe('tc:reveal-options:/deck-a/');
    });

    it('stores only the differences from the base, with a version', () => {
        saveRevealOptions(
            { loop: true, progress: true, transition: 'fade' },
            { loop: false, progress: true, transition: 'none' }
        );
        expect(
            JSON.parse(sessionStorage.getItem('tc:reveal-options:/deck-a/')!)
        ).toEqual({ v: 1, values: { loop: true, transition: 'fade' } });
        expect(loadRevealOptions()).toEqual({ loop: true, transition: 'fade' });
    });

    it('keeps two decks apart', () => {
        saveRevealOptions({ loop: true }, { loop: false });
        setUrl('/deck-b/');
        expect(loadRevealOptions()).toEqual({});
    });

    it('drops invalid entries on read (type, enum, unknown, not editable)', () => {
        sessionStorage.setItem(
            'tc:reveal-options:/deck-a/',
            JSON.stringify({
                v: 1,
                values: {
                    loop: 'yes',
                    transition: 'bogus',
                    keyboard: false,
                    bogus: 1,
                    rtl: true,
                },
            })
        );
        expect(loadRevealOptions()).toEqual({ rtl: true });
    });

    it('ignores an unknown version and malformed JSON', () => {
        sessionStorage.setItem(
            'tc:reveal-options:/deck-a/',
            JSON.stringify({ v: 2, values: { loop: true } })
        );
        expect(loadRevealOptions()).toEqual({});
        sessionStorage.setItem('tc:reveal-options:/deck-a/', '{nope');
        expect(loadRevealOptions()).toEqual({});
    });

    it('falls back silently when sessionStorage throws', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new DOMException('denied', 'SecurityError');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('quota', 'QuotaExceededError');
        });
        expect(loadRevealOptions()).toEqual({});
        expect(() => saveRevealOptions({ loop: true }, {})).not.toThrow();
    });

    it('clears the entry of the current deck only', () => {
        saveRevealOptions({ loop: true }, { loop: false });
        sessionStorage.setItem('tc:reveal-options:/other/', 'x');
        clearRevealOptions();
        expect(sessionStorage.getItem('tc:reveal-options:/deck-a/')).toBeNull();
        expect(sessionStorage.getItem('tc:reveal-options:/other/')).toBe('x');
    });

    it('does not store an invalid value (read the raw JSON)', () => {
        saveRevealOptions({ margin: 5, loop: true }, {});
        expect(
            JSON.parse(sessionStorage.getItem('tc:reveal-options:/deck-a/')!)
        ).toEqual({ v: 1, values: { loop: true } });
    });

    it.each(['?receiver', '?print-pdf'])(
        'never clears the entry under %s (neither read, written nor cleared)',
        (search) => {
            saveRevealOptions({ loop: true }, { loop: false });
            setUrl(`/deck-a/${search}`);
            clearRevealOptions();
            setUrl('/deck-a/');
            expect(loadRevealOptions()).toEqual({ loop: true });
        }
    );

    it.each(['?receiver', '?print-pdf', '?foo=1&receiver'])(
        'ignores the session layer and refuses to write under %s',
        (search) => {
            saveRevealOptions({ loop: true }, { loop: false });
            setUrl(`/deck-a/${search}`);
            expect(loadRevealOptions()).toEqual({});
            saveRevealOptions({ rtl: true }, { rtl: false });
            setUrl('/deck-a/');
            expect(loadRevealOptions()).toEqual({ loop: true });
        }
    );
});

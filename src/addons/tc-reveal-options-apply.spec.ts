import {
    codeValue,
    effectiveValue,
    planRevealApply,
} from './tc-reveal-options-apply';
import { describe, expect, it } from 'vitest';
import type { RevealOptions } from './tc-reveal-options-meta';

describe('codeValue', () => {
    it('takes the value the code gives (defaults, revealOptions, data-*)', () => {
        expect(codeValue({ transition: 'none' }, 'transition')).toBe('none');
    });

    it('falls back on the reveal default when the code does not set the option', () => {
        expect(codeValue({}, 'transition')).toBe('slide');
        expect(codeValue({}, 'loop')).toBe(false);
    });

    it('keeps an explicit null or false from the code', () => {
        expect(codeValue({ autoPlayMedia: false }, 'autoPlayMedia')).toBe(
            false
        );
        expect(codeValue({ slideNumber: false }, 'slideNumber')).toBe(false);
    });
});

describe('effectiveValue', () => {
    it('prefers the saved session value over the code value', () => {
        expect(
            effectiveValue(
                { transition: 'none' },
                { transition: 'zoom' },
                'transition'
            )
        ).toBe('zoom');
        expect(effectiveValue({ transition: 'none' }, {}, 'transition')).toBe(
            'none'
        );
    });
});

describe('planRevealApply', () => {
    const base: RevealOptions = { transition: 'none', center: false };
    const noLock = new Set<string>();

    const plan = (
        next: Record<string, unknown>,
        saved: Record<string, unknown> = {},
        lockedKeys: ReadonlySet<string> = noLock
    ) => planRevealApply({ base, saved, next, lockedKeys });

    it('stores nothing when every value equals the code value', () => {
        const result = plan({ transition: 'none', loop: false });

        expect(result.session).toEqual({});
        expect(result.live).toEqual({});
        expect(result.reload).toBe(false);
    });

    it('stores only the gaps with the code value, reveal default included', () => {
        const result = plan({
            transition: 'zoom',
            center: false,
            loop: true,
            rtl: false,
        });

        expect(result.session).toEqual({ transition: 'zoom', loop: true });
    });

    it('applies live the options that changed since the page was loaded', () => {
        const result = plan({ transition: 'zoom', loop: false });

        expect(result.live).toEqual({ transition: 'zoom' });
        expect(result.reload).toBe(false);
    });

    it('does not re-apply an option that is already saved with the same value', () => {
        const result = plan({ transition: 'zoom' }, { transition: 'zoom' });

        expect(result.session).toEqual({ transition: 'zoom' });
        expect(result.live).toEqual({});
    });

    it('applies live the return to the code value and drops it from the session', () => {
        const result = plan({ transition: 'none' }, { transition: 'zoom' });

        expect(result.session).toEqual({});
        expect(result.live).toEqual({ transition: 'none' });
    });

    it('asks for a reload only when an option that needs one changed', () => {
        const result = planRevealApply({
            base,
            saved: {},
            next: { transition: 'zoom' },
            lockedKeys: noLock,
            needsReload: (key) => key === 'transition',
        });

        expect(result.reload).toBe(true);
        expect(result.live).toEqual({});
    });

    it('ignores a locked key: neither applied nor overwritten in the session', () => {
        const result = plan(
            { transition: 'zoom', loop: true },
            { transition: 'fade' },
            new Set(['transition'])
        );

        expect(result.live).toEqual({ loop: true });
        expect(result.session).toEqual({ transition: 'fade', loop: true });
    });

    it('never writes a key that is not editable', () => {
        const result = plan({ keyboard: false, width: 800, loop: true });

        expect(result.session).toEqual({ loop: true });
        expect(result.live).toEqual({ loop: true });
    });
});

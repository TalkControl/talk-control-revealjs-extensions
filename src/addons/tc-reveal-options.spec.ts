import {
    TC_REVEAL_DEFAULTS,
    resolveRevealOptions,
    revealUrlKeys,
} from './tc-reveal-options';
import { afterEach, describe, expect, it, vi } from 'vitest';

type Input = Parameters<typeof resolveRevealOptions>[0];

describe('revealUrlKeys (the rule reveal itself applies: key=value)', () => {
    it('keeps the key=value parameters', () => {
        expect(revealUrlKeys('?loop=true&transition=zoom')).toEqual([
            'loop',
            'transition',
        ]);
    });
    it('ignores a parameter without a value', () => {
        expect(revealUrlKeys('?transition&loop=true&receiver')).toEqual([
            'loop',
        ]);
    });
    it('is empty without a query', () => {
        expect(revealUrlKeys('')).toEqual([]);
    });
});

describe('TC_REVEAL_DEFAULTS', () => {
    it('keeps the values TalkControl hardcoded before revealOptions existed', () => {
        expect(TC_REVEAL_DEFAULTS).toEqual({
            controls: true,
            progress: true,
            history: true,
            center: false,
            width: 1920,
            height: 1080,
            slideNumber: 'c/t',
            showSlideNumber: 'speaker',
            transition: 'none',
            showNotes: false,
            pdfMaxPagesPerSlide: 1,
            pdfSeparateFragments: true,
        });
    });
});

describe('resolveRevealOptions', () => {
    afterEach(() => vi.restoreAllMocks());

    it('returns exactly the TC defaults when nothing is given', () => {
        const { merged, base } = resolveRevealOptions({});
        expect(merged).toEqual(TC_REVEAL_DEFAULTS);
        expect(base).toEqual(TC_REVEAL_DEFAULTS);
    });

    const cases: [string, Input, string, string][] = [
        [
            'revealOptions over defaults',
            { revealOptions: { transition: 'fade' } },
            'fade',
            'code',
        ],
        [
            'data over revealOptions',
            {
                revealOptions: { transition: 'fade' },
                dataLayer: { transition: 'zoom' },
            },
            'zoom',
            'data',
        ],
        [
            'session over data',
            {
                dataLayer: { transition: 'zoom' },
                session: { transition: 'slide' },
            },
            'slide',
            'session',
        ],
        [
            'session over revealOptions',
            {
                revealOptions: { transition: 'fade' },
                session: { transition: 'slide' },
            },
            'slide',
            'session',
        ],
        [
            // the URL value itself is applied by reveal, only the label is ours
            'url labelled above session',
            { session: { transition: 'slide' }, urlKeys: ['transition'] },
            'slide',
            'url',
        ],
    ];
    it.each(cases)('%s', (_name, input, value, source) => {
        const { merged, sources } = resolveRevealOptions(input);
        expect(merged.transition).toBe(value);
        expect(sources.transition).toBe(source);
    });

    it('labels untouched keys as default', () => {
        expect(resolveRevealOptions({}).sources.progress).toBe('default');
    });

    it('keeps base free of the session layer', () => {
        const { base, merged } = resolveRevealOptions({
            revealOptions: { loop: false },
            session: { loop: true },
        });
        expect(base.loop).toBe(false);
        expect(merged.loop).toBe(true);
    });

    it('drops the session layer when ignoreSession is set', () => {
        const { merged, sources } = resolveRevealOptions({
            session: { transition: 'slide' },
            ignoreSession: true,
        });
        expect(merged.transition).toBe('none');
        expect(sources.transition).toBe('default');
    });

    it('ignores session keys that are not editable (keyboard, plugins, unknown)', () => {
        const { merged } = resolveRevealOptions({
            session: {
                keyboard: false,
                plugins: [() => ({ id: 'x' })],
                bogus: 1,
                loop: true,
            } as Input['session'],
        });
        expect(merged.keyboard).toBeUndefined();
        expect(merged.plugins).toBeUndefined();
        expect('bogus' in merged).toBe(false);
        expect(merged.loop).toBe(true);
    });

    it('rejects plugins given through revealOptions, with a warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { merged } = resolveRevealOptions({
            revealOptions: { plugins: [() => ({ id: 'x' })], loop: true },
        });
        expect(merged.plugins).toBeUndefined();
        expect(merged.loop).toBe(true);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('plugins'));
    });

    it('warns when the consumer disables the keyboard, and passes it through', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { merged } = resolveRevealOptions({
            revealOptions: { keyboard: false },
        });
        expect(merged.keyboard).toBe(false);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('keyboard'));
    });

    it('passes a keyboard object through untouched, without warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const keyboard = { 80: 'prev' as const };
        const { merged } = resolveRevealOptions({
            revealOptions: { keyboard },
        });
        expect(merged.keyboard).toBe(keyboard);
        expect(warn).not.toHaveBeenCalled();
    });
});

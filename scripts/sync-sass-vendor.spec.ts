import { SASS_VENDOR_MANIFEST, checkSassVendor } from './sync-sass-vendor';
import { describe, expect, it } from 'vitest';

describe('vendored Sass sources (#70)', () => {
    it('lists the reveal.js theme template and the highlight.js a11y themes', () => {
        expect(SASS_VENDOR_MANIFEST.map((e) => e.from)).toEqual([
            'reveal.js/css/theme/template/settings.scss',
            'reveal.js/css/theme/template/theme.scss',
            'highlight.js/scss/a11y-light.scss',
            'highlight.js/scss/a11y-dark.scss',
        ]);
    });

    it('keeps every vendored file identical to its node_modules source', () => {
        // On failure: `npm run sass:vendor-sync`.
        expect(checkSassVendor()).toEqual([]);
    });
});

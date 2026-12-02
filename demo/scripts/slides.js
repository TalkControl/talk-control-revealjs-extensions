import {
    Reveal,
    ThemeInitializer,
    featherIconPack,
    fontAwesomeIconPack,
    materialSymbolsIconPack,
} from '../web_modules/talk-control-revealjs-extensions/talk-control-revealjs-extensions.js';

console.log('Reveal version', Reveal.VERSION);
console.log('Reveal instance', Reveal);

// Exposed for e2e tests (Playwright), which drive navigation through the
// public Reveal.js API (see e2e/helpers.ts#gotoSlide).
window.Reveal = Reveal;

// One method per module
function schoolSlides(showType) {
    const dir = '01-classics';
    return [
        '00_intro.md',
        `${dir}/10_chapter1.md`,
        `${dir}/20_transitions.md`,
        showType === 'custom' ? undefined : `${dir}/30_code_slides.md`,
        `${dir}/40_custom_bg_slides.md`,
    ];
}

function speakerSlides() {
    const dir = '02-speaker';
    return [`${dir}/01_speaker.md`];
}

function layoutsSlides() {
    const dir = '03-layouts';
    return [`${dir}/10_chapter.md`, `${dir}/20_multiple-columns.md`];
}

function helpersSlides() {
    const dir = '10-helpers';
    return [
        `${dir}/10_chapter.md`,
        `${dir}/11_images.md`,
        `${dir}/12_backgrounds.md`,
        `${dir}/20_icons.md`,
        `${dir}/30_admonitions.md`,
        `${dir}/40_quotes.md`,
        `${dir}/50_qrcodes.md`,
        `${dir}/60_mermaid.md`,
    ];
}

function toolsSlides() {
    const dir = '20-tools';
    return [
        `${dir}/01_i18n.md`,
        `${dir}/02_data-type.md`,
        `${dir}/03_theme.md`,
    ];
}

function formation(showType) {
    // `helpers-only`: the helpers chapter alone, without the classics/intro
    // slides (about half of the DOM of the helpers deck). For e2e tests that
    // target one helper and must stay fast under CPU load (#189).
    if (showType === 'helpers-only') {
        return helpersSlides().map((slidePath) => ({ path: slidePath }));
    }
    return [
        //
        ...schoolSlides(),
        ...(!showType || showType === 'on-stage' || showType === 'speakers'
            ? speakerSlides()
            : []),
        ...(!showType || showType === 'on-stage' || showType === 'layouts'
            ? layoutsSlides()
            : []),
        ...(!showType || showType === 'on-stage' || showType === 'helpers'
            ? helpersSlides()
            : []),
        ...(!showType || showType === 'on-stage' || showType === 'tools'
            ? toolsSlides()
            : []),
    ]
        .filter((element) => element !== undefined)
        .map((slidePath) => {
            return { path: slidePath };
        });
}

await ThemeInitializer.init({
    slidesFactory: formation,
    tcMarkedOptions: {
        fontIcons: [
            fontAwesomeIconPack(),
            featherIconPack(),
            materialSymbolsIconPack(),
        ],
        knowStyles: ['custom-img-style'],
    },
    tcI18nOptions: {
        baseMarkdownPath: 'markdown/',
    },
    tcCustomBackgroundOptions: {
        basePath: '/assets/images/',
        mapBackgrounds: (theme) => {
            return {
                'yellow-slide': 'yellow',
                'orange-slide': '#f9cb9c',
                'transition-wall': theme === 'dark' ? 'party.jpg' : 'wall.jpg',
            };
        },
    },
    tcThemeOptions: {},
});

// Demo-only: the highlight.js theme override (docs/code.md, "Changing the
// highlight.js theme") only applies to the "sample" theme, so the default
// rendering never changes. By this point `ThemeInitializer.init` has
// resolved `Reveal.initialize()`, whose `ready` event already set
// `document.body`'s `data-theme` attribute (see src/addons/tc-theme.ts).
// A theme change always reloads the page (tc-configurator-element.ts), so
// a one-off check here (no observer) is enough.
if (document.body.getAttribute('data-theme') === 'sample') {
    document.getElementById('theme-highlight-light').disabled = false;
    document.getElementById('theme-highlight-dark').disabled = false;
}

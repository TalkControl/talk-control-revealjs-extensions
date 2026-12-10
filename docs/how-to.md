# Installation

```bash
# run
npm install talk-control-revealjs-extensions
```

# Usage

To use Talk Control, import the main class and initialize it after Reveal.js has loaded.

Here is a basic example in your `index.html`:

```html
<!doctype html>
<html>
    <head>
        <title>My Presentation</title>
        <link
            rel="stylesheet"
            href="node_modules/talk-control-revealjs-extensions/dist/index.css" />
        <!-- Mandatory to use basic theme and helpers -->
    </head>
    <body>
        <div class="reveal">
            <div class="slides">
                <!-- Your slides here -->
            </div>
        </div>

        <script type="module">
            import { ThemeInitializer } from 'talk-control-revealjs-extensions';

            await ThemeInitializer.init({
                slidesFactory: () => {
                    return [
                        { path: 'markdown/01_intro.md' },
                        { path: 'markdown/02_content.md' },
                    ];
                },
            });
        </script>
    </body>
</html>
```

## RevealJS

This theme is a target for [RevealJS](https://revealjs.com/#/) so all you can do with RevealJS is available with this theme.

You can still use RevealJS API by importing `Reveal` object in `import { Reveal } from "talk-control-revealjs-extensions";`

# Configuration

The main configuration lets you customize a lot the theme so it will propose lots of enhancements when calling `ThemeInitializer.init(options)`. All options with (\*) are mandatory

- `slidesFactory`(\*): A function that returns an array of objects describing the Markdown files to load. The show type can be precise in parameters (see "play with show type")
- `activeCopyClipboard`: true if we use the clipboard, default applied is true
- `tcMarkedOptions`: An object that can contain icons configuration. Default is an empty object
- `tcI18nOptions`: Specifies the place of markdown files (use for internationalization). Default language is 'EN'. By default, the slides should be placed in a "markdown" repository at the same level as the index.html
- `tcCustomBackgroundOptions`: Specifies the configuration to use custom backgrounds as template.
- `tcThemeOptions`: Defines the default theme to use (default is 'talk-control').
- `slidesRenderer`: function that renders a Root element (in LitHTML). It takes an html element and the list of slides to render
- `defaultSlidesType`: Defines the "show type" of slides (default is "on-stage")
- `plugins`: Additional reveal.js plugins, registered after the TalkControl ones
- `revealOptions`: Any [reveal.js option](https://revealjs.com/config/), see [Reveal options](#reveal-options)

According to the options passed, you can specify the desired configuration to apply

## HTML Configuration

Directly in the html

```html
<body>
    <div class="reveal">
        <div
            class="slides"
            data-type="on-stage"
            data-lang="en"
            data-theme="talk-control"></div>
    </div>
</body>
```

If you specify on the element with ".slides" class, you can set the configuration for "show type" / "i18n" / "theme"

## URL Configuration

You can also override these settings via the URL: `?data-type=on-stage&data-lang=en&data-theme=talk-control`

## UI Configuration

Press the `C` key to open the configuration interface and change these settings live. The same button is always on screen (the gear), for the cases where the key does nothing (see [Keyboard shortcuts](#keyboard-shortcuts)).

## Reveal options

`revealOptions` takes any reveal.js option (the `RevealOptions` type is exported):

```ts
await ThemeInitializer.init({
    slidesFactory,
    revealOptions: { transition: 'fade', loop: true, autoSlide: 20000 },
});
```

TalkControl keeps its own defaults (`TC_REVEAL_DEFAULTS`, exported): `controls`, `progress` and `history` on, `center` off, a 1920x1080 slide, `slideNumber: 'c/t'`, `showSlideNumber: 'speaker'` and `transition: 'none'`. Your `revealOptions` override them.

Precedence, from the weakest to the strongest:

1. TalkControl defaults
2. `revealOptions`
3. `data-*` attributes on `.slides` (`data-show-notes`, `data-pdf-max-pages-per-slide`, `data-pdf-dont-separate-fragments`)
4. options saved for the session (the "Presentation" tab of the configurator writes them in `sessionStorage`, key `tc:reveal-options:<pathname>`, ignored with `?receiver` and `?print-pdf`, see [Presentation tab](#presentation-tab))
5. the URL query string (`?transition=zoom`), applied by reveal.js itself

Notes:

- `plugins` is ignored in `revealOptions` (a warning is logged): use the `plugins` option of `init`.
- `keyboard` is passed to reveal.js untouched (`false`, or an object of your own bindings, see [Keyboard shortcuts](#keyboard-shortcuts)). With `keyboard: false`, all reveal shortcuts are off, including `C` that opens the configurator: a warning is logged and the gear button stays available.
- The configurator keeps the other URL parameters when it applies a change.

## Keyboard shortcuts

`C` opens the configurator. It is registered with `Reveal.addKeyBinding`, like any shortcut of your own, so reveal lists it in its help overlay (`?`) as "C: Open the TalkControl configurator". Its callback ignores a plain `C` typed in a field (`input`, `textarea`, `select`, `contenteditable`), `Ctrl`/`Cmd`/`Alt`/`Shift` + `C` (copy) and key repeat. Pressing `C` again while the configurator is open changes nothing, `Escape` closes it.

When `C` does nothing, the gear button (bottom of the page) still opens the configurator:

- `keyboard: false` in `revealOptions` (a console warning says so),
- `?print-pdf` (reveal removes its whole keyboard in the print view),
- the focus is inside an iframe of a slide (the key events never reach the deck),
- reveal is paused (`B`): reveal then lets only the resume keys through, `C` does nothing until the deck is resumed,
- the first moments of the page: the shortcut exists once reveal is initialized, about 600 ms after the gear button appears on the full demo (measured), so the button is the way in meanwhile.

Add your own shortcuts the way reveal documents them, after `ThemeInitializer.init()` resolves (the `Reveal` export of the library is the same instance):

```ts
import {
    Reveal,
    ThemeInitializer,
} from '@talk-control/talk-control-revealjs-extensions';

await ThemeInitializer.init({ slidesFactory });

// Listed in the help overlay (`?`) because of the `key` and `description`.
Reveal.addKeyBinding(
    { keyCode: 86, key: 'V', description: 'Play or pause the current video' },
    () => {
        const video =
            document.querySelector<HTMLVideoElement>('.present video');
        if (video) video.paused ? video.play() : video.pause();
    }
);
```

or, as a map, with `revealOptions.keyboard` (`{ keyCode: action }`, an action is a reveal method name or a function; no description in the help overlay, and an entry for `67` would replace the `C` binding):

```ts
revealOptions: { keyboard: { 80: 'prev' } }
```

The library binds no key to `Space`: reveal keeps its default (next slide). A play/pause video shortcut on `Space` was dropped (#18): it would take the key away from navigation, and it is a few lines in your own deck as above.

## Presentation tab

Press `C`, then open the **Presentation** tab: it edits 40 reveal options of the running deck, grouped as Navigation, Transitions, Display, Controls, Fragments, Media and Advanced (the first two are open, the others collapsed). Each field has a label, a description and the value the code gives ("Code value"). The texts are French when the deck language (`data-lang`, `lang`) is `fr`, English otherwise.

- **Apply Changes** (one button for the whole dialog). It saves in `sessionStorage` only the options that differ from what the page gives without the session layer, applies the changed ones with `Reveal.configure()` and closes the dialog. The page reloads (in place: same slide, no new history entry) only when an option marked **R** changed (for now `showHiddenSlides`, which reveal reads once at start-up), or when the Talk Control tab was edited (theme, language, type, slides).
- **Invalid values** (outside the bounds, not a whole number where one is expected, a half-typed number) show a visible error under the field and block Apply: the dialog stays open, every group that holds an invalid field opens (the search is emptied if it hid one) and the focus goes to the first invalid field. Emptying `autoSlide` on purpose turns it off; emptying `defaultTiming` unsets it.
- **Search**: the field above the groups filters the options on label, key and description (case and accents ignored, texts of every language searched, so "reboucler" finds `loop` on an English deck). Several words must all match. The groups without a result disappear, the ones with a result open, and a status line announces "N options" (or says that nothing matches). Emptying the field puts the groups back as you left them. `Escape` in the field empties it first; it closes the dialog only when the field is already empty.
- **Modified badge**: a field whose value differs from the code value shows the text "Modified" with an icon (never a color alone). It uses the same definition as the counter below (an emptied `autoSlide` and `0` are the same: both mean no automatic advance); a field locked by the URL or holding an invalid value never shows it.
- **Revert button**: a modified field also has a "Reset" button (its accessible name is "Reset <option> to the code value"). It puts the code value back in the form, nothing is saved or applied before **Apply Changes**, and the focus moves to the field.
- **The counter** "N changed for this session" counts the options that differ from the code value.
- **Reset** removes the saved options and reloads the page: the deck starts again from `TC_REVEAL_DEFAULTS` and `revealOptions`.
- **Persistence**: per deck (the pathname is in the key) and per browser tab, as `sessionStorage` is. It survives a reload and is gone when the tab closes. The speaker view (`?receiver`) and `?print-pdf` neither read, write nor clear it.
- **URL lock**: an option present in the query string as `key=value` (`?loop=true`, `?transition=zoom`; a bare `?transition` is ignored by reveal and does not lock) wins over everything, including the session. Its field is disabled, shows the URL value and says "Set by the URL" with a lock icon. Remove the parameter from the address to edit it again.
- **Not editable**: `keyboard` (switching it off would disable the `C` key that opens this dialog, see [Keyboard shortcuts](#keyboard-shortcuts)), `plugins`, `pdf*`, `view`, `embedded`, `hash` and `history`, `width` and `height` (the theme is tuned for 1920x1080), and the options that take a function. Set them in `revealOptions`.

Which options apply without a reload was measured, not assumed (`e2e/reveal-options-live.spec.ts`): reveal re-reads its configuration, and rebinds its listeners, on every `Reveal.configure()`. `showHiddenSlides` is the exception, hidden slides are removed from the page once, at start-up.

# Theme

See [Theme configuration](./theme.md)

# I18N

See [I18N your slides](./i18n.md)

# Layouts

See [Different Layout](./layouts.md)

# Backgrounds helpers

See [Background Helpers](./backgrounds.md)

# Use icons

See [icons](./icons.md)

# Admonitions

See [admonitions](./admonition.md)

# Attribute or variable?

A few components (icons, `custom` admonitions) can be overridden either way:
a `data-tc-*` attribute on a single element, or a `--tc-*` CSS custom
property for every matching element in a section. Use the attribute when
only one element should change; use the custom property for a broader,
CSS-level override. See [Attributes](./attributes.md) for the full naming
convention, priority order, and browser support.

# QRCodes

See [QRCodes](./qrcode.md)

# Mermaid diagrams

See [Mermaid diagrams](./mermaid.md)

# Helpers

See [Helpers](./helpers.md)

# Conditional display

See [ShowType](./show-type.md)

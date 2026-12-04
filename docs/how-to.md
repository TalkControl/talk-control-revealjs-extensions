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

Press the `C` key to open the configuration interface and change these settings live.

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
4. options saved for the session (the future "Presentation" tab of the configurator writes them in `sessionStorage`, key `tc:reveal-options:<pathname>`, ignored with `?receiver` and `?print-pdf`)
5. the URL query string (`?transition=zoom`), applied by reveal.js itself

Notes:

- `plugins` is ignored in `revealOptions` (a warning is logged): use the `plugins` option of `init`.
- With `keyboard: false`, all reveal shortcuts are off, including `C` that opens the configurator: a warning is logged. The configurator button stays available.
- The configurator keeps the other URL parameters when it applies a change.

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

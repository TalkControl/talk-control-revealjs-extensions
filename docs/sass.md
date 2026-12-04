# Sass entry point

If your project compiles Sass, you can load the TalkControl theme from its sources instead of the compiled CSS, and set its variables when you load it. Sass is only a convenient way to fill the CSS custom properties: the theme itself only reads `var(--…)`, so the compiled CSS is the same as `dist/talk-control-revealjs-theme.css`, with your values.

Requires Sass 1.71 or later (the `pkg:` importer) and a project that installs `@talk-control/talk-control-revealjs-extensions`.

## Use it

```scss
@use 'pkg:@talk-control/talk-control-revealjs-extensions/scss' with (
    $main-color: #222,
    $link-color: #0a6cff,
    $tc-heading-title-font-size: 2em
);
```

The `pkg:` importer comes with Sass:

```js
import * as sass from 'sass';

sass.compile('deck.scss', { importers: [new sass.NodePackageImporter()] });
```

Vite and the other bundlers that use the Sass API accept the same option (`css.preprocessorOptions.scss.importers` in Vite). The `./scss` export has a `sass` condition, so a tool that resolves package exports finds `dist/scss/index.scss` without any `loadPaths`.

## What is, and is not, included

The entry point gives you the TalkControl theme on top of the reveal.js theme template (both vendored, nothing else to install), inside the cascade layers `tc.guards` and `tc.theme` (see [CSS cascade layers](./layers.md)). It does **not** load:

- `reveal.css` (reveal.js's base stylesheet): load it yourself, **in the layer `tc.reveal`**. A stylesheet outside any layer beats every layer, so a plain `@use 'pkg:reveal.js/reveal.css'` would win over the whole theme (see [CSS cascade layers](./layers.md)):

    ```scss
    @use 'sass:meta';
    @use 'pkg:@talk-control/talk-control-revealjs-extensions/scss';
    @layer tc.reveal {
        @include meta.load-css('pkg:reveal.js/reveal.css');
    }
    ```

- The global highlight.js theme (`tomorrow`) used outside the code slides: load it if you want it, the same way. The two themes of the code slides (`a11y-light`, `a11y-dark`) are included.

## Variables

Every variable has a default, so you only set what you change. Names are kebab-case and follow the custom properties:

| Variable  | Custom property |
| --------- | --------------- |
| `$x-y`    | `--r-x-y`       |
| `$tc-x-y` | `--tc-x-y`      |

- The `$x-y` variables are the reveal.js 6 settings (`$main-color`, `$heading-font`, `$link-color`…, see [its `settings.scss`](https://github.com/hakimel/reveal.js/blob/6.0.2/css/theme/template/settings.scss)).
- The `$tc-*` variables are the TalkControl ones, listed with their defaults in [`_config.scss`](../src/scss/theme/_config.scss); the custom properties they fill are in [`_tokens.scss`](../src/scss/theme/_tokens.scss).
- A value that depends on another one follows it: `$heading-color` defaults to `$main-color`, so setting `$main-color` alone also changes the headings.
- RGB lists are written as Sass lists: `$overlay-element-bg-color: (10, 20, 30)`. A font list is a Sass list of strings: `$heading-font: ('Space Grotesk', sans-serif)`.

## Good to know

- **Set the variables once, where you first load the theme.** `with (...)` only applies the first time a module is loaded: a later `@use` of the same entry reuses that first configuration, and a later `@use … with (...)` is a Sass error (`This module was already loaded, so it can't be configured using "with"`).
- **Only `./scss` is public.** The files inside (`theme/…`) are not an API: their names and places can change, and the package does not export them.
- **You can also override after the fact**, in plain CSS, as before: the variables only pre-fill `:root`, so a later `:root { --tc-… }` or a `body[data-theme='…']` rule wins (see [Play with theme](./theme.md)).

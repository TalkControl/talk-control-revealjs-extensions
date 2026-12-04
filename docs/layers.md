# CSS cascade layers

The theme (`talk-control-revealjs-theme.css`) is wrapped in a [cascade layer](https://developer.mozilla.org/docs/Web/CSS/@layer), so your own CSS wins over it without any specificity war or `!important`.

## The layers

The stylesheet starts by declaring the order, and everything it contains is inside `@layer tc`:

```css
@layer tc {
    @layer guards, reveal, highlight, theme;
}
@layer tc-override;
```

| Layer          | What it holds                                                      |
| -------------- | ------------------------------------------------------------------ |
| `tc.guards`    | the few `!important` the theme needs (see below)                   |
| `tc.reveal`    | reveal.js's own stylesheet                                         |
| `tc.highlight` | the highlight.js base theme                                        |
| `tc.theme`     | the TalkControl theme: settings, components, custom properties, UI |
| `tc-override`  | empty, for you                                                     |

## Overriding the theme

Where your CSS comes from decides who wins (for normal declarations, a later layer beats an earlier one, and a rule outside any layer beats every layer):

| Your CSS                                      | Wins over the theme?          |
| --------------------------------------------- | ----------------------------- |
| a rule outside any layer (the usual case)     | yes, whatever its specificity |
| a rule in `@layer tc-override { … }`          | yes                           |
| a rule in a layer you declare after the theme | yes                           |
| a rule in a layer you declare **before** `tc` | no                            |

```css
/* outside any layer: wins, even with a low specificity */
h1 {
    color: crimson;
}

/* or, explicitly */
@layer tc-override {
    .reveal h1 {
        color: crimson;
    }
}
```

To put your own layer **below** the theme (so the theme wins over it), declare the order before the theme stylesheet is loaded, for example at the top of a stylesheet that comes first in the page:

```css
@layer mine, tc, tc-override;
```

The documented ways to override are the unlayered rule and `tc-override`. The sub-layers (`tc.theme`, …) work, but their names are not a promise: prefer the two above.

Custom properties are unchanged: set `--tc-*` and `--r-*` in a `:root` (or `body[data-theme='…']`) rule of yours, see [Play with theme](./theme.md).

## `!important`

For `!important` declarations the cascade is reversed: the **earliest** layer wins, and a rule outside any layer comes last. The theme uses it on purpose in two places, so a plain rule or an `!important` of yours does not undo them:

- `tc.guards`: the `display` of the multiple-columns slides and of the PDF export. reveal.js sets `display` in the `style` attribute of the current slide and marks `display: block !important` on every slide for the print: only an `!important` placed before reveal's own layer wins.
- the `prefers-reduced-motion` guard, which sets the animation and transition durations to `0s`.

## With Sass

The [Sass entry point](./sass.md) is layered the same way. Load `reveal.css` in `tc.reveal` yourself, otherwise it comes outside any layer and **wins over the whole theme**:

```scss
@use 'sass:meta';
@use 'pkg:@talk-control/talk-control-revealjs-extensions/scss';

@layer tc.reveal {
    @include meta.load-css('pkg:reveal.js/reveal.css');
}
```

## Browsers

`@layer` has no fallback: Chrome 99, Firefox 97, Safari 15.4 (March 2022) and later.

## Migrating

The theme used to be outside any layer, so a rule of yours with a lower specificity than the theme's lost. It now wins. A stylesheet of yours inside a layer that you declare before the theme loses where it used to win: move it out of the layer or into `tc-override`.

# Play with theme

You can use this extensions to create several theme for your slides to match different programs or needs. For example, you want to create your custom theme for a deck... By default, the theme used is "talk-control"

To this end, you have two possibilities:

- Use HTML attribute `data-theme`;
- Use URL parameter `data-theme`.

## Example

In the demo, there is 2 additional themes add to show you the possibilities

![](./imgs/theme-tc.png)

- [talk-control](https://talk-control-revealjs-extensions.netlify.app) (default theme)

![](./imgs/theme-sample.png)

- [sample](https://talk-control-revealjs-extensions.netlify.app/?data-theme=sample#/) (demo theme)

![](./imgs/theme-dark.png)

- [dark](https://talk-control-revealjs-extensions.netlify.app/?data-theme=dark#/) (demo theme)

## Configuration of theme

You need to add your custom CSS to the html

```html
<html>
    <head>
        <link
            rel="stylesheet"
            type="text/css"
            href="./theme-sample.css"
            id="theme-sample" />
    </head>
</html>
```

## CSS Configuration

The theme is in a [cascade layer](./layers.md): a rule of yours outside any layer wins over it, whatever its specificity.

In your css you have to override what you need in `body[data-theme='XXX']` selector where 'XXX' is the name of you theme. Due to nesting support in browsers, you can add all override you need in this selector.

## Custom properties (CSS Variables)

By default the theme offers you several custom properties to override the main elements of your deck. So you can easily define new values for it in your theme to change for your needs. You can see [here](../src/scss/theme/_tokens.scss) the list of custom properties available.

### Light to dark slide changes

When a light slide is followed by a dark one (or the other way round), reveal.js fades the background for 800 ms whatever the slide transition. TalkControl makes the slide content follow the same clock for the `none` (default) and `fade` transitions, so light text never shows on a still-light background. Two custom properties set it, with reveal.js's own values as default:

```css
:root {
    --tc-bg-transition-duration: 0.8s;
    --tc-bg-transition-easing: cubic-bezier(0.26, 0.86, 0.44, 0.985);
}
```

- A longer duration makes the change softer, `0s` gives an instant change back (the content then also switches at once).
- It applies to every background change (colors, `with-code-dark`, images). `prefers-reduced-motion: reduce` still removes it (see below).
- Per slide, reveal.js's `data-background-transition` keeps priority.

### Shared palette

Ten colors are shared by the components that need semantic colors (cards, diagrams): `primary`, `accent`, `info`, `success`, `warning`, `danger`, `muted`, `highlight`, `dark` and `light`. Each one is three custom properties:

| Property               | Role                                   |
| ---------------------- | -------------------------------------- |
| `--tc-<name>`          | fill (background)                      |
| `--tc-<name>-contrast` | color of the text put on the fill      |
| `--tc-<name>-edge`     | outline, drawn on the slide background |

The defaults are readable on the default theme; set them in `body[data-theme='XXX']` (or the matching `$tc-<name>`, `$tc-<name>-contrast` and `$tc-<name>-edge` Sass variables) to follow your own colors.

```css
body[data-theme='XXX'] {
    --tc-accent: #0a6b4e;
    --tc-accent-contrast: #fff;
    --tc-accent-edge: #0a6b4e;
}
```

CSS cannot compute a contrast, so keeping the text readable is up to you when you change a fill. The ratios to reach, from WCAG 2.2:

- `--tc-<name>-contrast` on `--tc-<name>`: **4.5:1** (1.4.3, text).
- `--tc-<name>-edge` on the slide background (`--r-background-color`): **3:1** (1.4.11, non-text). When the fill itself is too close to the slide background, use the main text color as edge.

The demo shows the whole palette in a diagram (Mermaid chapter, slide "See the whole palette in a diagram"), on the default, dark and `sample` themes. Mermaid's `classDef` cannot hold `var()`, so the demo paints the nodes with `demo/demo.css` for now.

The shipped palette is checked by an automatic test (`src/scss/theme/palette.spec.ts`) for the default theme and for the dark and `sample` themes of the demo. To check your own, use `contrastRatio` of `scripts/utils/contrast.utils.ts` or any WCAG contrast checker.

### RevealJS custom properties

If you want to complete your theming, RevealJS allows you also to customize some aspects of Reveal. You can find the list of RevealJS custom properties [here](https://github.com/hakimel/reveal.js/blob/6.0.2/css/theme/template/settings.scss) (reveal.js 6 exposes every Sass setting of this file as a `--r-*` custom property)

### SASS Override

If your project compiles Sass, you can load the theme from its Sass sources and set its variables with `@use … with (…)`: see [Sass entry point](./sass.md).

## Accessibility: user preferences

The theme itself honors three user/OS preferences, through additive `@media` guards only (see [`src/scss/theme/a11y/motion-contrast.scss`](../src/scss/theme/a11y/motion-contrast.scss)). None of them changes the default rendering - they only take effect once the corresponding preference is active:

- `prefers-reduced-motion: reduce` - every transition and animation declared by the theme (e.g. the copy-to-clipboard icon feedback) is neutralized to a zero duration, and smooth scrolling is turned off.
- `forced-colors: active` (Windows High Contrast Mode and similar) - the couple of theme elements that use a `box-shadow` as their only visual boundary (not rendered at all in forced-colors mode) get an explicit, system-color (`CanvasText`) border instead, so they stay visible.
- `prefers-contrast: more` - the same boundaries are strengthened (an explicit border, a thicker admonition border) without waiting for a full forced-colors mode.

These rules are intentionally kept free of any cascade-layer wrapper, so a later `@layer` rollout can slot them into whatever layer order it defines.

Out of scope, by design: the library does not ship a real dark theme (see the `dark` demo theme for a hand-authored example you can adapt), and zoom/reflow (text resizing, 400% zoom) is a separate, ongoing concern.

## Custom background keys

You can define background (images, colors, gif, videos, ...) that will be always there for a kind of slide. To do this, you will have to specify in the ThemeInitializer.init method the `tcCustomBackgroundOptions` option.

In your markdown :

```markdown
<!-- .slide: class="orange-slide" -->

# Here an orange slide

We use a Hash notation as parameter passed in initializer

##==##

<!-- .slide: class="transition transition-wall" -->

# Compatible with transitions or any other class

## Here we set an image
```

Here is the configuration to set to the initializer to have this behaviour
tcCustomBackgroundOptions :

```javascript
tcCustomBackgroundOptions: {
    basePath: '/assets/images/', // Base path (according to /) where the images, videos, gif, will be found
    mapBackgrounds: (theme) => { // function that gives you the theme to do some specifics
        return {
            'orange-slide': '#f9cb9c', // Here, same color for all the slides with 'orange-slide' class
            'transition-wall': theme === 'dark' ? 'party.jpg' : 'wall.jpg', // Here a different image according to the theme if 'transition-wall' is set as class
        };
    },
},
```

You can also specify existing class (`transition`, `speaker-slide`,...) for custom backgrounds

# Setting a default theme if several available

If you have define your own override and you want it as default theme without passing it as parameter or as html attribute, simply set it in option of the initializer method :

```javascript
tcThemeOptions: {
    defaultTheme: 'sample'
},
```

# Add my custom CSS ?

You can still continue to add your custom CSS if needed in order to add specifics styles for your deck

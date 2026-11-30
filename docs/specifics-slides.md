# Specifics Slides

## Speaker Slide

2 Configuration of speaker slides exist

### One speaker

```md
<div class="speaker-slide">

# Jean-François Garreau

## Short bio of speaker or not, because it's not

### @jefbinomed

### fake@email.com

### Other information

![](./assets/images/jf.jpg)<!-- .element: class="speaker" -->

![](./assets/images/gdg-nantes.png)<!-- .element: class="company" -->

![](./assets/images/gde.png)<!-- .element: class="badge" -->

![](./assets/images/wtm.png)<!-- .element: class="badge" -->

![](./assets/images/mts.png)<!-- .element: class="badge" -->

</div>
```

![](./imgs/speaker-basic.png)

You can also change the order of sub information (here CTO Front & @jefbinomed). You can set up to 6 sub information : each one is a `<h3>` element

You can also change the number of badge (up to 6). Each should have `class='badge'`

### Two speakers

```md
<div class="speaker-slide two-speakers">

# Jean-François Garreau

## Short bio of speaker or not, because it's not

### @jefbinomed

### fake@email.com

![](./assets/images/jf-2.jpg)<!-- .element: class="speaker" style="--tc-speaker-img-pos:right;"-->

![](./assets/images/gdg-nantes.png)<!-- .element: class="company" -->

![](./assets/images/gde.png)<!-- .element: class="badge" -->

![](./assets/images/wtm.png)<!-- .element: class="badge" -->

![](./assets/images/mts.png)<!-- .element: class="badge" -->

# Jef Binomed

## Again a short bio for jef Binomed

### @jefbinomed

### fake@email.com

![](./assets/images/jf-3.png)<!-- .element: class="speaker" -->

![](./assets/images/gdg-nantes.png)<!-- .element: class="company" -->

![](./assets/images/gde.png)<!-- .element: class="badge" -->

![](./assets/images/wtm.png)<!-- .element: class="badge" -->

![](./assets/images/mts.png)<!-- .element: class="badge" -->

</div>
```

![](./imgs/speaker-two.png)

for the version with 2 speakers, only 3 sub information and only 3

## Transitions slides

```md
<!-- .slide: class="transition" -->

# Basic transition

## with subtitle
```

![](./imgs/transition.png)

You can use those class for transitions slides :

- `left`: the text will be left aligned
- `right`: the text will be right aligned
- `top`: the text will be stick to the top
- `bottom`: the text will be stick to the bottom

## Transition with text left aligned

```md
<!-- .slide: class="transition left" -->

# Transition left
```

![](./imgs/transition-left.png)

- `transition right` for right text aligned

![](./imgs/transition-right.png)

- `transition top` for top text aligned

![](./imgs/transition-top.png)

- `transition bottom` for bottom text aligned

![](./imgs/transition-bottom.png)

## Transition with custom Image

```md
<!-- .slide: data-background="./assets/images/light_background.jpg" class="transition" -->

# A Custom Transition Slide

source: [unsplash](https://unsplash.com/photos/yellow-ceramic-mug-beside-gray-aluminum-imac-bKjHgo_Lbpo) by [Georgie Cobbs](https://unsplash.com/@georgie_cobbs)

<!-- .element: class="credits" -->
```

![](./imgs/transition-bg-image.png)

## Transition with custom Image and mask

```md
<!-- .slide: data-background="./assets/images/dark_background.jpeg" class="transition mask" -->

# A Custom Transition Slide

## With mask

source: [unsplash](https://unsplash.com/fr/photos/couloir-en-beton-avec-appliques-murales-eclairees-dbj0O83MM5Y) by [Jorge Rokas](https://unsplash.com/fr/@jorgerojas)

<!-- .element: class="credits" -->
```

![](./imgs/transition-bg-image-mask.png)

## Transition with background color and txt white

```md
<!-- .slide: class="transition txt-white" data-background-color="black" -->

# Talk Control Theme

## With txt white
```

![](./imgs/transition-bg-color.png)

## Transition with txt colored and underline colored

```md
<!-- .slide: class="transition" style="--tc-transition-color: royalblue; --tc-transition-line-color: darkorange;" -->

# Talk Control Theme

## With txt colored and line colored
```

![](./imgs/transition-txt-color-underline-color.png)

The same override, scoped to the title/subtitle element itself via `data-tc-transition-color`/`data-tc-transition-line-color` instead of an inline `style` on the slide, is documented in [Attributes](./attributes.md).

## Transition variables

Every aspect of a transition slide is a custom property. Write it in the `style` of the slide (`<!-- .slide: class="transition" style="--tc-transition-color: royalblue;" -->`), in your theme, or as a `data-tc-transition-*` attribute on the heading (see [Attributes](./attributes.md)). The demo (_Classics / Transitions_) shows each one, followed by its "Code to produce" slide.

| Variable                              | Default              | Effect                                                   |
| ------------------------------------- | -------------------- | -------------------------------------------------------- |
| `--tc-transition-color`               | `--tc-heading-color` | Color of the title and the subtitle                      |
| `--tc-transition-line-color`          | the title color      | Color of the line under the title                        |
| `--tc-transition-display-line`        | `block`              | `none` removes the line under the title                  |
| `--tc-transition-title-font-size`     | `3em`                | Font size of the title                                   |
| `--tc-transition-sub-title-font-size` | `2.4em`              | Font size of the subtitle                                |
| `--tc-transition-padding-h1`          | `30px`               | Area around the title; also moves the line               |
| `--tc-transition-margin-top`          | `250px`              | Top margin of the title, used to place it on the slide   |
| `--tc-transition-left-right-mg-top`   | `450px`              | Top margin of the title with the `left` or `right` class |
| `--tc-transition-top-mg-top`          | `30px`               | Top margin of the title with the `top` class             |
| `--tc-transition-bottom-mg-top`       | `650px`              | Top margin of the title with the `bottom` class          |

Keep the color readable on the background: the text must reach 4.5:1 (`royalblue` on white is 4.85:1, `cornflowerblue` only 2.97:1).

## Quotes slides

You could have dedicated quote slide to display a citation

```md
<!-- .slide: class="quote-slide" -->

## A dedicated Quote slide

> A quote without citation
```

![](./imgs/quote-slide.png)

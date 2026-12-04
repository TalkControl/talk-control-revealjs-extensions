# Epic: Mermaid

## Goal

Diagrams in the colors and the style of the deck, with per-node colors, several styles, and the possibility to reveal a diagram step by step. Builds on the Mermaid support already merged (#92: #161, #163, #164, #165).

## Issues

| Issue | What                                                             | Status    | Pull request              | Next action                                          |
| ----- | ---------------------------------------------------------------- | --------- | ------------------------- | ---------------------------------------------------- |
| #162  | Deck colors by default, palette classes, styles, accessibility   | in review | (this PR): shared palette | deck colors by default in Mermaid (next child issue) |
| #167  | Reveal a diagram step by step: `steps` and explicit `%% step n:` | todo      |                           | after #162                                           |

Child issues planned for #162, one pull request each: shared palette (also needed by the cards, **in review**: tokens, test and docs only, nothing is wired yet), deck colors by default, palette classes `:::tc-*`, style words `sketch` `neo` `bold` `mono`, demo with the `blueprint` example and documentation; later, a separate one for the a11y CLI check of the palette.

Child issues planned for #167: `steps` automatic, explicit order with grouping, print and reduced motion with demo and documentation.

Mock-ups: `demo/prototypes/mermaid-theming.html` renders the same diagrams today, with the deck colors, and with the CSS finish, with the Mermaid embedded in the package. Served by `npm run start` at `/prototypes/` and by the demo site.

## Decisions

- 2026-11-30, #162: the deck colors apply **by default**; no published version contains Mermaid, so there is nothing to preserve. A native Mermaid theme is restored with `mermaid.config.theme` or `mermaid.themes`.
- 2026-11-30, #162: ten palette classes, `tc-primary`, `tc-accent`, `tc-info`, `tc-success`, `tc-warning`, `tc-danger`, `tc-muted`, `tc-highlight`, `tc-dark`, `tc-light`, each redefinable with `--tc-<name>`, `-contrast` and `-edge`, the same variables as the cards.
- 2026-11-30, #162: styles chosen by a word after `mermaid`: `sketch`, `neo`, `bold`, `mono`. `sketch` must work with the palette classes. `blueprint` is an example written in CSS in the demo, to show how to build one's own.
- 2026-11-30, #162: accessibility is a delivery criterion: text 4.5:1, borders and lines 3:1, checked by an automatic test on the demo. The first prototype had 18 of 38 measures under the threshold; the fixed palette has 0 of 156.
- 2026-11-30, #162: extending `talk-control-a11y` to check an author's palette is a separate pull request, after the palette.
- 2026-12-04, #162, shared palette: 30 tokens (`$tc-<name>[-contrast|-edge]` / `--tc-<name>[-contrast|-edge]`, 10 names) in `tc.theme`, defaults for the default theme in Sass, overrides for the dark and `sample` themes in `demo/theme-dark.css` and `demo/theme-sample.css`. `src/scss/theme/palette.spec.ts` measures 60 ratios (10 names x 3 themes x text 4.5:1 and edge 3:1), 0 below the threshold; text 5.1 to 19.2:1, edge 4.3 to 16.9:1. The edge is the fill when it reaches 3:1 on the slide, the main text color otherwise (as in the prototype). Fills come from the prototype, except `tc-primary` (new: the deck main color, default theme selection color, dark theme link color) and the `sample` fills, darkened for its light blue background.
- 2026-12-04, #162, maintainer feedback on the palette PR: a rich palette diagram was added to the demo (12 nodes, subgraphs, a decision, link labels, a legend). Measured: Mermaid 12.3 fails to parse `var(...)` in `classDef` (parse error), so the demo styles `:::tc-<name>` nodes in `demo/demo.css`; the next child issues will do it in the library.
- 2026-11-30, #167: both levels from the start. `steps` follows the order of the source; `%% step n: …` chooses the order and synchronizes, the same number meaning the same step, like `data-fragment-index`.

## Resume here

Shared palette in review (#162, first child issue). Next: the cards (#136) can read the tokens; for Mermaid, the next child issue is "deck colors by default" (read the palette with `getComputedStyle`, `theme: base`). Then palette classes `:::tc-*`, style words, demo and `docs/mermaid.md`, then the a11y CLI check of the palette.

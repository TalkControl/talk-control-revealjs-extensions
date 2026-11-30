# Epic: Mermaid

## Goal

Diagrams in the colors and the style of the deck, with per-node colors, several styles, and the possibility to reveal a diagram step by step. Builds on the Mermaid support already merged (#92: #161, #163, #164, #165).

## Issues

| Issue | What                                                             | Status | Pull request | Next action                                       |
| ----- | ---------------------------------------------------------------- | ------ | ------------ | ------------------------------------------------- |
| #162  | Deck colors by default, palette classes, styles, accessibility   | todo   |              | split into child issues when starting (see below) |
| #167  | Reveal a diagram step by step: `steps` and explicit `%% step n:` | todo   |              | after #162                                        |

Child issues planned for #162, one pull request each: shared palette (also needed by the cards), deck colors by default, palette classes `:::tc-*`, style words `sketch` `neo` `bold` `mono`, demo with the `blueprint` example and documentation; later, a separate one for the a11y CLI check of the palette.

Child issues planned for #167: `steps` automatic, explicit order with grouping, print and reduced motion with demo and documentation.

Mock-ups: `demo/prototypes/mermaid-theming.html` renders the same diagrams today, with the deck colors, and with the CSS finish, with the Mermaid embedded in the package. Served by `npm run start` at `/prototypes/` and by the demo site.

## Decisions

- 2026-11-30, #162: the deck colors apply **by default**; no published version contains Mermaid, so there is nothing to preserve. A native Mermaid theme is restored with `mermaid.config.theme` or `mermaid.themes`.
- 2026-11-30, #162: ten palette classes, `tc-primary`, `tc-accent`, `tc-info`, `tc-success`, `tc-warning`, `tc-danger`, `tc-muted`, `tc-highlight`, `tc-dark`, `tc-light`, each redefinable with `--tc-<name>`, `-contrast` and `-edge`, the same variables as the cards.
- 2026-11-30, #162: styles chosen by a word after `mermaid`: `sketch`, `neo`, `bold`, `mono`. `sketch` must work with the palette classes. `blueprint` is an example written in CSS in the demo, to show how to build one's own.
- 2026-11-30, #162: accessibility is a delivery criterion: text 4.5:1, borders and lines 3:1, checked by an automatic test on the demo. The first prototype had 18 of 38 measures under the threshold; the fixed palette has 0 of 156.
- 2026-11-30, #162: extending `talk-control-a11y` to check an author's palette is a separate pull request, after the palette.
- 2026-11-30, #167: both levels from the start. `steps` follows the order of the source; `%% step n: …` chooses the order and synchronizes, the same number meaning the same step, like `data-fragment-index`.

## Resume here

Waits for the safety-nets epic. First child issue to create: the shared palette, since the cards need it too.

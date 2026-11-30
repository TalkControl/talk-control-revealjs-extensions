# Epic: components

## Goal

Components that make decks more beautiful, written in Markdown, and a research that decides which further components are worth building.

## Issues

| Issue | What                                                                          | Status    | Pull request | Next action                                                                         |
| ----- | ----------------------------------------------------------------------------- | --------- | ------------ | ----------------------------------------------------------------------------------- |
| #136  | Cards: `tc-cards`, `tc-cards-3`, `tc-steps`, `tc-card-highlight`, `tc-band`   | todo      |              | after the shared palette of the Mermaid epic; split into child issues when starting |
| #172  | Research: needs, state of the art and recommendations for new components      | todo      |              | no code before the maintainer validates the ranking                                 |
| #178  | Mock-up pages in the repository (cards, Mermaid theming), visible in the demo | in review | #179         | merge, then set to `done`                                                           |

Child issues planned for #136, one pull request each: the cards and their variables, the image in the card header, compatibility with fragments.

Mock-ups: `demo/prototypes/cards.html` (live settings of the cards), served by `npm run start` at `/prototypes/` and by the demo site. They are decision mock-ups, not shipped code.

## Decisions

- 2026-11-30, #136: the style comes from variables, there is no fixed style: background, text, border color, width and style, radius, spacing, accent, with the shared palette. The arrow of `tc-steps` is customizable (`--tc-steps-arrow-content`, `-color`, `-size`). `tc-cards-3` is kept. `text-wrap: balance` on card titles by default.
- 2026-11-30, #136: the first image of a list item becomes the header of the card (`--tc-cards-image-height`, `--tc-cards-image-fit`), with `alt` documented.
- 2026-11-30, #136: cards must work with fragments: `tc-cards list-fragment` reveals one card per step, the grid keeps its space, the arrow of `tc-steps` appears with the card that follows it.
- 2026-11-30, #172: a research with recommendations, delivered as a dated note in `docs/design/`; one child issue per retained component; no component is built before the maintainer validates the ranking.

## Resume here

Waits for the shared palette. The research (#172) can start independently.

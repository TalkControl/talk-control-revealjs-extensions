# Epic: reveal options

## Goal

Every reveal.js option can be set from the code (`ThemeInitializer.init({ revealOptions })`) and, for the useful ones, edited at run time in the configurator (`C` key), with an explanation next to each field and a choice that lasts for the session.

## Issues

| Issue | What                                                                                                                    | Status    | Pull request           | Next action                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------- | --------------------------------------------------------------------- |
| #67   | Full reveal configuration: `revealOptions` and layers (PR 1), "Presentation" tab (PR 2), follow-ups listed below (PR 3) | in review | #208 (done), (this PR) | merge PR 2; then decide PR 3 (`data-transition` doc, `C` key binding) |

PR 1 (#208, merged): `revealOptions`, `TC_REVEAL_DEFAULTS`, precedence, `sessionStorage` module. PR 2 (this PR): the "Presentation" tab. PR 3 (not started, the maintainer decides): documentation of the per-slide attributes (`data-transition`, `data-transition-speed`, `data-background-transition`), `Reveal.addKeyBinding` for the `C` key, the options listed as "later" in the inventory of the issue (scroll view, parallax, `hash` / `history`, `showNotes`), and an issue for editing the TalkControl options.

## Decisions

- 2026-12-02, #67: persistence in `sessionStorage`, precedence URL > session > `data-*` > `revealOptions` > TalkControl defaults, one **Apply** button, `keyboard` never exposed (disabling it would disable the `C` key).
- 2026-12-08, #67 PR 2: the tab is generated from `REVEAL_OPTIONS_META`, 40 options (the 42 of PR 1 minus `width` and `height`, which stay code-only: the theme is tuned for 1920x1080). The form state lives in the configurator, the tab (`tc-presentation-element`) is a pure view.
- 2026-12-08, #67 PR 2: **spike, measured on reveal 6.0.2** by `e2e/reveal-options-live.spec.ts`: each option has a probe (an observable effect) run before and after `Reveal.configure()`, the result must differ for a `live` option and be identical for a `reload` one, so a wrong class fails. Result: 39 options are `live`, **`showHiddenSlides` is reclassified `reload`** (reveal removes the hidden slides from the DOM once, in `removeHiddenSlides()` at start-up). Reading the code was misleading twice: `touch`, `progress` and `keyboard` look init-only (`addEventListeners()` is called at start-up) but `sync()` runs `removeEventListeners()` then `addEventListeners()`, and `Reveal.configure()` ends with `sync()`, so they are live; `controlsTutorial` only shows its effect on the next navigation, a highlight already displayed is not removed. `defaultTiming` is only read by the speaker view: its probe opens the speaker view (`S` key) and checks that the pacing timer appears. `mobileViewDistance` is measured with a phone user agent. The spike passes on Chromium, Firefox and WebKit (full `npm run e2e`: 406 passed, 14 skipped, 0 failed).
- 2026-12-08, #67 PR 2: the table now carries the reveal default of each option (`default`), because the UI must tell "same as the code" from "changed" when the code does not set the option; an e2e test compares every default with `Reveal.getConfig()`. It corrected the inventory of the issue: `preventIframeAutoFocus` is off by default in reveal 6.0.2 (undefined in `defaultConfig`), not on.
- 2026-12-08, #67 PR 2: Apply writes the gaps with the code value only, applies the changed `live` options with `Reveal.configure()` and closes the dialog; it reloads only for a `reload` option or when the Talk Control tab was edited. Reset removes the storage entry then reloads. An option set by the URL is disabled with the text "Set by the URL" and a lock icon (never the color alone); the session value of a locked option is kept.
- 2026-12-08, #67 PR 2: the tabs of the configurator come from one table (`TABS`), with a roving `tabindex` (only the selected tab is a tab stop, arrows, Home and End move) and panels with `tabindex="0"`. Found on Firefox: it makes the scrolling container `.tab-content` a tab stop of its own, which the focus trap did not recognise and answered by sending the focus back to the close button, so the panel was unreachable by Tab; the container now has `tabindex="-1"`. `navigationMode` moved from the RevealJS tab to Presentation; the RevealJS tab keeps the shortcuts, listed according to the chosen mode.
- 2026-12-08, #67 PR 2: i18n is the minimum, a `{ en, fr }` dictionary (`tc-reveal-options-texts.ts`) with English as the fallback, because the configurator has no translation mechanism (`tc-i18n` resolves the Markdown paths of the slides). The language is the deck language (`data-lang`); the other tabs stay in English. To decide: see the question below.

## Resume here

PR 2 of #67 is in review. After the merge, decide with the maintainer whether the UI language should follow the deck language or the browser language, and open PR 3 (follow-ups above). `docs/how-to.md` documents the tab.

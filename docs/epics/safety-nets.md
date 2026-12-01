# Epic: safety nets

## Goal

Automatic checks and a complete, accessible demo, so that the manual part stays what the maintainer does today: a local trial in Chrome and a global read of each pull request. The more work is delegated to AI, the more the tests are what makes the result trustworthy.

## Issues

| Issue | What                                                                                                         | Status      | Pull request     | Next action                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------ | ----------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| #168  | Transitions demo: every `--tc-transition-*` variable shown, accessible colors                                | done        | #176             |                                                                                                                                              |
| #169  | Tests that would have caught #160: `dist/` references, dev-server log, and the `tc-mermaid` teardown message | in progress | #184, #185, #186 | child issues #180 `dist/` test (done, #184), #181 teardown message (done, #185), #182 dev-log test (in progress); one PR each, in that order |
| #170  | Safety nets: a11y strict in CI, install of the packed package (ESM and UMD), Firefox and WebKit, `npm audit` | todo        |                  | create one child issue per net when starting                                                                                                 |
| #174  | Flaky Firefox test `a11y-tree-shortcuts`: axe analysis exceeds 30 s under load                               | todo        |                  | measure `analyze`, narrow its scope; criterion: 50 runs in a row on Firefox with several workers                                             |
| #177  | Remove downstream theme names from the repository and check it with a contract test                          | todo        |                  | five mentions to fix (see the issue), then the guard test                                                                                    |

## Decisions

- 2026-11-30, #168: be complete, show everything the transitions can display; change `cornflowerblue` (2.97:1) for `royalblue` (4.85:1); every example is followed by one "Code to produce" slide.
- 2026-11-30, #169: both checks, the `dist/` test and the dev-server log; fix the cause of `tc-mermaid: diagram 0 failed to render undefined` (no error logged when the page closes during a render) instead of filtering it.
- 2026-11-30, #170: WebKit (Safari) is covered as well as Firefox, at minimum for the install smoke test, the demo in three themes, a rendered diagram and `?print-pdf`; manual checks stay a local trial in Chrome and a global read of the pull request.
- 2026-12-01, #181: a render failing while the page closes (`beforeunload` / `pagehide`) is not reported; a rejection with no message is reported as `Unknown error` instead of `undefined`, and no longer makes `manageMermaid` reject.
- 2026-12-01, #182: the log is read from a Vite server started by the spec through the Vite API (`createServer` with a collecting logger), not from the shared Playwright `webServer`, whose log mixes 124 tests. In #160 Vite printed a _warning_ (`Failed to load source map for …`), not an error: the test fails on any warning or error except the short `TOLERATED` list.
- 2026-12-01, #183: `quotes.webp` moves from `public/images/` to `src/scss/theme/specifics/images/`, next to the SCSS that uses it, so Vite bundles it into the stylesheet as a data URI (lib mode inlines every asset). No path to get wrong whatever the consumer's base URL or where the CSS is copied (the demo copies it to `web_modules/`); an absolute `/images/...` would break under any sub-path. Cost: about 5.6 KB more in the CSS, and `dist/images/quotes.webp` no longer ships. Covered by `e2e/quote-background.spec.ts`.
- 2026-11-30: one issue = one pull request; delivered themes the palette must cover: the default theme, the dark theme and the demo's `sample` theme.

## Resume here

#168 is done. #169 is split into #180 (test on `dist/` references, done in #184), #181 (teardown message, done in #185) and #182 (dev-server log test, in progress): one pull request each, merged before the next one starts. Then #170.

#180 found a real defect, tracked as #183 (the quote background image pointed to a file missing from `dist/`). It is fixed: the image is bundled into the CSS and its entry is gone from `KNOWN_ISSUES` of `tests/contract/dist-references.contract.ts`, which now only keeps the Font Awesome `.ttf` / `fa-v4compatibility` fallbacks (a list that can only shrink).

Notes from #168: a contract test (`tests/contract/demo-transitions.contract.ts`) requires every `--tc-transition-*` variable of the theme to appear twice in the transitions demo (the slide and its code). Unit tests can time out at 5 s when the machine is loaded (seen once on `tc-ui-config` and `marked-tc-admonition`, green on rerun and in isolation).

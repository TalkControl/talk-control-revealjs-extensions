# Epic: safety nets

## Goal

Automatic checks and a complete, accessible demo, so that the manual part stays what the maintainer does today: a local trial in Chrome and a global read of each pull request. The more work is delegated to AI, the more the tests are what makes the result trustworthy.

## Issues

| Issue | What                                                                                                         | Status    | Pull request     | Next action                                               |
| ----- | ------------------------------------------------------------------------------------------------------------ | --------- | ---------------- | --------------------------------------------------------- |
| #168  | Transitions demo: every `--tc-transition-*` variable shown, accessible colors                                | done      | #176             |                                                           |
| #169  | Tests that would have caught #160: `dist/` references, dev-server log, and the `tc-mermaid` teardown message | done      | #184, #185, #186 |                                                           |
| #183  | Quote slide background points at a file that ships (found by the `dist/` references test)                    | done      | #187             | none                                                      |
| #170  | Safety nets: a11y strict in CI, install of the packed package (ESM and UMD), Firefox and WebKit, `npm audit` | todo      |                  | first child #190 (then #191, #192, #193)                  |
| #190  | CI: `npm audit` on production dependencies, with a threshold                                                 | in review | #194             | merge, then set to `done`; next #191                      |
| #174  | Flaky Firefox test `a11y-tree-shortcuts`: axe analysis exceeds 30 s under load                               | in review | #188             | merge, then set to `done`                                 |
| #177  | Remove downstream theme names from the repository and check it with a contract test                          | todo      |                  | five mentions to fix (see the issue), then the guard test |

## Decisions

- 2026-11-30, #168: be complete, show everything the transitions can display; change `cornflowerblue` (2.97:1) for `royalblue` (4.85:1); every example is followed by one "Code to produce" slide.
- 2026-11-30, #169: both checks, the `dist/` test and the dev-server log; fix the cause of `tc-mermaid: diagram 0 failed to render undefined` (no error logged when the page closes during a render) instead of filtering it.
- 2026-11-30, #170: WebKit (Safari) is covered as well as Firefox, at minimum for the install smoke test, the demo in three themes, a rendered diagram and `?print-pdf`; manual checks stay a local trial in Chrome and a global read of the pull request.
- 2026-12-01, #181: a render failing while the page closes (`beforeunload` / `pagehide`) is not reported; a rejection with no message is reported as `Unknown error` instead of `undefined`, and no longer makes `manageMermaid` reject.
- 2026-12-01, #182: the log is read from a Vite server started by the spec through the Vite API (`createServer` with a collecting logger), not from the shared Playwright `webServer`, whose log mixes 124 tests. In #160 Vite printed a _warning_ (`Failed to load source map for …`), not an error: the test fails on any warning or error except the short `TOLERATED` list.
- 2026-12-01, #183: `quotes.webp` moves from `public/images/` to `src/scss/theme/specifics/images/`, next to the SCSS that uses it, so Vite bundles it into the stylesheet as a data URI (lib mode inlines every asset). No path to get wrong whatever the consumer's base URL or where the CSS is copied (the demo copies it to `web_modules/`); an absolute `/images/...` would break under any sub-path. Cost: about 5.6 KB more in the CSS, and `dist/images/quotes.webp` no longer ships. Covered by `e2e/quote-background.spec.ts`.
- 2026-12-01, #174: measured, the slow part is not only axe. Alone on Firefox: `goto` ~1.5 s, deck ready ~2.5 s, `analyze` ~1.5 s; with 4 workers: `goto` 2-6 s, ready 7-13 s, `analyze` 2-5 s (worst total ~21 s of the 30 s budget). Every step slows down together under CPU contention, and the full demo deck (327 sections, ~4000 DOM elements, which axe walks whatever `include` says) is the cost multiplier. Fix: both tests load `/index.html?data-type=tools` (two slide directories, ~2200 elements, loads ~3x faster) and assert that the tree still has labelled nested groups. No `retries`, no longer timeout. Same-run comparison on Firefox with 6 CPU burners and 4 workers: old spec 5 failures out of 16, new spec 0 out of 16. Stability: 100 consecutive Firefox runs (2 x `--repeat-each=25` of both tests, 4 workers, no retries) all passed; under extreme load (load average above 100) the slowest run still took 28 s of 30 s, so the margin is thin there.
- 2026-12-01, #190: `npm run audit:prod` = `npm audit --omit=dev --audit-level=moderate` (0 production vulnerabilities today; 3 in dev tooling, not audited). Run as a separate `audit` job in `pr.yml` and `main.yml`, not a step of the main job: the advisory database moves without code changes, so a red audit must not mask or be masked by a code failure; no `continue-on-error`. Proved able to fail with a temporary lockfile pinning `cross-spawn@7.0.3` (critical, exit 1). Handling of a failure is in `AGENTS.md`. Not done: a scheduled run to catch advisories between pushes (cheap to add later).
- 2026-11-30: one issue = one pull request; delivered themes the palette must cover: the default theme, the dark theme and the demo's `sample` theme.

## Resume here

#168 and #169 are done (#169 was split into #180, #181 and #182, delivered by #184, #185 and #186). #183 is done and #174 (flaky Firefox test) is in review. #190 (`npm audit`, first child of #170) is in review. Next, one pull request at a time: #191, then the other children of #170 (#192, #193).

#180 found a real defect, tracked as #183 (the quote background image pointed to a file missing from `dist/`). It is fixed: the image is bundled into the CSS and its entry is gone from `KNOWN_ISSUES` of `tests/contract/dist-references.contract.ts`, which now only keeps the Font Awesome `.ttf` / `fa-v4compatibility` fallbacks (a list that can only shrink).

Notes from #168: a contract test (`tests/contract/demo-transitions.contract.ts`) requires every `--tc-transition-*` variable of the theme to appear twice in the transitions demo (the slide and its code). Unit tests can time out at 5 s when the machine is loaded (seen once on `tc-ui-config` and `marked-tc-admonition`, green on rerun and in isolation).

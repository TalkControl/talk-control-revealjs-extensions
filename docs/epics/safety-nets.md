# Epic: safety nets

## Goal

Automatic checks and a complete, accessible demo, so that the manual part stays what the maintainer does today: a local trial in Chrome and a global read of each pull request. The more work is delegated to AI, the more the tests are what makes the result trustworthy.

## Issues

| Issue | What                                                                                                         | Status    | Pull request | Next action                                                                                      |
| ----- | ------------------------------------------------------------------------------------------------------------ | --------- | ------------ | ------------------------------------------------------------------------------------------------ |
| #168  | Transitions demo: every `--tc-transition-*` variable shown, accessible colors                                | in review | #176         | merge, then start #169                                                                           |
| #169  | Tests that would have caught #160: `dist/` references, dev-server log, and the `tc-mermaid` teardown message | todo      |              | create three child issues when starting: `dist/` test, teardown message, dev-log test            |
| #170  | Safety nets: a11y strict in CI, install of the packed package (ESM and UMD), Firefox and WebKit, `npm audit` | todo      |              | create one child issue per net when starting                                                     |
| #174  | Flaky Firefox test `a11y-tree-shortcuts`: axe analysis exceeds 30 s under load                               | todo      |              | measure `analyze`, narrow its scope; criterion: 50 runs in a row on Firefox with several workers |
| #177  | Remove downstream theme names from the repository and check it with a contract test                          | todo      |              | five mentions to fix (see the issue), then the guard test                                        |

## Decisions

- 2026-11-30, #168: be complete, show everything the transitions can display; change `cornflowerblue` (2.97:1) for `royalblue` (4.85:1); every example is followed by one "Code to produce" slide.
- 2026-11-30, #169: both checks, the `dist/` test and the dev-server log; fix the cause of `tc-mermaid: diagram 0 failed to render undefined` (no error logged when the page closes during a render) instead of filtering it.
- 2026-11-30, #170: WebKit (Safari) is covered as well as Firefox, at minimum for the install smoke test, the demo in three themes, a rendered diagram and `?print-pdf`; manual checks stay a local trial in Chrome and a global read of the pull request.
- 2026-11-30: one issue = one pull request; delivered themes the palette must cover: the default theme, the dark theme and the demo's `sample` theme.

## Resume here

#168 is in review (#176): once it is merged, set it to `done` and start #169. Then #170, each as one pull request, merged before the next one starts.

Notes from #168: a contract test (`tests/contract/demo-transitions.contract.ts`) requires every `--tc-transition-*` variable of the theme to appear twice in the transitions demo (the slide and its code). Unit tests can time out at 5 s when the machine is loaded (seen once on `tc-ui-config` and `marked-tc-admonition`, green on rerun and in isolation).

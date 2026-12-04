# AGENTS.md

Agent guidance for the `talk-control-revealjs-extensions` repository.

## Project purpose

**TalkControl** is an open-source npm library (`@talk-control/talk-control-revealjs-extensions`) that extends [reveal.js](https://revealjs.com) with a full theming, i18n, and Markdown enrichment system. It targets anyone who wants to build professional slide decks with reveal.js without wiring up plugins manually.

The library ships:

- A reveal.js plugin pair (markdown + theme)
- A set of custom `marked` extensions (admonitions, icons, QR codes, column layouts, backgrounds)
- LitHTML web components for the presentation shell and the live config panel
- A SCSS theme (compiled to `dist/talk-control-revealjs-theme.css`)
- Pre-bundled icon packs (Feather Icons, Font Awesome, Material Symbols)

Live demo: <https://talk-control-revealjs-extensions.netlify.app/>

## Tech stack & key versions

| Technology | Version            | Role                                                               |
| ---------- | ------------------ | ------------------------------------------------------------------ |
| Node.js    | 24 (see `.nvmrc`)  | Runtime                                                            |
| TypeScript | ~6.0               | Language — `ES2020` target, strict mode                            |
| Vite       | ^8.3               | Library bundler (ESM + UMD + `.d.ts` rollup via `vite-plugin-dts`) |
| Vitest     | ^5.1               | Unit testing                                                       |
| reveal.js  | 6.0.2 (pinned)     | Presentation engine (embedded, exact version, re-exported)         |
| marked     | 17 (via reveal.js) | Markdown parser, the engine shipped by reveal.js's markdown plugin |
| LitHTML    | ^3.1               | Web components for the UI shell                                    |
| Sass       | 1.108.2 (pinned)   | SCSS compilation                                                   |
| ESLint     | ^10.15             | Linting                                                            |
| Prettier   | ^3.3               | Formatting                                                         |

Output format: dual ESM (`dist/talk-control-revealjs-extensions.js`) + UMD (`.umd.cjs`) + type declarations (`.d.ts`).

## Commands

```bash
npm install          # Install dependencies
npm run start        # Dev server at localhost:4242 (builds on src change, live-reloads demo)
npm run build        # tsc + vite build → dist/ (postbuild copies to demo/)
npm run test         # Vitest (watch mode)
npm run test:run     # Vitest, single run
npm run test:contract # Contract snapshots (corpus + dist/), run after `npm run build`
npm run lint         # ESLint
npm run lint:fix     # ESLint with auto-fix
npm run prettier     # Check formatting
npm run prettier:fix # Fix formatting
npm run sass:vendor-sync  # Re-copy the vendored third-party Sass (after a reveal.js / highlight.js bump)
npm run sass:vendor-check # Verify the vendored Sass is in sync (CI)
```

Run a single test file: `npx vitest run src/addons/tc-copy-clipboard.spec.ts`

```bash
npm run e2e          # Playwright end-to-end tests (Chromium + Firefox + WebKit), against demo/
npm run a11y         # talk-control-a11y CLI (axe-core via Playwright), against demo/
```

Run one browser: `npm run e2e -- --project=webkit` (or `chromium`, `firefox`); `npm run e2e` runs `pree2e` first, which prepares `demo/web_modules` (a bare `npx playwright test` fails every deck test without it). WebKit needs `npx playwright install webkit` once (`--with-deps` on Linux).

Browser-specific skips (each has a written reason in the spec): `e2e/dev-server-log.spec.ts` and `e2e/a11y-cli.spec.ts` run on Chromium only (server-side log and CLI, checked once, not per browser). No WebKit-only skip (#193). One portability rule: Safari on macOS does not Tab onto buttons (system option "Press Tab to highlight each item"), so `e2e/configurator-a11y.spec.ts` presses Alt+Tab there (`tabKeys`).

The demo in the default, dark and `sample` themes and `?print-pdf` are covered on every browser by `e2e/demo-themes.spec.ts`.

`e2e/dev-server-log.spec.ts` starts its own Vite server (same config as `npm run start`), loads the demo and the prototype pages, and fails on any warning or error the server printed (for example `Failed to load source map for …`, the trace of #160). Messages that are not about the demo are listed, with a reason, in `TOLERATED`: keep that list short.

CI runs `lint` → `prettier` → `agents:check` → `sass:vendor-check` → `test:run` → `build` → `test:contract` → `a11y` (`npm run a11y -- --strict`, Chromium only, about 6 s) → `e2e` on every push to `main` and every PR, plus a separate `audit` job (`npm run audit:prod`, see below). The `a11y` step fails only for a violation absent from `a11y-baseline.json`.

### Dependency audit (`audit:prod`)

`npm run audit:prod` runs `npm audit --omit=dev --audit-level=moderate`: it only looks at the production dependencies (what consumers install) and fails on `moderate`, `high` or `critical` advisories. Measured on 2026-12-01: 0 vulnerabilities in production; `npm audit` with dev dependencies reports 3 (1 critical `cross-spawn`, 2 moderate `minimatch` / `@microsoft/api-extractor`), all in build tooling that never ships, so dev is deliberately not audited in CI. `low` is left out to avoid noise from advisories that are not exploitable in a library.

It is a separate job (`audit` in `pr.yml` and `main.yml`), not a step of the main job: the advisory database changes without any code change, so a new advisory can turn `main` red on its own. The separate job keeps that signal visible without hiding, or being hidden by, a code failure. There is no `continue-on-error`: a red audit is to be handled, not ignored.

When it fails:

1. Read the report (`npm run audit:prod`), then update the dependency (`npm update <pkg>` or a version bump in `package.json`) and rerun the pipeline.
2. If no fix exists or the advisory does not apply to how the library uses the package, do not lower the level: record an exception in the epic file (`docs/epics/`) with the advisory id, the reason, the date and a review date, then open an issue to revisit it. There is no allowlist file: the exception is a decision on paper, it does not silence the job, so `main` stays red until the dependency is fixed or replaced. If that becomes too costly, add an explicit mechanism in a dedicated issue rather than lowering the level.

### Packed install (`e2e/packed-install.spec.ts`)

Simulates a consumer, with no help from the repository layout: `npm pack --ignore-scripts` of the repository, `npm install <tarball>` in a blank temporary project (`os.tmpdir()`, removed in `afterAll`), the package entry points resolved by Node itself (`exports` for `import`, `require`, `./theme` and `./highlight/*`), then a page served by a throwaway HTTP server (`127.0.0.1`, port 0) loads a deck with a Font Awesome icon, a Feather icon and a Mermaid diagram, as an ES module (import map, as the docs' bare `import`) and as a classic UMD `<script>`. It fails on any console error, page error, failed request, 4xx/5xx response, or request leaving the local server, and the failure message lists what the page reported.

- It guards what only a real install shows: a file missing from `files`, a wrong `exports` / `main` path, a vendor file (Mermaid, icons, fonts) that does not ship.
- It needs `dist/` built (`npm run build`); the tarball is packed with `--ignore-scripts` so `prepare` does not rewrite `dist/` under the other specs. `npm install` runs with `--prefer-offline` (declared dependencies come from the npm cache filled by `npm ci`, the bundles embed them anyway).
- The setup (pack + install, ~5 s) runs once per Playwright project: the describe is `serial`. Browser-agnostic: it runs unchanged on Chromium, Firefox and WebKit.
- Run it alone: `npm run build && npx playwright test e2e/packed-install.spec.ts` (add `--project=firefox` to pick a browser).

### Accessibility scan (`talk-control-a11y`)

Internal/maintainer tool, no public API or CLI compatibility promise. Engine (`src/a11y/*.ts`, pure, unit-tested) + scan/CLI (`src/a11y/cli/*.ts`, browser-dependent, covered by `e2e/a11y-cli.spec.ts`), built by a second, independent Vite config (`vite.cli.config.ts`) to `dist/cli/talk-control-a11y.js`.

- `npm run a11y` scans `demo/` (print-pdf content pass + a short shell pass with the config panel opened via the `C` key) and prints a console report against the root `a11y-baseline.json`.
- `node ./dist/cli/talk-control-a11y.js --help` lists every option (`--url`/`--dir`, `--theme`, `--baseline`, `--update-baseline`, `--strict`, `--format`, `--slide`). **"No violations" does not mean "accessible"** — the CLI only reports what axe-core's automated rules can detect; `incomplete` results are reported separately and are never counted as violations.
- Informative by default (always exits 0); `--strict` exits 1 only for a violation not already recorded in the baseline. After knowingly introducing or fixing a violation, run `npm run a11y -- --update-baseline` and commit the resulting `a11y-baseline.json` diff (CI is red until you do).
- `fixtures/a11y/` is a deliberately-broken plain reveal.js deck (missing `alt`, ~1.5:1 contrast) used only by `e2e/a11y-cli.spec.ts`; its `web_modules/` (vendored reveal.js dist) is generated by `npm run _prepare-a11y-fixtures`, never committed.

### Contract snapshots

`npm run test:contract` (config `vitest.contract.config.ts`) freezes what we ship, as reviewable file snapshots:

- `src/marked/*.contract.ts`: the real markdown pipeline (no mock) on the corpus `src/marked/__fixtures__/corpus/*.md`, snapshots in `src/marked/__snapshots__/corpus/*.html`.
- `tests/contract/dist.contract.ts`: the built `dist/` (file names, normalized CSS, `:root` custom properties, public `.d.ts`, `publint`, `attw`), snapshots in `tests/contract/__snapshots__/`. It also guards the TalkControl values of the `--r-*` custom properties.
- `tests/contract/dist-references.contract.ts`: every relative reference inside `dist/` (trailing `sourceMappingURL` of scripts, `url()` and `@import` of stylesheets) resolves to a shipped file. Known gaps are listed in `KNOWN_ISSUES` and can only shrink.

A missing snapshot is written locally but fails in CI (`CI=true`). Every snapshot diff must be explained in the PR that introduces it.

## Architecture

This is a **library** (not an app). The build output is `dist/`; the `demo/` folder is a static reveal.js presentation used exclusively for manual testing during development.

### Consumer entry point

`ThemeInitializer.init()` (`src/theme-initializer.ts`) is the single function consumers call:

1. Reads `showType`, `lang`, `theme` from URL params / HTML `data-*` attributes
2. Renders slide `<section>` elements into the DOM using LitHTML (or a custom `slidesRenderer`)
3. Registers `RevealTalkControlMarkdownPlugin` — wraps `RevealMarkdown`, injects all `marked` extensions
4. Registers `RevealTalkControlThemePlugin` — runs DOM transforms on the `ready` event
5. Calls `Reveal.initialize()`

Public API is re-exported from `src/index.ts`.

### Plugin split

| File                             | Plugin id               | Responsibility                                                                           |
| -------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------- |
| `src/theme-initializer.ts`       | —                       | Orchestration, LitHTML rendering, Reveal init                                            |
| `src/marked/tc-marked-plugin.ts` | `talk-control-markdown` | Wraps `RevealMarkdown`; registers marked extensions post-init (init resets the renderer) |
| `src/theme-plugin.ts`            | `talk-control-theme`    | `Reveal ready` hook: backgrounds, columns, copy-clipboard, data-type                     |

### Addons (`src/addons/`)

Each addon is a standalone module with its own `.spec.ts`:

| Addon                  | What it does                                                  |
| ---------------------- | ------------------------------------------------------------- |
| `tc-copy-clipboard`    | Adds a copy button to code blocks                             |
| `tc-custom-background` | Maps CSS class names on `<section>` to CSS background values  |
| `tc-data-type`         | Manages `data-type` (show type: `on-stage`, `training`, …)    |
| `tc-theme`             | Manages `data-theme` attribute                                |
| `tc-i18n`              | Manages `data-lang` and Markdown file path resolution         |
| `tc-multiples-cols`    | Post-processes column layout HTML                             |
| `tc-ui-config`         | Config panel opened with the `C` key                          |
| `tc-list-fragment`     | Transforms list items into reveal fragments                   |
| `tc-mermaid`           | Renders the ```mermaid diagrams (Mermaid vendored, on demand) |

### Marked extensions (`src/marked/`)

Custom `marked` extensions that parse non-standard Markdown into reveal-compatible HTML:

| Extension              | Syntax                                         |
| ---------------------- | ---------------------------------------------- |
| `marked-tc-admonition` | `:::note`, `:::warning` blocks                 |
| `marked-tc-bg`         | `<!-- bg:… -->` comments for slide backgrounds |
| `marked-tc-cols`       | Column layout syntax                           |
| `marked-tc-icons`      | Icon shorthand (e.g. `::icon-name::`)          |
| `marked-tc-qrcode`     | QR code generation                             |
| `marked-tc-mermaid`    | ` ```mermaid ` fence → diagram placeholder     |

### UI components (`src/ui/`)

LitHTML web components:

| Component                 | Role                   |
| ------------------------- | ---------------------- |
| `tc-talk-control-element` | Main wrapper element   |
| `tc-revealjs-element`     | reveal.js container    |
| `tc-configurator-element` | Config panel (`C` key) |
| `tc-tree-slides-element`  | Slide navigator        |

### Icon packs (`src/icons-config/`)

`feather-icons-pack`, `font-awesome-pack`, `material-symbols-pack` each export a `MarkedTcIconsOptions` object ready to pass as `tcMarkedOptions.fontIcons[n]`.

### SCSS (`src/scss/`)

`src/scss/index.scss` is the **Sass entry point** (module system: `@forward` / `@use`, no `@import`). Sass is only a facade: the `!default` variables of `theme/_config.scss` pre-fill `:root { --r-* }` (`theme/_reveal-settings.scss`) and `:root { --tc-* }` (`theme/_tokens.scss`); components only read `var(--…)`. Names are kebab-case, `$x-y` ↔ `--r-x-y` and `$tc-x-y` ↔ `--tc-x-y`. Only `_reveal-settings.scss` and `_tokens.scss` read the configuration. The CSS order of the `@use` list in `index.scss` is a contract (`src/scss/index.spec.ts`, `tests/contract`).

`src/scss/theme/vendor/` holds verbatim copies of the reveal.js 6 theme template and the highlight.js a11y themes, so the entry compiles in a consumer project without `loadPaths` (reveal.js does not export its Sass). Never edit them: `npm run sass:vendor-sync`. On Dependabot bumps of reveal.js / highlight.js, `.github/workflows/sass-vendor-sync.yml` runs it and pushes the result to the PR (needs the Dependabot secret `VENDOR_SYNC_TOKEN`, otherwise it only warns).

`scripts/copy-scss.ts` (run by `postbuild`) ships `src/scss/**/*.scss` to `dist/scss/`, exported as `./scss` only (condition `sass`; the inner files are private, their paths are not an API). Its contract is `tests/contract/dist-scss.contract.ts`, the consumer path (`NodePackageImporter`, `with (...)`) is checked in `e2e/packed-install.spec.ts` (Chromium only). The compiled CSS must hold no relative `url()` (a consumer's CSS would resolve it against its own path): images are inlined (`theme/specifics/_quotes-image.scss`). See `docs/sass.md`.

`src/index.scss` is the build entry (reveal.css + highlight.js tomorrow + the theme); the compiled output is `dist/talk-control-revealjs-theme.css`.

CSS cascade layers (#35, `docs/layers.md`): everything is in `@layer tc`, in the sub-layers `guards`, `reveal`, `highlight`, `theme`, and `tc-override` is declared empty for the consumer (`theme/_layers.scss`, emitted once, first). The only `!important` of the theme live in `theme/_guards.scss` (`tc.guards`, declared before `tc.reveal` because for `!important` the earliest layer wins) plus the reduced-motion guard: never add one elsewhere. Contract: `tests/contract/layers.contract.ts`; behaviour: `e2e/layers.spec.ts`, `e2e/columns.spec.ts`.

### Demo loop (`demo/`)

`scripts/prepare-demo.ts` copies `dist/` into `demo/web_modules/`. `npm run start` chains three parallel processes: `_on-change:build` (rebuild on `src/` change) → `_on-change:copy` (copy `dist/` to `demo/` on change) → `_serve` (a Vite dev server rooted on `demo/`, configured in `vite.demo.config.ts`: port 4242 or the next free one, full reload when `demo/web_modules` or `demo/markdown` change, `server.proxy` available for demos that call a backend).

## Conventions

### Commit messages

Conventional commits, in English, no Gitmoji:

```
feat | fix | docs | style | refactor | perf | test | chore | ci | build | revert | BREAKING CHANGE | WIP
```

### Tests

Vitest. Use `describe`/`it`, `beforeEach`/`afterEach`, `expect`. Mock with `vi.fn()`, `vi.spyOn()`, `vi.mock()`, `vi.clearAllMocks()` — only when necessary.

Functions exposed only for tests are exported under a `_internals` guard:

```ts
export const _internals =
    typeof process !== 'undefined' && process?.env?.NODE_ENV === 'test'
        ? { _myPrivateFunction }
        : undefined;
```

### TypeScript

Strict mode. `ES2020` target. `experimentalDecorators` enabled (required by LitHTML). `noUnusedLocals` and `noUnusedParameters` enforced.

### Architecture decisions

Structuring decisions are recorded as Architecture Decision Records (ADRs) in `docs/adr/`, see [`docs/adr/README.md`](docs/adr/README.md) for the full process.

- Read `docs/adr/` before reconsidering a structuring choice (a dependency, a public output format, a public API contract, a cross-cutting convention) — the context and trade-offs behind it are likely already recorded.
- Create an ADR from [`docs/adr/0000-template.md`](docs/adr/0000-template.md) for any new structuring decision, and add it to the index in the same pull request.
- Never edit an **accepted** ADR to reflect a change of mind — create a new ADR that supersedes it instead.

## Epics

Work is organized in epics, tracked in [`docs/epics/`](docs/epics/README.md). Before working on an issue, read `docs/epics/README.md` and the epic file that lists it: they hold the decisions already taken and the next action.

- **One issue = one pull request.** An issue too big for one pull request is split into child issues when you start it.
- Update the epic file in the same pull request: status, pull request number, decisions, next action.
- TalkControl is agnostic of downstream themes: never name a consumer theme in code, docs, demo or issues. Say "light deck", "dark deck", "custom theme".

## AI tooling

This repo ships configuration for several agent tools (Claude Code, Gemini CLI, opencode, `.agents/`-compatible tools). Two rules keep it maintainable:

### Skills — single source of truth

`.agents/skills/` is the **canonical source** for agent skills. The copies under `.claude/skills/`, `.gemini/skills/` and `.opencode/command/` are **generated** (they carry an `AUTO-GENERATED` banner) — never edit them directly.

```bash
npm run agents:sync   # regenerate tool-specific copies from .agents/
npm run agents:check  # verify copies are in sync (runs in CI, fails on drift)
```

To change a skill: edit the file under `.agents/skills/`, run `npm run agents:sync`, commit source + generated copies together. The manifest lives in `scripts/sync-agents.ts`.

### Post-edit formatting hook — single implementation

`.hooks/post-file-change.sh` is the shared formatter: it lints and formats **only the changed file** when it matches `src/**/*.{ts,scss}`. Every tool-specific hook config (`.claude/settings.json`, `.agents/hooks.json`, `.gemini/settings.json`, `.opencode/plugin/auto-format.ts`) is a thin adapter that extracts the file path and calls this script. Change formatting behavior in the script, not in the adapters.

# Epics

Working files that let any session, human or AI, resume exactly where the previous one stopped. An epic groups the issues of one line of work and records what is decided, what is done and what comes next.

## How to use

1. Read this file, then the epic file of the issue you are about to work on.
2. Work on **one issue at a time, and one issue = one pull request**. If an issue is too big for one PR, split it into child issues first, when you start it and not before.
3. In the same pull request, update the epic file: status of the issue, pull request number, decisions taken, next action.
4. Once the pull request is merged, set the status to `done`.

Statuses: `todo`, `in progress`, `in review`, `waiting` (blocked by another issue or by a third party), `done`.

## Conventions every epic inherits

- **Tests first**: write the test, check that it fails, then write the code.
- **Each pull request is complete**: documentation, a demo slide followed by one "Code to produce / Markdown" slide (one how-to per demo, variants are played in the demo), and an end-to-end test.
- **One pipeline before every push**: lint, prettier, `agents:check`, unit tests, build, contract tests, then the end-to-end suite alone, read in full.
- **Vocabulary**: TalkControl knows no downstream theme. Never name a consumer theme in code, docs, demo or issues. Say "light deck", "dark deck" and "custom theme".
- **Colors**: the shared palette custom properties `--tc-<name>`, `--tc-<name>-contrast` and `--tc-<name>-edge`. Text must reach 4.5:1 and borders and lines 3:1, checked by an automatic test.
- **Browsers**: end-to-end tests run on Chromium and Firefox, and WebKit is added by the safety-nets epic.
- **Publishing**: nothing is published to npm by an agent, releases are the maintainer's.
- **Git**: conventional commits in English; pull request bodies in French (Contexte, Changements, Vérification) and `Refs #N`, never `Fixes`.

## Index

| Epic                                        | Goal                                                                          | Issues                 | Next action              |
| ------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------- | ------------------------ |
| [Safety nets](./safety-nets.md)             | complete accessible demo, automatic checks so that manual checks stay minimal | #169, #170, #174, #177 | #169 (#168 is done)      |
| [Mermaid](./mermaid.md)                     | diagrams in the colors and style of the deck, drawn step by step              | #162, #167             | after safety nets        |
| [Components](./components.md)               | cards, and research on further components                                     | #136, #172, #178       | after the shared palette |
| [Reveal options](./reveal-options.md)       | reveal options from the code and in the configurator                          | #67                    | review PR 2 of #67       |
| [Skills and agents](./skills-and-agents.md) | how-to skills shipped in the package, UX and UI agents for the team           | #141, #166             | after components         |

## Template of an epic file

```markdown
# <Epic name>

## Goal

## Issues

| Issue | What | Status | Pull request | Next action |

## Decisions

- YYYY-MM-DD, #issue: decision.

## Resume here
```

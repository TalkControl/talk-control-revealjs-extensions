# Epic: skills and agents

## Goal

Make TalkControl easy to use for AI assistants: how-to skills shipped in the package with an installer, and, for the team, agents that judge the visual quality and watch graphic trends.

## Issues

| Issue | What                                                             | Status  | Pull request | Next action                                          |
| ----- | ---------------------------------------------------------------- | ------- | ------------ | ---------------------------------------------------- |
| #141  | Skills to produce beautiful decks; UX and UI agents; trend watch | waiting |              | after components; order the work with the maintainer |
| #166  | Multi-tool plugins, how-to skills, mapping table, installer      | waiting |              | waits for #141                                       |

## Decisions

- 2026-11-30, #141: skills live in `.agents/skills/` of this repository and are embedded in `dist`; the installer is part of #166; multi-tool format.
- 2026-11-30, #141: what is shipped to users (syntax and layout skills, installer) is separated from what is for the team (UX and UI agents, trend watch, maintenance skills such as `release` and `addon-scaffold`). Shipped skills go in `.agents/skills/published/`, agents in `.agents/agents/`, generated to the other tools by `agents:sync`.
- 2026-11-30, #141: the trend watch is a dated note in `docs/design/`, read by the maintainer.
- 2026-11-30, #166: Markdown mapping table readable by humans, several small skills, versioning stated for each skill, formats checked tool by tool.

## Resume here

Waits for the components epic.

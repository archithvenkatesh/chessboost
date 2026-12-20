# Contributing

## Branches

- `main` is always deployable; CI must be green.
- Work on a branch: `feat/<short-name>`, `fix/<short-name>`, `content/<opening-id>-<what>`, `docs/<what>`.
- One topic per branch. Content and code changes go in separate pull requests when possible.

## Commits

- Imperative subject under 72 characters: `Add Leningrad Dutch course`, `Fix arrow colour in light theme`.
- Explain why in the body when it is not obvious.

## Pull requests

1. `npm run check` passes locally.
2. Fill in the pull request template, including screenshots for UI changes (1440px and 390px, light and dark).
3. Content pull requests need one review from someone who plays the opening, or an engine report.
4. Squash-merge into `main`.

## Working with AI agents

Agents follow [AGENTS.md](AGENTS.md). When two people use agents on the repo at the same time:

- Claim ROADMAP items before starting, so two agents do not do the same work.
- Keep pull requests small. Content files are one per opening, so two agents can work on different openings without conflicts.
- Never let an agent rename published ids or add dependencies; reviewers should reject both.

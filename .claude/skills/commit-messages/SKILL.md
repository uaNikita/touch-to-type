---
name: commit-messages
description: Rules for writing git and Mercurial (hg) commit messages in this project. Use this skill EVERY time you create a commit, write or suggest a commit message, amend/reword a commit, squash commits, or review commit history — regardless of whether the repo uses git or hg, and even if the user just says "commit this" without mentioning message rules.
---

# Commit Message Rules

These rules apply to **both git and Mercurial (hg)** commits. Conventional Commits is a message format, independent of the version-control system — use the same format whether committing with `git` or `hg` (this project uses git).

## Core principle: short, only what matters

A human reads this message, so keep it short and dense with signal. Include only information that helps a reader understand the change; leave everything else out.

- **Default to subject-only.** A body is the exception: add one only when the *why* is genuinely non-obvious from the subject, and keep it to 1–3 lines. A longer body is allowed only when it's really, really needed.
- Don't restate the diff, list every touched file, or explain the obvious.
- Cut filler ("this commit…", "some changes to…"). Every word should earn its place.
- Shorter is better — as long as it stays specific and concrete.
- When suggesting a message to the user, lead with the shortest version that works.

## Format

```
<type>(<scope>): <subject>

[optional body]

[optional footer]
```

Scope is optional. Body and footer only when they add real information.

## Subject rules

1. English only.
2. Imperative mood: "add", "fix", "remove" — not "added", "fixes", "removing".
3. Lowercase after the colon, no trailing period.
4. Max 72 characters for the whole first line.
5. Describe WHAT the change does, concretely. Bad: `fix: bug fix`. Good: `fix: prevent duplicate call records on retry`.
6. One logical change per commit. If the diff mixes a feature and unrelated cleanup, suggest splitting into separate commits.

## Types

| Type | Use for |
|------|---------|
| `feat` | new user-facing functionality |
| `fix` | bug fix |
| `refactor` | code change with no behavior change |
| `chore` | maintenance: cleanup, deps, configs, tooling |
| `docs` | documentation only |
| `test` | adding or fixing tests |
| `style` | formatting, whitespace, naming — no logic change |
| `perf` | performance improvement |
| `ci` | CI/CD pipelines |
| `build` | build system, packaging |

If several types fit, pick the one describing the *intent* of the change: a refactor that fixes a bug is a `fix`.

## Scope

- Lowercase, short module/feature name: `feat(auth): ...`, `fix(crm-form): ...`
- Skip it when the change is cross-cutting or the repo is small.

## Body (rarely needed)

- Explain WHY the change was made, not what (the diff shows what).
- 1–3 lines; longer only when it's really, really needed.
- Wrap lines at 72 characters.
- Separate from subject with one blank line.

## Footer

- Breaking changes: `BREAKING CHANGE: <description>` (or `!` after type: `feat!: ...`).
- Ticket references: `Refs: ABC-123`.

## Examples

Good:
```
feat(dialer): add auto-retry for dropped outbound calls
fix: prevent crash when CRM form has empty phone field
chore: remove unused legacy export scripts
refactor(dp): replace 2D table with rolling arrays
```

Bad:
```
Fixed some bugs.          → no type, past tense, vague
feat: Added New Feature.  → past tense, Title Case, trailing period
chore: misc               → says nothing about the change
```

## Before finalizing — checklist

- [ ] Type matches the intent of the change
- [ ] Subject is imperative, lowercase, ≤72 chars, no period
- [ ] Message is specific enough to be understood without the diff
- [ ] No body unless the why is non-obvious — and then 1–3 lines
- [ ] Mixed unrelated changes → proposed a split

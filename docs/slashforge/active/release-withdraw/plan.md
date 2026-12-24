# release-withdraw — Plan

## Approach
Add a short "Withdraw" section to the release guide, a `withdraw <version>` argument to the command, and a
date on new changelog entries.

## Global constraints
- Records only: no deploy, revert or rollback. Tags are never moved or deleted.
- Nothing changes without an explicit `yes`.
- Release guide stays at 200 lines or fewer. No version bump or release.

## Design
- **Options considered**
  - A note under the version's changelog entry: no new file, seen by anyone reading the changelog.
  - A separate `releases.md`: repeats what tags and the changelog hold.
  - Drop R7: leaves rollbacks unrecorded.
- **Decision** — the changelog note. It is the smallest thing that puts the rollback in repo history.
- **Interfaces** — `/slashforge-release withdraw <version>`. The note, one line under the entry's heading:
  `Withdrawn <YYYY-MM-DD>: <reason>. Rolled back to <version>.` The commit is `docs(release): withdraw <version>`.
- **Flow** — preflight (base clean and in sync, the tag and the changelog entry exist, not already
  withdrawn) → ask for what is missing → show the note and what the `yes` pushes → commit on
  `release/withdraw-<version>`, then a pull request or a direct push as the release flow does.

## Files
- Modify `templates/slashforge-workflow-release.md` — the Withdraw section and the dated entry in R2.
- Modify `templates/slashforge/release.md` — the argument.
- Modify `test/adlc.test.js`; regenerate `test/fixtures/claude-render`.
- Modify `docs/src/content/docs/commands/slashforge-release.md`, `README.md`, `CHANGELOG.md`.

## Risks & edge cases
- A `release/withdraw-<version>` branch must not count as an open release in preflight.
- Already withdrawn, no changelog, no entry or no tag: say so and change nothing.
- The reason is the user's text; it is written as given, on one line.
- Where pushing to the base publishes on its own, the gate says so, as a release does.

## Test strategy
Guide tests for the gate, the note format, untouched tags and the dated entry; `npm test`; docs build and
checks; code review; one live run in a practice project.

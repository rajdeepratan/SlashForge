# release-withdraw — Requirements

## Goal
The repo records when a release was withdrawn, so its history shows what shipped, when, and what was pulled.

## Problem
A release leaves a tag and a changelog entry. If it turns out broken and the user goes back to an earlier
version, nothing says so. This is R7 of the ADLC gap plan, reduced now that SlashForge does not deploy.

## Behaviour
- `/slashforge-release withdraw <version>` adds a note under that version's changelog entry:
  `Withdrawn <date>: <reason>. Rolled back to <version>.`
- It asks for the reason, and which version the user went back to, if they were not given. "Rolled back to" is
  left out when they did not roll back.
- It shows the exact note and what the `yes` pushes, and changes nothing without that `yes`.
- The note gets onto the base branch the same way a release does: a pull request where the repo needs one,
  else a direct push.
- A new release dates its changelog entry, in the file's existing style where it has one.

Example:

    ## [1.4.0] - 2026-12-20
    Withdrawn 2026-12-24: login failed for new users. Rolled back to 1.3.2.

## Constraints & out of scope
- It records only. It does not roll anything back, revert code or deploy.
- Tags are never moved or deleted. The next release still counts up from the last tag.
- No changelog, or no entry for that version, or no tag for it: say so and change nothing.
- No new file format. No version bump or release of SlashForge.

## Success criteria
- [x] The release guide describes `withdraw`, its gate and the note's format, and never touches a tag.
- [x] Without a `yes`, nothing changes.
- [x] A new release's changelog entry carries the date.
- [x] A live run in a practice project records a withdrawal and leaves the tags as they were.
- [x] The docs site, README and CHANGELOG describe it.

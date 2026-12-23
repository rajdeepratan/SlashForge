# Docs: how SlashForge works - Plan

## Design
Options: longer existing pages, or two new pages. Chose two new pages so each answer has one home.
Diagrams: Mermaid adds a dependency and risks the lockfile trap, so ordered lists styled with CSS.

## Changes
- `guides/how-it-works.md`, `guides/folder-structure.md`, `nav.ts`, `site.css`.
- Stale text in the trust, code, investigate, review-pr, example-run, installation, troubleshooting and CLI pages, and the README.
- README and home page diagrams; CHANGELOG.

## Test strategy
`npm test`, docs build, five docs checks, a visual check per agent, both themes and mobile width.

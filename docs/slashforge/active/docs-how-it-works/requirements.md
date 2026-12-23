# Docs: how SlashForge works - Requirements

## Goal
A new reader can see what SlashForge installs, what appears in their repo and which command to run.

## Problem
The command pages explain each command, but no page shows the whole picture: there is no diagram and
no full folder view. Several pages also contradict the templates.

## Behaviour
- A "How it works" page with three diagrams and a command chooser.
- A "Folder structure" page with the trees for the selected agent.
- README and home page show a small version and link to the full pages.

## Constraints & out of scope
- No new docs dependency. Diagrams are HTML and CSS, readable as plain lists.
- Extension packs (PR #127) are not covered; whichever merges second updates the trees.
- No template or installer changes.

## Success criteria
- [x] One page shows what gets installed, what appears in the repo and which command to run.
- [x] No docs page contradicts the templates on paths or formats.
- [x] Every diagram reads as text in order.

# Readiness for the T2 recruiter test

## Intent and acceptance

- Two tabs of one browser no longer overwrite each other's saved changes.
- A rendering failure shows a recovery screen instead of a blank page.
- People are reminded not to enter real data before they reach the forms.
- Release, smoke check, rollback and incident steps are written down in `docs/RELEASE.md`.

- The hero illustration loads as a lighter copy (`src/assets/README.md`), the location select shows its arrow, and Vite is at 7.3.8.

## Design system

Reuses `.prototype-notice`, `.prototype-panel`, `.prototype-section` and Button. No new styles.

## Limits

Unsaved form text is not shared between tabs. The hosting provider is not chosen, so provider steps and a hosted rollback rehearsal are open.

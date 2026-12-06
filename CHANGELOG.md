# Changelog

Version scheme: `X.Y.Z-<letter>` — letters iterate small fixes/redeploys within
the same numeric version; numeric bumps reset the letter to `-a` for real
features/fixes. `package.json` holds the numeric version; `src/utils/version.js`
holds the full versioned string shown in the console.

## 0.3.0-a — 2026-10-22

- improve lectures permissions flow
- remove got-permissions suspense
- npm audit pass: drop @types/jest, upgrade typescript-eslint 7 to 8, refresh package-lock

## Pre-versioning history

Entries below come from the old version.js log, before versions were tracked.
Newest first. Dates are dd/mm/yyyy.

- 29/9/2026 - remove clone and some sorts, finish refactor filtering code, move study session and tests utils into separate file
- 22/9/2026 - refactor filtering code, move study session and tests utils into separate file
- 19/9/2026 - move date utils to separate file
- 16/9/2026 - fix session onSuccess bug with new array for mutation key
- 15/9/2026 - update react to 19.2, update to react query 5, with @tanstack/react-query, update some dependencies
- 09/9/2026 - update react to 19.2
- 08/9/2026 - update levels code, bumped max level to 10
- 03/9/2026 - update react to 18.3
- 04/8/2026 - FIX BUG, favorite lecture updates the lecture list for lectures with no progress yet
- 26/6/2026 - add progress bar to lecture screen, add some styles to the lecture screen
- 25/6/2026 - move amount can learn to lecture route, fix no kanji access bug
- 24/6/2026 - update vite to 8.1.0
- 23/6/2026 - finish adding progress bar to lecture buttons, fix bug with logged out user
- 15/6/2026 - add back kanji lectures
- 12/6/2026 - add favorite lectures filter
- 24/4/2026 - merge staging into develop
- 17/4/2026 - finish theme changes
- 6/4/2026 - move all user-data routes to api/v2 to work with path cookies
- 12/7/2025 - add proper support to read esp and jap example sentences from database
- 2/06/2025 - fix bug with studied amount, fix bug with session creation, add points to kanji cards

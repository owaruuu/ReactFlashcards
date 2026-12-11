# Changelog

Version scheme: `X.Y.Z-<letter>` — letters iterate small fixes/redeploys within
the same numeric version; numeric bumps reset the letter to `-a` for real
features/fixes. `package.json` holds the numeric version; `src/utils/version.js`
holds the full versioned string shown in the console.

## 0.3.5-a — 2026-12-11

- answer history (P-007 Part A): the last 5 answers per term (per direction)
  are stored inside the SRS level entry — zero backend change (the `/points`
  route writes `newPoints` wholesale) — and rendered as a 5-slot bar inside
  the term cards, oldest → newest: green = correct, yellow = "Ya casi"
  (still counts as a bad answer for the streak), red = incorrect, hollow =
  no record yet. Skip/continue never appends.
- one SRS write path: `getNextLevelInfo` (sessionUtils) is now the single
  source of level/nextDate/history math; `ReviewView.getNewPoints` delegates
  to it (the mirrored implementation and its dead `diffHours` are gone)
- instant hints for hard words (P-007 Part B): terms with 3+ wrong answers
  in a row show a masked hint on the QUESTION side, next to "Haz click para
  ver la respuesta" — the whole answer rendered, the non-revealed part as
  black squares, spaces visible. Escalates with the streak: 3 → 25%,
  4 → 50%, 5+ → 75% (capped so the hint can never BE the answer). Japanese
  flipped cards hint the word (the `term` field), never the kanji — the
  kanji (`extra`) is a memory helper, not the answer. Write mode excluded.
- dev-only debug param `?debugHistory=0,-1,1,0,0` injects a fake history
  through the real levels path and logs the streak/hint verdict
- fixed a pre-existing prop bug: `RecognizeKanjiCard`/`WriteKanjiCard`
  destructured `pointsInfo` while callers pass `levelsInfo`, so
  recognize/write review cards never showed the level badge
- kanji term card styles fix (term area position)

## 0.3.4-a — 2026-12-11

- keyboard controls for review sessions (P-006): Space / numpad 0 reveals the
  answer, 1/2/3 grade (leftmost = "1") or continue when the term was already
  seen, `f` toggles favorite and `m` toggles mute — a full mouse-free review
  loop
- new `useKeyboardBindings` hook (single window keydown listener; guards:
  key repeat, editable targets, disabled while the options modal is open,
  `preventDefault` on handled keys) with the shared `useReviewSessionKeys`
  wiring on top of it
- floating key-hint badges (`KeyHint`) on every keyboard-controlled control
  (reveal area, grade buttons, star/mute, next button), shared labels via
  `REVIEW_KEY_HINTS`, hidden on touch devices
- keyboard controls extended to the combined sessions (words + kanji) — the
  three session views share one key map, one decision logic and one label
  set, so they can't drift
- grade keys answer with or without the answer revealed (deliberate behavior
  change from the original plan)

## 0.3.3-b — 2026-12-10

- kanji lessons rework, Part B (P-005): smart-session panel on
  `/lectures/kanji` — two button groups (Reconocer / Escribir), each with
  Continuar + Nuevo estudio. Creating picks the 30 most-needed kanji
  across the sets matching the current JLPT filters
  (`selectKanjiCombinedItems` — cross-set dedupe by glyph, urgency order,
  shared `compareLevelsEntries`/`isPickable` extraction with the favorites
  combined session; unit-tested in `termSelection.test.js`, 17/17)
- kanji combined sessions stored on userData row 0 as
  `kanji_recognize_session` / `kanji_write_session` (one per direction, no
  backend change); `KanjiCombinedSessionView` renders recognize
  (`RecognizeKanjiCard`) or write (`WriteKanjiCard` with canvas) and writes
  each answer's SRS levels to the kanji's OWN lecture row
- smart study panel styles: removed the penguin icon from the section on
  both the favorites and kanji screens, and let the buttons flow in a row
  instead of a stacked column

## 0.3.3-a — 2026-12-10

- kanji lessons rework, Part A (P-005): recognize and write now study the
  SAME `kanjiList` of each kanji set ("one list, two directions", like the
  japanese/spanish sets); the word-based `termList` is ignored on the
  frontend (table untouched, no data migration)
- recognize userData attributes renamed to `recognize_kanji_session` /
  `recognize_kanji_data` / `recognize_kanji_levels` — the old word-id-keyed
  progress would collide numerically with kanji ids and corrupt the new
  recognize direction; old recognize data is left as ignored orphans.
  Write keeps its legacy `write_*` names so existing write progress keeps
  resolving. All attribute names route through
  `src/constants/studyAttributes.ts` (`getDirectionAttributes`)
- new `RecognizeKanjiCard` (kanji glyph → meaning) for the recognize
  review; recognize and write term-list tabs share a new `KanjiTermList`;
  "Lista Kanji" heading on kanji view; lecture buttons show `N Kanji` only
  with both progress columns totalling the kanjiList
- deleted 9 dead kanji files (`KanjiSetRoute`, `KanjiSetsListView`,
  `KanjisListView`, `KanjiRecognizeCard`, `KanjiItem`, `RecognizeTermList`,
  `WriteTermList`, `RecognizeItem`, `RecognizeTermCard`)

## 0.3.2-b — 2026-12-09

- bigger splash icon: regenerated `icon-maskable-512.png` with the art at
  75% of the canvas instead of 66% — the generated Android splash icon
  was too small with the classic safe zone; the round mask still does not
  touch the art
- header: the short version (`0.3.2-b`, parsed from the active
  `version.js` string) now renders below `-Renshuu-` in muted white
- removed the `/pwa-debug` route after phone testing (used once, served
  its purpose; `?showUpdating` and `?forceUpdate` still work) and removed
  the build-time sw version sync script after it broke same-version
  rebuilds on Render (see 0.3.2-a) — SW VERSION is now bumped by hand per
  the AGENTS.md procedure
- added `pwa-splash-preview.html` (repo root, throwaway) to preview the
  real Android splash layout while choosing colors

## 0.3.2-a — 2026-12-09

- PWA (P-004): the app is now installable and self-updating. `manifest.json`
  rewritten (Renshuu, standalone, app-blue theme), pengi icons generated
  into `public/icons/` by `scripts/generate-pwa-icons.mjs` (sharp added as
  a devDependency; re-run after changing the logo), and the `apple-*` meta
  tags added to `index.html` as the iOS install path
- service worker (`public/sw.js`): cache-only app shell — network-first
  navigations, cache-first same-origin GETs, cross-origin (API) responses
  untouched; opening the installed app checks for updates and auto-reloads
  behind an "Actualizando la app…" overlay (adapted from the peace tour
  project)
- service worker updates: the short `VERSION` constant in `public/sw.js`
  is bumped by hand as part of the version bump procedure (added to
  AGENTS.md); a build-time version-sync script was tried and dropped
  after it broke rebuilds of the same version. Updates reach installed
  apps even without the SW bump: network-first navigations deliver the
  fresh HTML and the version guard in `main.jsx` clears stale caches.
  Render build command stays `tsc && vite build`
- lecture data freshness: `useAllLecturesDataQuery` and `useLectureQuery`
  now refetch on window focus when data is older than 5 minutes
  (`LECTURE_STALE_TIME`); `useLectureQuery` had `staleTime: Infinity`,
  which made refetching impossible at all
- removed the stale CRA-era `predeploy`/`deploy` (gh-pages) scripts;
  deploys happen automatically on push to `develop` via Render
- tracker: created `DONE.md` (P-001 and P-003 moved there), corrected the
  P-002 ticks against the code, added P-004 (PWA plan) with a code
  splitting item

## 0.3.1-e — 2026-12-07

- `TermOptionsContainer` fix: removed the `hasQueryData === false`
  condition from the loading early-return, so the term options container
  renders as soon as the query succeeds even when the derived data check
  disagrees; `CombinedSessionView` no longer passes `hasQueryData`
- cleaned up leftover debug `console.log`s in `LecturesRoute` (kanji
  sets, lectures, fetch and setLectures responses)

## 0.3.1-d — 2026-12-07

- combined smart sessions for favorites (P-002 first pass): new selection
  logic in `termSelection.js` (`selectCombinedSessionItems` — both
  directions, 24h same-day hold, longest-studied-ago direction rule,
  max 30 terms) covered by 11 unit tests; jest and its babel/jsdom setup
  reinstalled after the audit pass had removed them
- favorites screen: the smart study button now creates a real session, a
  resume button shows the terms left in the active session, and the
  counters (`N de M terminos disponibles`) work at term level
- combined review screen (`/lectures/favorites/combined/study-session`):
  renders mixed japanese/spanish items in one session, with the review
  top control; each answer updates only the direction it practiced and
  keeps the global and per-lecture caches in sync
- storage: combined sessions saved server-side as `combined_session` on
  the `userData` row with `lecture_id = 0` (sentinel `COMBINED_LECTURE_ID`)
  — reuses the existing API, no backend change
- fixed: `lectureId` is now numeric everywhere (lectures and kanji sets
  are normalized on load), which un-broke the post-answer cache sync and
  the "already studied" skip UI in combined sessions
- SRS answer math extracted to `sessionUtils.getNextLevelInfo`

## 0.3.1-c — 2026-12-06

- the lecture "Volver" back button now returns to the screen the user
  came from: lecture buttons attach the current path as router `state`
  (`{ from: location.pathname }`), and the back button uses it with the
  previous kanji/lectures logic kept as fallback for direct links

## 0.3.1-b — 2026-12-06

- dropped the external SCSS-to-CSS conversion: `sass` installed as a
  devDependency and Vite now compiles the `.scss` files directly
- migrated all theme imports from `@import` to `@use ".../Styles/Theme"
  as *` (dart-sass modern syntax, no deprecation warnings)
- switched all component/route style imports to the `.scss` sources and
  deleted the 14 generated `.css` / `.css.map` artifact pairs (handwritten
  CSS kept: `Fonts.css`, bootstrap, TestScreen modules)
- moved the floating favorites button styles into `LectureList.scss`,
  using the `$stripes-orange` theme variable instead of a hardcoded color
- fixed kanji write practice view in mobile, removed `position: absolute` and fixed height.
- added new 'old' class to maintain the `position: absolute` for old flashcards  
- move  `.bookmarkIcon` class to `main.scss` so its applied globally

## 0.3.1-a — 2026-12-06

- new favorites screen at `/lectures/favorites` (with a `/favorites`
  redirect): bookmarked lectures reusing the same filters, ordering
  controls, and lecture buttons
- floating star button in the lower right corner: navigates to the
  favorites screen, shows a back arrow when inside it
- favorites list is ordered by "needs attention" by default (available
  terms first, oldest/never-studied lectures as tie-break, `byAttention`)
- removed the favoritos filter from the lectures screen, replaced by the
  dedicated favorites screen
- `LectureButtons` accepts a pre-filtered lecture list and a custom empty
  message
- tooling: pinned Node to 24.22.3, added the versioning workflow
  (CHANGELOG + AGENTS bump procedure) and the `TODO.md` plan tracker
  (P-001, P-002, P-003)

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

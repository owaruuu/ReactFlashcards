# TODO

New work tracker for this project, separate from the big refactor plan (which
lives in `refactor-notes/`). Add features/ideas here as short plans with
checkboxes; tick items as they are completed.

**Item IDs:** every item gets a `P-###` id (P for plan), assigned in order,
so plans can be referenced easily in conversation.

**Completed items** live in `DONE.md` (kept verbatim with their status line).
Currently there: P-001 (favorites focus screen), P-003 (SCSS fed to Vite),
P-006 (keyboard controls for review sessions).

---

## P-002 — Smart study sessions (combined directions)

**Goal:** one button that builds a study session combining both study
directions, powered by a shared term-selection function.

**Context / problem:**
- Today the app studies in one direction per session: `japones`
  (japanese -> spanish) or `spanish` (spanish -> japanese).
- That means a user can recognize a word when reading it in japanese but
  blank out when seeing the spanish side and trying to produce the japanese.
- Sessions of a single direction "kinda force" the user to stick to one
  direction and not practice the other.
- The app is spaced-repetition based: if a word already appeared in one
  direction today, seeing it in the other direction would be too easy — the
  second direction must not repeat the word for at least a day.

**Design:**
- New shared selection function: receives a list of terms, orders them by
  due-date and level using BOTH directions, and picks the first 30 to start
  a session (max session size logic now in
  `src/components/LectureScreen/TermListView/SessionControls.jsx`,
  `MAX_SESSION_SIZE = 30`).
- Where the term list comes from:
  - Lecture screen -> only that lecture's words.
  - Favorites screen -> all the favorites' words (the smart sets idea,
    absorbed here).
- One smart study button starts the combined session on both screens.
- Hide the existing 'new study session' button in the lecture screen to
  funnel users to the new combined button.
- A word that appears in one direction cannot appear in the other direction
  in the same session, and not for at least a day.
- Advanced mode: keep the existing separate direction buttons available for
  users who want to focus on one particular direction.

**Plan:**

- [x] Extract the term-selection logic out of `SessionControls.jsx` into a
  shared function that takes a term list (one implementation, reused
  everywhere). (`src/utils/termSelection.js` — `selectSmartTerms`,
  `byStudyUrgency`, `MAX_SESSION_SIZE`)
- [x] Extend the selection to consider both directions: order by due-date
  and level across `japones` and `spanish` session state, pick the first 30.
  (`selectCombinedSessionItems` — output items
  `{ termId, lectureId, direction }`, capped at 30 and shuffled; direction
  rule when both are due = studied longest ago, never-studied counts as
  oldest, tie falls to japanese; 24h same-day hold reconstructed from
  `studiedAt ~= nextDate - levelToHours(level - 1)`. Covered by
  `src/utils/termSelection.test.js` — 11 tests. Note: jest had been
  dropped in the audit pass; reinstalled jest + jsdom env + babel
  commonjs plugin.)
- [x] Enforce the exclusion rule: a term practiced in one direction is not
  selected in the other direction in the same session (and not for at least
  a day). (implemented: `studiedWithin24h` + `getStudiedAt` in
  `termSelection.js` — a term practiced in ANY direction within the last
  24h is held out of the combined session; covered by the
  `termSelection.test.js` tests)
- [ ] Add the combined smart study button to the lecture screen and hide the
  old 'new study session' button there.
- [x] Add the combined smart study button to the favorites screen (term list
  = all favorites' words). (functional: section between the filters and the
  list, counts available terms across ALL filtered favorites, and the
  button now creates the server-side `combined_session` on userData row 0
  via the existing `/user-data/studySession` route, then navigates to
  `/lectures/favorites/combined/study-session`)
- [ ] Keep the separate direction buttons as the advanced mode.
- [x] Rework session storage (DECIDED: server-side, and it needs NO backend
  change): the combined session is stored as the `combined_session`
  attribute of the `userData` row with `lecture_id = 0`
  (`COMBINED_LECTURE_ID` in `termSelection.js`) — the existing
  `/user-data/studySession` route is a generic upsert, so id 0 gets its
  own row. Read back via the existing `GET /user-data/0`. A later
  single-lecture combined session uses `combined_session` on that
  lecture's own row. Known side effects: the id-0 row appears in
  `getAllUserData` (traced: harmless to all consumers); when writing
  results via `/points` the `userSessions` table will show `lecture_id 0`
  (check the user-panel display later). (implemented: `SmartStudySection`
  writes row 0 via the generic upsert; `CombinedSessionView` reads and
  rewrites it through the same path)
- [ ] Combined-session routes: `/lectures/favorites/combined/study-session`
  for the favorites screen (done — `CombinedSessionView` placeholder reads
  the session from the userData row 0), and
  `/lectures/{lecture-id}/combined/study-session` for combined sessions
  started from a single lecture (pending).
- [ ] Deferred: a combined session should also remove its terms from any
  `{lang}_session` they are already in (needs a transactional write on the
  backend). For now terms already in a session show it in the UI and can
  be skipped.
- [x] Extend the review screen to render mixed-direction, multi-lecture
  sessions, writing level/`nextDate` results for the direction actually
  practiced on each term (never both). (first pass done:
  `CombinedSessionView` renders `NormalTermCard` per item with
  `flipped={direction === "spanish"}`, reuses `AnswerButtons` /
  `TermOptionsContainer` / skip `NextButton`; each answer writes the
  `{direction}_terms_levels` of the item's lecture via the existing
  `/points` route (session passed unchanged) plus the remaining
  `combined_session` on row 0, then syncs the global and per-lecture
  caches.)
- [ ] Review screen v2: the pieces skipped in the first pass —
  `ReviewPanel`, session-options modal, disappearing-card animation, kanji
  cards.
- [x] The favorites screen can trigger session creation with a cold
  per-lecture query cache; the create-session mutation does optimistic
  updates against that cache, so the new flow needs seeding from the
  global query or a different write path. (resolved: creation and the
  review screen write through the API functions directly and seed/update
  the row-0 and per-lecture query caches manually — `useLectureQuery` has
  `staleTime Infinity`, so both the post-create seed and the per-answer
  sync are required)
- [x] Verify with `npm run build` after each structural step. (re-verified
  09/12/2026: build passes, no type errors)

**Open questions / risks:**
- Level and next-date state is calculated per direction (`japones_session`,
  `spanish_session` with their own `lastReviewed`/`nextDate`). A mixed
  session must update each term's state for the direction actually
  practiced — never both. This is the main place the existing study-time
  calculations could break (session result mutation assumes one direction).
- Brand-new words (level 0) are always "due" in both directions and have no
  history to prefer either — need a deterministic rule for which direction a
  new word starts in (default `japones`?).
- Minimum 1-day gap: when selecting terms, check both directions'
  availability per term; if a term was practiced today in one direction,
  exclude it from the other direction's candidate set.

---

## P-004 — PWA: installable app + auto-update

**Goal:** installable home-screen app (Android + iOS) with an auto-updating
shell — fixes the "reopen the browser every time" pain on the phone. Same UX
as the peace tour project: auto-reload with an "Updating…" overlay, no
prompt.

**Approach:** hand-rolled, no `vite-plugin-pwa` (matches the peace tour
setup; the shell is ~90 lines we fully understand and the SW skips
cross-origin, so API/lecture responses are never cached).

**Design:**
- `public/manifest.json` rewritten (real name "Renshuu", standalone, theme
  colors from the app, `start_url: "/"`); old CRA-era manifest replaced.
  Generate `icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`,
  `apple-touch-icon.png` from the existing logo.
- `index.html`: `<link rel="manifest">`, `theme-color`, Apple meta tags +
  `apple-touch-icon` (iOS ignores most of the manifest).
- `public/sw.js`: version-keyed cache (`renshuu-v<VERSION>`), network-first
  for navigations, cache-first for same-origin GETs, skip non-GET and
  cross-origin; `skipWaiting` + `clients.claim`; old caches deleted on
  activate.
- `src/main.jsx` (prod only): register SW, `reg.update()` on
  open/visibility/focus, overlay + reload when a new worker installs while
  a controller exists, `controllerchange` reload, localStorage
  `APP_VERSION` guard + `?forceUpdate` escape hatch — using
  `src/utils/version.js` as the version source.

**Plan:**

- [x] Generate icons (192 / 512 / maskable-512 / apple-touch) into
  `public/icons/`. (done: `scripts/generate-pwa-icons.mjs` rasterizes the
  pengi telescope SVG onto the app blue — `sharp` added as a devDependency;
  re-run it after changing the logo)
- [x] Rewrite `public/manifest.json` and wire the manifest/meta tags into
  `index.html`. (real name/lang es/standalone/theme #1f9ae1; index.html got
  the manifest link, favicon link, theme-color and the apple-* meta tags)
- [x] Add `public/sw.js` adapted from the peace tour version. (network-first
  navigations, cache-first same-origin GETs, skips cross-origin + non-GET,
  skipWaiting/clients.claim, old caches deleted on activate)
- [x] Port the update-check + overlay logic into `src/main.jsx`, wired to
  `APP_VERSION`. (sync checks before render, register + `reg.update()`
  race, visibility/pageshow/focus re-checks, `controllerchange` reload,
  localStorage `renshuu:appVersion` guard, `?forceUpdate` in dev)
- [x] Lecture data freshness: enable `refetchOnWindowFocus` on the lecture
  queries with a `staleTime`. (both `useAllLecturesDataQuery` and
  `useLectureQuery` in `userDataQueryHook.js` — note `useLectureQuery`
  replaced `staleTime: Infinity`, which made refetching impossible; 5 min
  `LECTURE_STALE_TIME` shared const)
- [x] Decide: bump the SW `VERSION` constant manually alongside version
  bumps, or inject it at build time. (DECIDED: manual — the build-time
  sync script was dropped. It only bought the pre-paint update ceremony,
  and it had a real bug: on any rebuild of the same version the replace
  produced a byte-identical file, which the `updated === sw` guard
  misread as "line not found" and threw, breaking Render builds. Updates
  reach installed apps regardless via network-first navigations + the
  localStorage version guard; the hardcoded short VERSION in `sw.js`
  (bumped by hand per the AGENTS.md procedure) adds the overlay
  ceremony. Render build command stays `tsc && vite build`.)
- [x] Verify: `npm run build` + `vite preview`, install on phone, offline
  reopen, and a fake-update test (bump SW version → redeploy → reopen →
  overlay + reload). (partial: build passes, jest 11/11 passing on the
  affected utils — the `aws.test.js` ESM import failure is pre-existing on
  a clean tree; `vite preview` smoke test confirmed index/manifest/sw.js/
  icons all serve correctly. Deployed and phone-tested 10/12/2026)
- [x] Debug routes for testing the PWA screens: `/pwa-debug`
  (`src/routes/PwaDebugView.jsx`) shows live SW state (registration,
  controller, caches, stored vs app version) with buttons for
  `reg.update()`, the version-guard path, `?showUpdating` (the updating
  overlay — a query param, not a route, because it renders before React
  does), and a full PWA-state reset. Shared helpers moved to
  `src/utils/pwa.js` (`STORED_VERSION_KEY`, `clearCachesAndUnregister`).
  (used on the phone to check the update flow, then REMOVED on request —
  `PwaDebugView.jsx` and the route are gone; `src/utils/pwa.js` stays,
  main.jsx still uses it. `?showUpdating` / `?forceUpdate` still work)
- [x] Header version tag: the short version (`0.3.2-a`, parsed from the
  active `version.js` string) renders below `-Renshuu-` in muted white
  (`rgba($cloud-white, 0.6)`, Noto Serif 11px, inside the `h1` so the
  header grid is untouched).
- [x] Splash color preview: `pwa-splash-preview.html` at the repo root
  mirrors the Android splash (icon + manifest name over
  `background_color`, status bar strip in `theme_color`) with preset
  buttons; delete once the colors are final.
- [ ] Code-split the ~1 MB main bundle (`index-*.js` — Vite already warns
  about the 500 kB limit): dynamic `import()` for the heavy routes/views so
  the installed PWA's first open stays fast.

  Plan:
  - [ ] Measure before cutting: add `rollup-plugin-visualizer` as a
    devDependency, build with it, and read the treemap. Verify the
    hypothesis that `@dnd-kit/*` (TestScreen only) and
    `react-sketch-canvas` (WriteKanjiCard only) are the heavy private
    dependencies, and find anything unexpected.
  - [ ] Lazy-load the TestRoute subtree (`TestView`, `TryTestView`,
    `LastResultView`, `HighScoreView` — which pulls `@dnd-kit/*`) with
    `React.lazy` + a light `Suspense` fallback. React Router 6's
    `route.lazy` is the alternative hook point.
  - [ ] Lazy-load the kanji drawing card (`WriteKanjiCard`, which pulls
    `react-sketch-canvas`) or its whole subtree.
  - [ ] Verify: `npm run build` → compare main-chunk size against today's
    1,019 kB (314 kB gzip); run jest; click through the split routes in
    `vite preview` and confirm the SW caches the new chunks (cache-first,
    same as the shell).
  - [ ] Cache hygiene note (already discussed): split chunks are cleaned
    by the version guard / SW activate on version bumps — this plan
    depends on the "every deploy carries a version bump" discipline.

- [ ] (Related, bigger lever than JS) Fonts: `NotoSerif-VariableFont_wdth_wght`
  ships at 2.4 MB and `Gidugu` at 417 KB, fetched by the CSS when used.
  Consider `font-display: swap` and a subsetted Noto Serif (latin + the
  few japanese glyphs the UI needs) — likely more impact than all of the
  JS splitting combined.

**Notes / risks:**
- iOS needs the apple-meta path; the manifest alone is not enough for
  "Add to Home Screen" with icon/standalone there.
- Deploy: automatic on push to `develop` via Render. The Render build
  command MUST be `npm run build` (so the SW version sync runs) and the
  publish directory `dist`. The old CRA-era `predeploy`/`deploy` gh-pages
  scripts and the `gh-pages` devDependency were removed in 0.3.2-a.
- Worth checking on Render once deployed: SPA fallback for deep links
  (`/lectures/...` must serve `index.html`) and that `index.html`/`sw.js`/
  `manifest.json` are not served with long CDN cache headers — the update
  flow depends on them being revalidated.

---

## P-005 — Kanji lessons rework (normalized sets, smart sessions, writing UX)

**Goal:** turn the kanji section (always "beta") into the same "one list, two
directions" model as normal sets, add a smart-session panel to
`/lectures/kanji`, and fix the writing UX.

**Order matters:** normalize the data first (A), then the smart panel (B),
then the writing UX (C). A recognize session of "the 30 most needed kanji"
only makes sense once the study items *are* kanji.

**Context / current state (verified 10/12/2026):**
- Kanji sets carry **two different lists** (`LecturesRoute.insertSessionData`):
  `termList` (words that use the kanji) drives **"Reconocer"** (front = kana
  `extra`, back = `term - answer`); `kanjiList` (`{id, kanji, meaning}`)
  drives **"Escribir"**. So kanji sets are NOT "same list, two directions".
- Progress columns: `recognize_*` keyed by **word ids**, `write_*` keyed by
  **kanji ids**. `ReviewView` picks the pool per direction (`write` →
  `kanjiList`, everything else → `termList`).
- Reusable pieces: `selectSmartTerms` / `byStudyUrgency` / `MAX_SESSION_SIZE`
  in `src/utils/termSelection.js`; the combined-session precedent
  (`SmartStudySection` panel + row-0 storage + `CombinedSessionView`, i.e.
  P-002); SRS utils in `sessionUtils.js`.
- Backend needs **no code change** for any part: `getLessons` projects the
  whole `lecture` JSON from the `kanjiSets` table (content changes are pure
  DynamoDB data edits), and `updateDataForUserByLectureId` writes any
  `attributeName`.
- Writing UI (`WriteKanjiCard.jsx`): `react-sketch-canvas` at a fixed
  160×160, `strokeWidth 7`, white stroke over a `DashCross` guide, undo/clear,
  self-graded (no stroke checking — "Mostrar Kanji" reference SVG from
  CloudFront, then red/yellow/green). Tiny canvas + finger/mouse is the pain.

**Design — Part A: normalize kanji sets ("same list, two directions"):**
- A set contains **only** `kanjiList: [{id, kanji, meaning}]`; `recognize`
  and `write` both study that list.
- **Preserve existing `kanjiList` ids** so old `write_*` progress survives;
  word-keyed `recognize_*` progress dies (accepted).

**Design — Part B: kanji smart session panel on `/lectures/kanji`:**
- Panel like `SmartStudySection` with two button groups — Reconocer (see
  kanji → recall meaning) and Escribir (see meaning → write kanji), each with
  Continuar + Nuevo.
- Creating picks the 30 most-needed kanji across the sets matching the
  current filters (JLPT chips), reusing the selection logic.
- Sessions stored on userData row 0 as `kanji_recognize_session` /
  `kanji_write_session` (shape `{items, options, createdAt}`); **levels stay
  on each lecture's own row** — only the session lives on row 0.

**Design — Part C: writing interface UX** (self-grading stays, no stroke
checking; options ranked, pick incrementally):
- C1 big responsive canvas (recommended first, `min(90vw, ~420px)`),
  C2 rice-grid guides, C3 eraser toggle, C4 side-by-side reference on reveal,
  C5 (optional) trace/peek mode graded as "Aun no", C6 (optional) fullscreen
  mobile mode.

**Plan:**

Part A — normalize sets:

- [x] A1 data decisions (DECIDED 10/12/2026: leave the `kanjiSets` table
  untouched — `termList` stays in the server JSON but the frontend ignores
  it; no `legacyTermList` attribute, no DynamoDB migration). The id-collision
  problem is solved by RENAMING the recognize attributes instead of cleaning
  data: `recognize_session/terms_data/terms_levels` (word-id-keyed, would
  collide with kanji ids) → `recognize_kanji_session/recognize_kanji_data/
  recognize_kanji_levels` (fresh, start empty). Write keeps its legacy
  `_terms_` names (already kanji-id-keyed; renaming would orphan existing
  write progress). The mapping lives in
  `src/constants/studyAttributes.ts` (`getDirectionAttributes`).
- [x] A2 `LecturesRoute.jsx`: `insertSessionData` builds ONE `kanjiListObject`
  id map; recognize reads `recognize_kanji_*` from the userData rows
  (old `recognize_*` row attributes are orphans now), write keeps
  `write_*`. `termListObject` build dropped for kanji sets.
- [x] A2 `LecturesRoute.jsx`: `calculateAmountReady` — both amounts computed
  from `kanjiList` (mutes/levels per direction, counts identical).
- [x] A2 `LecturesRoute.jsx`: `getProgress` buckets both directions from
  `kanjiList` (recognize from `recognize_kanji_levels`).
- [x] A2 `KanjiSessionTabs.jsx`: both tabs receive `lecture.kanjiList`;
  recognize reads the renamed attributes.
- [x] A2 `ReviewView.jsx`: `termsDict` for `recognize` reads `kanjiList` too;
  every `${lang}_*` attribute literal replaced by a single
  `getDirectionAttributes(lang)` lookup (session reads, `fixSession`,
  points mutation, term options, card states).
- [x] A2 new `RecognizeKanjiCard`: front = kanji text glyph (TermCard-based,
  size capped like word cards), answer = meaning. (SVG variant not needed
  for now — text glyph is fine for recognition.)
- [x] A2 `LectureButton.jsx`: display becomes `N Kanji` (drop words count),
  both progress columns total `kanjiList`.
- [x] A2 `TermListView.jsx`: heading conditional — "Lista Kanji" on kanji
  view; recognize/write tabs share a new `KanjiTermList` (replaces
  `RecognizeTermList`/`WriteTermList`; `WriteItem` grew a `language` prop).
- [x] A2 dead-code sweep (confirmed zero importers, deleted, build passes):
  `KanjiSetRoute.jsx`, `KanjiSetsListView.jsx`, `KanjisListView.jsx`,
  `KanjiRecognizeCard.jsx`, `KanjiItem.jsx`, `RecognizeTermList.jsx`,
  `WriteTermList.jsx`, `RecognizeItem.jsx`, `RecognizeTermCard.jsx` +
  their `main.jsx` imports.
- [x] A2 smoke test: both tabs render from the same list; recognize session
  shows kanji → meaning; old write progress still resolves on a studied kanji;
  recognize mute/star writes land in `recognize_kanji_data` (network tab).
  (done live 10/12/2026; `npm run build` passed)

Part B — smart panel:

- [x] B1 `selectKanjiCombinedItems(lectures, direction)` in
  `termSelection.js`: single fixed direction, items `{kanjiId, lectureId}`,
  muted/not-due filtered, **cross-set dedupe by glyph** (same kanji in
  several sets → keep the most urgent entry), urgency sort, cap 30, shuffle.
  (done 10/12/2026 — with shared-logic extraction so the P-002 and P-005
  flows can't drift: `compareLevelsEntries` backs both urgency comparators,
  `isPickable(data, levels, id)` replaces the duplicated muted+due checks,
  and the kanji functions read attribute names via
  `getDirectionAttributes`. `studyAttributes` converted from `.ts` to `.js`
  (JSDoc typedef) because jest/babel has no TS preset and termSelection is
  jest-tested — single source of truth for attribute names, no local
  duplicates)
- [x] B1 `countKanjiSmartTerms(lectures, direction)` — `{total, available}`
  per direction; no 24h hold needed in a single direction (the wait is
  already inside nextDate). (done 10/12/2026)
- [x] B1 unit tests: 6 new in `termSelection.test.js` — per-direction
  counting, muted/not-due exclusion (recognize state doesn't leak into
  write), glyph dedupe across sets, urgency under cap pressure, 30-item
  cap. (17/17 passing)
- [x] B2 routes `kanji/combined/:lang/study-session` (recognize|write) with
  `LoggedInRoute`; view = small `KanjiCombinedSessionView` adapted from
  `CombinedSessionView` (done 10/12/2026 — static segment ranks above
  `kanji/:lectureId`, no route conflict; invalid lang throws, same pattern
  as `HasActiveStudySession`)
- [x] B2 storage on userData row 0: `kanji_recognize_session` /
  `kanji_write_session` (shape `{items, options, createdAt}`), attribute
  name via the exported `kanjiCombinedSessionAttribute(direction)` helper
  in `termSelection.js` so the panel and view can't drift. No backend
  change. (done 10/12/2026)
- [x] B2 view: `KanjiCombinedSessionView` — items `{kanjiId, lectureId}`
  resolve against `AppContext.kanjiSets`; recognize renders
  `RecognizeKanjiCard`, write renders `WriteKanjiCard` with canvas
  ref/undo/reset plumbing (the reason for a dedicated view); answer flow
  mirrors P-002 (per-lecture points write with the direction session passed
  unchanged + row-0 shrink + global/per-lecture/row-0 cache syncs).
- [x] B2 handle emptied/expired active session gracefully; Continuar
  disabled when no items. (view renders "No tienes una sesion combinada de
  kanji activa" + link back)
- [x] B3 `KanjiSmartStudySection` in `LectureListView isKanjiView`, respecting
  the current filters (sets filtered with `kanjiFilterState` via the same
  `filterLectures` util the list uses); two button groups (Reconocer /
  Escribir), each Continuar + Nuevo estudio with availability counters;
  reuses `.smartStudySection` styles + small SCSS additions. (done
  10/12/2026)
- [x] B3 row-0 cache seeding after creation (the `queryClient.setQueryData`
  pattern from `SmartStudySection` — useLectureQuery staleTime matters).
- [x] B3 verify a combined session writes points back to the RIGHT lecture row
  (levels are per-lecture, session on row 0). (verified live 10/12/2026:
  smoke test passed — points to the right lecture's `recognize_kanji_*` /
  `write_*` levels, row-0 session shrinks, sessions per direction track
  independently, JLPT filters shape the counters)

Part C — writing UX:

- [ ] C1 responsive canvas sizing + `strokeWidth` scaled with it.
- [ ] C2 rice-grid guide (cross + lighter diagonals) replacing `DashCross`.
- [ ] C3 eraser toggle (react-sketch-canvas `eraser` prop); clean up the dead
  `strokeColor` state while in there.
- [ ] C4 side-by-side (or adjacent) reference on "Mostrar Kanji" so grading is
  a glance, not eye travel.
- [ ] C5/C6 trace mode / fullscreen mode — decide later, not blockers.
- [ ] Lazy-loading `WriteKanjiCard` is **already planned in P-004** (code-split
  item) — don't duplicate, coordinate.

**Work order:** A1 → A2 (+ dead-code sweep) → B1 → B2/B3 (recognize first,
write second) → C1+C2 → C3/C4 → C5/C6. One concern per commit, manual flow
test after each: login → `/lectures/kanji` → panel/set → session → answer →
levels move. `npm run build` as the safety net.

**Open questions / risks:**
- A1 (RESOLVED 10/12/2026): `termList` left in the table, ignored by the
  frontend; no `legacyTermList`, no DynamoDB migration. Id collisions solved
  with the `recognize_kanji_*` rename instead.
- B2: `KanjiCombinedSessionView` (recommended) vs bending `ReviewView` to
  multi-lecture data (more invasive).
- C5: trace/peek acceptable with the self-graded SRS, or skip?
- `LecturesRoute.jsx` derivations are also pending in the refactor plan
  (`refactor-notes/01-PROBLEMS.md` 2.10.a, memoization) — if that lands
  first, rebase Part A onto it.
- Old word-based recognize progress is lost by design — the kanji section has
  always been beta; no data migration for it.

---

## P-007 — Hard-word UX: last-5-answers bar + partial answer reveal

**Goal:** make hard-to-learn words visible and easier to rescue. Step 1:
track the last 5 answers per word (per direction) and show a 5-slot bar
inside the termCard, before the level badge — green square = correct answer,
red square = incorrect. Step 2: let the reveal action show one "part" of the
answer instead of the whole thing, applied automatically to words with 3
wrong answers in a row; the full reveal keeps its current behavior.

**Context / current state (verified 11/12/2026):**
- SRS state lives in `{direction}_terms_levels` as
  `{ [termId]: { level, nextDate } }`. Every graded answer rewrites the
  whole map through `/points`.
- **Backend needs NO change:** `transactWriteDataForUserByLectureId`
  (cognito-server `userDataModel.js`) writes `newPoints` wholesale into
  `pointsAttributeName` — no validation, no merging. Adding a third key to
  each level entry flows through untouched.
- The answer-write math is duplicated TODAY: `ReviewView.getNewPoints`
  and `sessionUtils.getNextLevelInfo` implement the same -1/0/+1 +
  `levelToHours` logic (the comment on the latter says "Mirrors the logic
  of ReviewView's getNewPoints"); `getNewPoints` also carries a dead
  `diffHours` variable. This duplication is where the history logic must
  NOT be duplicated (P-006 lesson: one place or the views drift).
- All three session views (`ReviewView`, `CombinedSessionView`,
  `KanjiCombinedSessionView`) share the wiring via
  `useReviewSessionKeys` (P-006) and each own a `showAnswer` toggle.
- Cards already receive the level entry as a prop (`levelsInfo`/
  `level`), so the bar needs no new data plumbing: `TermCard` renders
  `.points` ("nivel:X") from it; `WriteKanjiCard` has its own `.term
  write` layout (not TermCard-based) and renders the level badge
  separately.
- History accumulates only from deploy onward; the 3-wrong-streak
  auto-hint needs ≥3 graded answers post-launch before it triggers.

**Design — Part A: last-5-answers tracking:**
- History rides INSIDE the level entry: `{ level, nextDate, history }`
  where `history` is an array of the raw button values (`-2`, `-1`, `0`,
  `1`), oldest first, capped at the last 5 (append + slice(-5)). Storing
  raw buttons (not derived colors) keeps the color rules changeable later
  without data migration.
- What counts as what: `> 0` → green, `<= 0` → red. "Ya casi" (0) counts
  as incorrect — it never advances the SRS, which is exactly the "not
  memorizing" signal the bar exists to show. (open question below)
- Skip/continue (`null`) does NOT append — the user didn't answer.
- Display: `AnswerHistoryBar` renders 5 slots, oldest → newest left to
  right (the trend reads like a sentence), hollow slot for missing
  entries. Renders only when the entry has a history (old terms stay
  clean).

**Design — Part B: partial answer reveal:**
- Hint rule (proposed): multi-word answer → reveal the first word;
  single-word answer → reveal the first `ceil(25%)` characters, minimum
  1. One shared `getAnswerHint(answerText)` util so every card computes
  identically.
- Display (DECIDED): the whole answer is rendered on the question side —
  the hinted part readable, the rest masked with white squares ("□"),
  spaces kept visible so the word structure stays a hint by itself.
- Reveal flow (DECIDED, supersedes the two-stage proposal): NO new
  reveal state — the answer stays hidden/full as today, and reveal keeps
  revealing the whole answer. Hint-eligible terms show the hint
  INSTANTLY on the question side, next to the "Haz click para ver la
  respuesta" prompt (which must remain visible).
- Eligibility: `hasFailingStreak(history, 3)` — the last 3 recorded
  answers are all `<= 0`. Derived from history at render time; nothing
  extra is written at answer time.
- Scope: hint applies to words (japanese/spanish) and kanji recognize.
  Kanji write is excluded initially — a "partial kanji" has no obvious
  meaning (stroke count? radical?).

**Plan:**

Part A — history tracking + bar:

- [x] A1 `sessionUtils.js`: extend
  `getNextLevelInfo(currentLevel, button, previousEntry)` to also return
  `history` — new `recordAnswer` behavior: append the raw button value to
  the previous entry's history, cap at 5, tolerate absent history (old
  entries). This is the ONLY place answer history is computed. (helpers:
  `appendAnswerHistory` / `isCorrectAnswer` / `hasFailingStreak`)
- [x] A2 Refactor `ReviewView.getNewPoints` to delegate to
  `getNextLevelInfo` (delete the mirrored math and the dead `diffHours`).
  Before merging, diff the outputs of both implementations on
  -1/-2/0/1 × several levels — they must be identical (12h for wrong,
  `levelToHours(level-1)` for 0, `levelToHours(level)` for 1,
  `normalizeDate`, `getNewLevel` clamps). (the two implementations were
  line-for-line identical, so delegation is parity by construction;
  imports cleaned)
- [x] A3 Verify consumers tolerate the extra key: everything reading
  `{direction}_terms_levels` only uses `.level`/`.nextDate` (cards,
  `NextButton`/`getShortTime`, availability checks, SessionControls
  counters) — grep-verify, nothing selects on shape. (verified:
  `isPickable`/`getStudiedAt`/availability counters/`getComingTerms`)
- [x] A4 New `AnswerHistoryBar` component (in `LearnScreen/`, next to
  `TermCard`): 5 squares from the entry's history, green/red per the
  `> 0` rule, hollow for missing, renders nothing without history. Render
  inside `TermCard`'s `.term` (before the `.points` badge) and inside
  `WriteKanjiCard`'s `.term write` (same component — no drift).
- [x] A5 CSS: `.answerHistoryBar` styles in `Main.scss` next to the
  `.termCard` styles (square ~10px, gap, green/red/hollow variants).
- [x] A6 Unit tests (new `sessionUtils.test.js`, following
  `termSelection.test.js`): history append + 5 cap + absent-history
  tolerance; `<= 0 → red` classification; 3-streak eligibility helper
  (B2, write it here too). (15 tests; exact nextDate assertions pin the
  clock with `jest.useFakeTimers` because `normalizeDate` snaps to the
  08:00/17:00 slots)
- [x] A-extra: "Ya casi" (0) renders YELLOW in the bar but still counts
  as a bad answer for the streak (learner decision — stored raw buttons
  made it display-only; resolves the open question).
- [x] A-extra: debug param `?debugHistory=0,-1,1,0,0` (dev-only,
  `debugUtils.js`) injects a fake history into the current term through
  the real levels path and logs the failing-streak verdict. Also fixed a
  pre-existing prop bug found while wiring: `RecognizeKanjiCard` /
  `WriteKanjiCard` destructured `pointsInfo` while callers pass
  `levelsInfo` — recognize/write review cards never showed the level
  badge.
- [ ] A7 Manual: grade terms in all three views — bar fills in order,
  survives the combined-session cache syncs, skip/continue does not
  append, old terms (no history) show no bar, numpad/main keys and mouse
  produce the same entries.

Part B — partial reveal:

- [x] B1 `getAnswerHint(answerText)` in `sessionUtils.js`: the
  first-word / 25%-chars rule, min 1 char; returns the FULL answer string
  with the non-revealed part masked (`HINT_MASK_CHAR`, spaces kept
  visible). Unit tests: multi-word, single short word, long sentence,
  empty string, spaces preserved. (`getHardTermHint` wraps eligibility +
  hint in one call; mask is a swappable knob — learner swapped the white
  square for a black one ("■"), the test stays glyph-agnostic)
- [x] B2 Eligibility: `hasFailingStreak` (written with A6) computed in
  the TermCard-based wrappers (`NormalTermCard`, `RecognizeKanjiCard`) —
  they already hold the level entry AND the raw answer string, so the
  views stay untouched. Write mode excluded (no hint). (learner
  correction: for normal lectures the KANJI lives in `extra` and the
  japanese word (kana) is the `term` field — the flipped-card hint
  targets `termsDict[termId].term` only, never the extra; hinting the
  kanji would give the answer away. NOTE: kanji sets use the OPPOSITE
  convention — `extra` is the kana reading there)
- [x] B3 `TermCard` renders the hint on the QUESTION side, above the
  "Haz click para ver la respuesta" prompt (which must stay visible) —
  no new reveal state: `showAnswer` remains the hidden/full toggle and
  reveal keeps showing the whole answer (supersedes the `useAnswerReveal`
  state machine from the original plan).
- [x] B4 CSS: `.answerHint` styling in `Main.scss`.
- [x] B-extra: hint ESCALATION (learner request) — 3 fails in a row →
  25%, 4 → 50%, 5+ → 75% (history caps at 5 answers, so 75% is the
  ceiling). New `getFailingStreak` (counts the trailing incorrect
  answers) + `HINT_STEPS` table + `getHintFraction` in `sessionUtils.js`;
  `getAnswerHint` is fraction-parameterized: multi-word reveals
  ceil(fraction × wordCount) WORDS capped at wordCount - 1, single word
  reveals ceil(fraction × length) chars capped at length - 1 — the hint
  can never BE the answer. `getHardTermHint` escalates; the debug log
  now reports `streak N, hint: 25%/50%/75%/none`.
- [ ] B5 Manual: force the streak (or use `?debugHistory=-1,-1,-1`) —
  eligible terms show the hint instantly on the question side with the
  click prompt; non-streak terms unchanged; the already-seen continue
  path is unaffected; the debug log matches what renders.

**Open questions / risks:**
- Does 0 ("Ya casi") count as incorrect (red)? Recommended yes — it never
  advances the SRS, and a word always answered "ya casi" IS the target
  audience of this feature. Alternative: a yellow middle state (storing
  raw buttons keeps this open — only the display rule changes).
- Hint granularity: first-word vs percentage vs combined (proposed
  combined). Spanish direction trap: first word may be an article
  ("el/la/un") — a useless hint; if that bites, skip articles when
  picking the revealed word.
- Blur-remainder vs truncated string for the hint display: RESOLVED —
  masked squares (whole answer rendered, rest as "□").
- Two-stage reveal vs hint visible on the QUESTION side: RESOLVED — hint
  shows instantly on the question side; no new reveal state.
- History only accumulates post-launch: expect a quiet ramp-up (no bars,
  no auto-hints) until terms accumulate ≥1 / ≥3 graded answers.
- If the `ReviewView` split (refactor Phase 3) lands mid-work, A2's
  delegation to `getNextLevelInfo` shrinks what has to move — do A2
  early for exactly that reason.

**Work order:** A1 → A2 → A3 → A4+A5 → A6 → A7 → B1 → B2 → B3 → B4 → B5 →
B6. One concern per commit, manual flow test after each part, `npm run
build` as the safety net.



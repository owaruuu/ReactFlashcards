# TODO

New work tracker for this project, separate from the big refactor plan (which
lives in `refactor-notes/`). Add features/ideas here as short plans with
checkboxes; tick items as they are completed.

**Item IDs:** every item gets a `P-###` id (P for plan), assigned in order,
so plans can be referenced easily in conversation.

**Completed items** live in `DONE.md` (kept verbatim with their status line).
Currently there: P-001 (favorites focus screen), P-003 (SCSS fed to Vite).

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

- [ ] Generate icons (192 / 512 / maskable-512 / apple-touch) into
  `public/icons/`.
- [ ] Rewrite `public/manifest.json` and wire the manifest/meta tags into
  `index.html`.
- [ ] Add `public/sw.js` adapted from the peace tour version.
- [ ] Port the update-check + overlay logic into `src/main.jsx`, wired to
  `APP_VERSION`.
- [ ] Lecture data freshness: enable `refetchOnWindowFocus` on the lecture
  queries with a `staleTime` (the hooks disabled it only because dev logs
  were noisy — safe to turn on).
- [ ] Decide: bump the SW `VERSION` constant manually alongside version
  bumps, or inject it at build time.
- [ ] Verify: `npm run build` + `vite preview`, install on phone, offline
  reopen, and a fake-update test (bump SW version → redeploy → reopen →
  overlay + reload).

**Notes / risks:**
- iOS needs the apple-meta path; the manifest alone is not enough for
  "Add to Home Screen" with icon/standalone there.
- Deploy script mismatch to check before the first PWA deploy: `deploy`
  runs `gh-pages -d build` but Vite outputs `dist/`.

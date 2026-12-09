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
- [ ] Verify: `npm run build` + `vite preview`, install on phone, offline
  reopen, and a fake-update test (bump SW version → redeploy → reopen →
  overlay + reload). (partial: build passes, jest 11/11 passing on the
  affected utils — the `aws.test.js` ESM import failure is pre-existing on
  a clean tree; `vite preview` smoke test confirmed index/manifest/sw.js/
  icons all serve correctly. Remaining: deploy and test on the phone)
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

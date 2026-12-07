# TODO

New work tracker for this project, separate from the big refactor plan (which
lives in `refactor-notes/`). Add features/ideas here as short plans with
checkboxes; tick items as they are completed.

**Item IDs:** every item gets a `P-###` id (P for plan), assigned in order,
so plans can be referenced easily in conversation.

---

## P-001 — Favorites focus screen

**Goal:** a dedicated `/favorites` screen where the user focuses on the
lectures they care about. The list is presented from the lecture that needs
the most attention first to the one that needs it least.

**Context / problem:**
- The lectures list grows too large, so the `favoritos` filter was added
  (`src/utils/lectureButtonsUtils.js` — `filterLectures`, and the checkbox in
  `src/components/LectureList/components/FilterContainer.jsx`) to show only
  bookmarked lectures.
- Even the favorites list can grow big and it is hard to pick what to study.
  The screen should answer "what do I study next" by ordering itself.

**Design:**
- Floating star button in the lower right corner → navigates to `/favorites`.
- `/favorites` shows the bookmarked lectures (`bookmarked` flag) using the
  same filters and ordering controls as the lectures screen, and the same
  lecture buttons, so each lecture stays directly accessible.
- The list is ordered by "needs attention": lectures whose terms are the
  most due / lowest level come first. The ranking derives from the same
  due-date + level scoring that powers the smart study selection (P-002).
- The smart study button (P-002) lives on this screen too, passing ALL the
  favorites' words as the candidate term list.

**Plan:**

- [x] Add the `/favorites` route. (implemented as `/lectures/favorites` with
  a `/favorites` redirect)
- [x] Build the floating star button (lower right corner, navigates to
  `/favorites`).
- [x] Build the favorites screen: list of bookmarked lectures reusing the
  filters, ordering controls, and lecture buttons.
- [x] Order the list by "needs attention" using the shared due-date + level
  scoring (with P-002's function/logic). (first pass: `byAttention` in
  `lectureButtonsUtils.js`; to be absorbed by P-002's shared function)
- [x] Verify with `npm run build` after each structural step.

Status: DONE (v0.3.1-a, 06/12/2026). The favoritos filter was removed from
the lectures screen as part of this item.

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
- [ ] Enforce the exclusion rule: a term practiced in one direction is not
  selected in the other direction in the same session (and not for at least
  a day).
- [ ] Add the combined smart study button to the lecture screen and hide the
  old 'new study session' button there.
- [ ] Add the combined smart study button to the favorites screen (term list
  = all favorites' words). (functional: section between the filters and the
  list, counts available terms across ALL filtered favorites, and the
  button now creates the server-side `combined_session` on userData row 0
  via the existing `/user-data/studySession` route, then navigates to
  `/lectures/favorites/combined/study-session`)
- [ ] Keep the separate direction buttons as the advanced mode.
- [ ] Rework session storage (DECIDED: server-side, and it needs NO backend
  change): the combined session is stored as the `combined_session`
  attribute of the `userData` row with `lecture_id = 0`
  (`COMBINED_LECTURE_ID` in `termSelection.js`) — the existing
  `/user-data/studySession` route is a generic upsert, so id 0 gets its
  own row. Read back via the existing `GET /user-data/0`. A later
  single-lecture combined session uses `combined_session` on that
  lecture's own row. Known side effects: the id-0 row appears in
  `getAllUserData` (traced: harmless to all consumers); when writing
  results via `/points` the `userSessions` table will show `lecture_id 0`
  (check the user-panel display later).
- [ ] Combined-session routes: `/lectures/favorites/combined/study-session`
  for the favorites screen (done — `CombinedSessionView` placeholder reads
  the session from the userData row 0), and
  `/lectures/{lecture-id}/combined/study-session` for combined sessions
  started from a single lecture (pending).
- [ ] Deferred: a combined session should also remove its terms from any
  `{lang}_session` they are already in (needs a transactional write on the
  backend). For now terms already in a session show it in the UI and can
  be skipped.
- [ ] Extend the review screen to render mixed-direction, multi-lecture
  sessions, writing level/`nextDate` results for the direction actually
  practiced on each term (never both). (first pass done:
  `CombinedSessionView` renders `NormalTermCard` per item with
  `flipped={direction === "spanish"}`, reuses `AnswerButtons` /
  `TermOptionsContainer` / skip `NextButton`; each answer writes the
  `{direction}_terms_levels` of the item's lecture via the existing
  `/points` route (session passed unchanged) plus the remaining
  `combined_session` on row 0, then syncs the global and per-lecture
  caches. Skipped for v1: `ReviewPanel`, session-options modal,
  disappearing-card animation, kanji cards.)
- [ ] The favorites screen can trigger session creation with a cold
  per-lecture query cache; the create-session mutation does optimistic
  updates against that cache, so the new flow needs seeding from the
  global query or a different write path. (resolved: creation and the
  review screen write through the API functions directly and seed/update
  the row-0 and per-lecture query caches manually — `useLectureQuery` has
  `staleTime Infinity`, so both the post-create seed and the per-answer
  sync are required)
- [ ] Verify with `npm run build` after each structural step.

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

## P-003 — Drop the external SCSS-to-CSS conversion, feed SCSS to Vite directly

**Goal:** eliminate the compiled `.css` / `.css.map` artifacts and have Vite
compile the `.scss` files itself, so styles are always up to date without an
external watcher.

**Context / current state (verified):**
- There are 15 `.scss` files, each with a compiled `.css` + `.css.map`
  sibling sitting in the source tree (external watcher output — the css.map
  sources list includes the `.css` itself, typical of the VS Code Live Sass
  Compiler).
- Components import the **compiled `.css`**, not the `.scss` — so a SCSS
  edit does not reach the app until the external watcher recompiles.
  Affected imports: `App.css`, `Styles/Homepage.css`, `Main.css`,
  `Header.css`, `Forms.css`, `LectureList.css`, `LectureButton.css`,
  `UserPanelView.css`, `TermOptions.css`, `TermOptionButtonIcon.css`,
  `LectureScreen.css`, `ReviewScreen.css`, `OptionsModal.css`,
  `DismissableBanner/styles/styles.css`.
- `sass` is NOT installed: it only appears in package-lock.json as Vite's
  optional peer dependency. That is why Vite currently ignores the `.scss`
  files.
- Handwritten CSS that must NOT be deleted: `src/Fonts.css`, the
  `bootstrap/dist/css/bootstrap.min.css` import, and the TestScreen
  `*.module.css` files (they have no `.scss` siblings).

**Answer to "do I need to change vite version":** No. Vite 8 supports SCSS
natively; the only missing piece is the compiler package. `npm i -D sass`
(or `sass-embedded`) is enough.

**Plan:**

- [x] Add `sass` as a devDependency (Vite stays at ^8.1.0, no config change
  expected). (`sass` ^1.108.2)
- [x] Switch the 14 component/route `.css` imports that have an `.scss`
  sibling to import the `.scss` file directly. (15 statements across 13
  files, including the favorites view)
- [x] Delete the generated `.css` and `.css.map` files next to every
  `.scss` (14 pairs; `_Theme.scss` is a partial with no compiled output),
  keeping the handwritten CSS listed above.
- [x] Run `npm run dev` and `npm run build`; verify visual parity (theme
  colors come from `Styles/_Theme.scss` via `@import` in each file).
  (build passes with no Sass warnings; CSS output size unchanged at
  ~298.7 kB)
- [x] Decision point: the `.scss` files use `@import` for the theme, which
  modern dart-sass deprecates in favor of `@use`. Either accept the
  deprecation warnings for now or migrate the imports to `@use` as part of
  this plan. (migrated: all 10 theme importers now use
  `@use ".../Styles/Theme" as *`)

Status: DONE (2026-12-06). Note: new SCSS now compiles through Vite — no
external watcher needed. `FavoritesButton` still carries inline styles
that can be moved into `LectureButton.scss`/`LectureList.scss` when
polishing.

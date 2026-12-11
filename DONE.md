# DONE

Completed items moved out of `TODO.md` (newest first). Kept verbatim — the
checkboxes record the state at completion, and the status line says when.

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
- The answer-write math was duplicated at plan time:
  `ReviewView.getNewPoints` and `sessionUtils.getNextLevelInfo`
  implemented the same -1/0/+1 + `levelToHours` logic. This duplication is
  where the history logic must NOT be duplicated (P-006 lesson: one place
  or the views drift) — resolved by A2.
- All three session views (`ReviewView`, `CombinedSessionView`,
  `KanjiCombinedSessionView`) share the wiring via
  `useReviewSessionKeys` (P-006) and each own a `showAnswer` toggle.
- Cards already receive the level entry as a prop (`levelsInfo`/
  `level`), so the bar needs no new data plumbing.
- History accumulates only from deploy onward; the failing-streak
  auto-hint needs ≥3 graded answers post-launch before it triggers.

**Design — Part A: last-5-answers tracking:**
- History rides INSIDE the level entry: `{ level, nextDate, history }`
  where `history` is an array of the raw button values (`-2`, `-1`, `0`,
  `1`), oldest first, capped at the last 5 (append + slice(-5)). Storing
  raw buttons (not derived colors) keeps the color rules changeable later
  without data migration.
- What counts as what: `> 0` → green, `0` → yellow, `< 0` → red. "Ya
  casi" (0) counts as incorrect for the streak — it never advances the
  SRS, which is exactly the "not memorizing" signal the bar exists to
  show. (RESOLVED: yellow display + bad for the streak)
- Skip/continue (`null`) does NOT append — the user didn't answer.
- Display: `AnswerHistoryBar` renders 5 slots, oldest → newest left to
  right (the trend reads like a sentence), hollow slot for missing
  entries. Renders only when the entry has a history (old terms stay
  clean).

**Design — Part B: partial answer reveal:**
- Hint rule (implemented): the fraction depends on the failing streak —
  3 wrong in a row → 25%, 4 → 50%, 5+ → 75% (`HINT_STEPS` table). Multi-
  word answers reveal ceil(fraction × wordCount) WORDS; single-word
  answers reveal ceil(fraction × length) characters, minimum 1. Both
  capped one word/char short so the hint can never BE the answer.
- Display (DECIDED): the whole answer is rendered on the question side —
  the hinted part readable, the rest masked with squares (`■`), spaces
  kept visible so the word structure stays a hint by itself.
- Reveal flow (DECIDED, supersedes the two-stage proposal): NO new
  reveal state — the answer stays hidden/full as today, and reveal keeps
  revealing the whole answer. Hint-eligible terms show the hint
  INSTANTLY on the question side, next to the "Haz click para ver la
  respuesta" prompt (which remains visible).
- Eligibility: a trailing streak of incorrect answers
  (`getFailingStreak`/`getHintFraction`). Derived from history at render
  time; nothing extra is written at answer time.
- Scope: hint applies to words (japanese/spanish) and kanji recognize.
  Kanji write is excluded — a "partial kanji" has no obvious meaning.

**Plan:**

Part A — history tracking + bar:

- [x] A1 `sessionUtils.js`: extend
  `getNextLevelInfo(currentLevel, button, previousEntry)` to also return
  `history` — append the raw button value to the previous entry's
  history, cap at 5, tolerate absent history (old entries). This is the
  ONLY place answer history is computed. (helpers: `appendAnswerHistory`
  / `isCorrectAnswer` / `hasFailingStreak`)
- [x] A2 Refactor `ReviewView.getNewPoints` to delegate to
  `getNextLevelInfo` (delete the mirrored math and the dead `diffHours`).
  (the two implementations were line-for-line identical, so delegation
  is parity by construction; imports cleaned)
- [x] A3 Verify consumers tolerate the extra key: everything reading
  `{direction}_terms_levels` only uses `.level`/`.nextDate` — nothing
  selects on shape. (verified: `isPickable`/`getStudiedAt`/availability
  counters/`getComingTerms`)
- [x] A4 New `AnswerHistoryBar` component (in `LearnScreen/`): 5 squares
  from the entry's history, hollow for missing, renders nothing without
  history. Rendered inside `TermCard`'s `.term` (before the `.points`
  badge) and inside `WriteKanjiCard`'s `.term write` (same component —
  no drift).
- [x] A5 CSS: `.answerHistoryBar` styles in `Main.scss` next to the
  `.termCard` styles.
- [x] A6 Unit tests (new `sessionUtils.test.js`): history append + 5 cap
  + absent-history tolerance; classification; streak helpers; exact
  nextDate assertions pin the clock with `jest.useFakeTimers` because
  `normalizeDate` snaps to the 08:00/17:00 slots. (grew to 49 tests with
  Part B)
- [x] A-extra: "Ya casi" (0) renders YELLOW in the bar but still counts
  as a bad answer for the streak (learner decision — stored raw buttons
  made it display-only).
- [x] A-extra: debug param `?debugHistory=0,-1,1,0,0` (dev-only,
  `debugUtils.js`) injects a fake history into the current term through
  the real levels path and logs the streak/hint verdict. Also fixed a
  pre-existing prop bug found while wiring: `RecognizeKanjiCard` /
  `WriteKanjiCard` destructured `pointsInfo` while callers pass
  `levelsInfo` — recognize/write review cards never showed the level
  badge.
- [x] A7 Manual: bar fills in order across the views, survives the
  combined-session cache syncs, skip/continue does not append, old terms
  show no bar. (verified by the learner with the debug param and live
  grading while tuning the feature)

Part B — partial reveal:

- [x] B1 `getAnswerHint(answerText, fraction)` in `sessionUtils.js`;
  returns the FULL answer string with the non-revealed part masked
  (`HINT_MASK_CHAR`, spaces kept visible). (`getHardTermHint` wraps
  eligibility + hint in one call; mask is a swappable knob — learner
  swapped the white square for a black one ("■"), the test stays
  glyph-agnostic)
- [x] B2 Eligibility computed in the TermCard-based wrappers
  (`NormalTermCard`, `RecognizeKanjiCard`) — they already hold the level
  entry AND the raw answer string, so the views stay untouched. Write
  mode excluded (no hint). (learner correction: for normal lectures the
  KANJI lives in `extra` and the japanese word (kana) is the `term`
  field — the flipped-card hint targets `termsDict[termId].term` only,
  never the extra; hinting the kanji would give the answer away. NOTE:
  kanji sets use the OPPOSITE convention — `extra` is the kana reading
  there)
- [x] B3 `TermCard` renders the hint on the QUESTION side, above the
  "Haz click para ver la respuesta" prompt (which stays visible) — no
  new reveal state: `showAnswer` remains the hidden/full toggle and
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
- [x] B5 Manual: streak terms show the hint instantly on the question
  side with the click prompt; non-streak terms unchanged; the
  already-seen continue path unaffected; the debug log matches what
  renders. (verified by the learner with the debug param and live
  grading)

**Open questions / risks:**
- "Ya casi" as incorrect: RESOLVED — yellow display, still bad for the
  streak.
- Hint granularity: RESOLVED — combined rule (first word(s) vs percentage
  of chars) with escalation. Still open if it bites: the spanish-
  direction article trap ("el/la/un" as a revealed word is a useless
  hint).
- Hint display: RESOLVED — masked squares (whole answer rendered, rest
  as "■").
- Two-stage reveal vs hint on the QUESTION side: RESOLVED — hint shows
  instantly on the question side; no new reveal state.
- History only accumulates post-launch: expect a quiet ramp-up (no bars,
  no auto-hints) until terms accumulate ≥1 / ≥3 graded answers.
- If the `ReviewView` split (refactor Phase 3) lands later, A2's
  delegation to `getNextLevelInfo` shrinks what has to move.

Status: DONE (v0.3.5-a, 11/12/2026). Shipped across the three session
views: the last-5-answers bar and the instant escalating hint. The two
single knobs live in `sessionUtils.js`: `HINT_STEPS` (escalation
thresholds/fractions) and `HINT_MASK_CHAR` (the square glyph).

---

## P-006 — Keyboard controls for review sessions

**Goal:** study a full review session without touching the mouse — keyboard
drives reveal → grade → continue, plus favorite/mute. Key hints are shown as
small floating badges so the mapping is discoverable.

**Context (verified 11/12/2026):**
- All the needed handlers already live in `ReviewView.jsx`: `handleClick`
  (reveal toggle), `handleNextTerm(level | null)` (grade / continue),
  `onIconClick` (term options). No keyboard handling exists anywhere in
  `src/` yet — the first `keydown` listener will be new.
- Grade-button levels (`lowerButtons`/`higherButtons`: `-1/0/+1` and
  `-2/0/+1`) are private to `AnswerButtons.jsx`; keys 1–3 must read the same
  arrays the buttons render from — never hardcode levels in the key handler.
- The favorite/mute toggle rule (clicking the current value resets to `""`)
  lives inside `TermOptionButton.jsx`; the keyboard path must reuse it, not
  duplicate it.
- `TermCard` (the click-reveal area) is shared with the Learn screen, where
  keys won't work — key badges there must be opt-in via props.
- Interaction with the refactor plan (Phase 3, `ReviewView.jsx` split): do
  this BEFORE the split — it's additive and all handlers are in one file,
  the cheapest wiring moment.

**Design — key map:**

| Key | Phase | Action | Existing handler |
|-----|-------|--------|------------------|
| `Space` or `Numpad 0` | question (`showAnswer === false`) | Reveal answer | `handleClick` (toggle, reused as-is) |
| `1` `2` `3` (main row or numpad) | answer | Grade: leftmost→rightmost button | `handleNextTerm(level)` |
| `1` `2` `3` (same keys) | term already seen (`!isTermAvailable`) | "Continue" / skip | `handleNextTerm(null)` (NextButton behavior) |
| `f` | any | Toggle favorite (star) | `onIconClick(lang, termId, "highlighted")` |
| `m` | any | Toggle mute | `onIconClick(lang, termId, "muted")` |
| `Esc` (optional) | modal open | Close options modal | — |

- Use `event.key` (`"1"`, `"f"`, `"0"`, `" "`): one check covers `Digit1` and
  `Numpad1`. Caveat: numpad digits only produce `"1"`–`"3"` with NumLock on
  (with it off they send `"End"` etc.) — document, don't hack around it.
- Space must `preventDefault()` so the page doesn't scroll.

**Plan:**

Part 1 — keybinding hook (pure logic, no UI):

- [x] New `src/hooks/keyboardHook.js` (matches `*Hook.js` naming):
  `useKeyboardBindings({ enabled, bindings })` — one `keydown` listener on
  `window` in a `useEffect`; `bindings` is `{ [key]: handler }`.
- [x] Decide the dependency story consciously: re-register every render
  (cheap, always-fresh closures) or latest-ref pattern. (chose
  re-subscribe-per-render: handlers are always fresh closures over the
  caller's state, no ref plumbing)
- [x] Built-in guards inside the listener: ignore `event.repeat` (held-down
  keys must not grade a card five times); ignore when `event.target` is
  editable (`input`, `textarea`, `select`, `isContentEditable`); do nothing
  when `enabled === false`; `preventDefault()` for keys with default browser
  behavior (at least `" "`). (preventDefault applies to every HANDLED key,
  which also covers browser defaults like Space scrolling)

Part 2 — wire the actions in `ReviewView.jsx` (`enabled = !showModal`):

- [x] Extract the button config: export `lowerButtons`/`higherButtons` (or a
  `getButtonSet(level)` helper) from `AnswerButtons.jsx` so the rendered
  buttons and the key handler share one source of truth. (exported as data
  arrays `LOWER_BUTTONS`/`HIGHER_BUTTONS`/`MID_WAY_POINT` + `getButtonSet`;
  the component renders them via `.map()`)
- [x] Reveal: bind `" "` and `"0"` → `handleClick`.
- [x] Grades: bind `"1"`/`"2"`/`"3"` → `handleNextTerm(buttonSet[index].level)`
  when `showAnswer && isTermAvailable`. (changed while testing: grade keys
  answer with or WITHOUT the answer revealed — deliberate Anki-style
  behavior; the fix came from a "keys sometimes don't work" bug report)
- [x] Continue: same keys → `handleNextTerm(null)` when the term was already
  seen (exact `NextButton` behavior). (works pre-reveal too, matching the
  visible NextButton)
- [x] Favorite/mute: extract the toggle rule from `TermOptionButton.jsx`
  (current value → `""`) into a small shared helper (e.g. `src/utils/`), use
  it in both places. Keyboard path: read current state from
  `termsData[currentTermId]`, compute the new value, call `onIconClick`.
  (`toggleTermOptionState` in `utils.js`)
- [x] Deliberately unhandled: the `fixButton` ("Arreglar sesión") case when
  `validId === false` — keys do nothing there, mouse only.

Part 3 — floating key-hint badges:

- [x] New tiny presentational `KeyHint.jsx`: small badge absolutely
  positioned in a corner of its parent; parent needs `position: relative`.
  (landed in `Misc/`, not `ReviewView/` — `TermOptionButton` imports it and
  that folder is shared across screens)
- [x] CSS in the stylesheet that defines `.answerButton`: small rounded
  badge, muted border, ~0.7rem font; pick ONE corner and stay consistent.
  (`.keyHint` in `ReviewScreen.scss`, bottom-right everywhere — the answer
  buttons' top-right corner is taken by the level helper text)
- [x] Render hints only where the key actually works, passed via props, not
  hardcoded: reveal area (optional prop on `TermCard`, default `undefined`
  renders nothing — Learn screen shows no badge); `AnswerButton` `1`/`2`/`3`
  matching render order; star button `f`, mute button `m`; `NextButton`
  `1 / 2 / 3`. (reveal badge label is `Space / 0` — the `␣` glyph has
  unreliable font coverage in Noto Serif; the write-mode card has no badge
  yet)
- [x] Hide badges on touch devices (`@media (hover: none)`) — noise on mobile.

Part 4 — verification & bookkeeping:

- [x] Edge cases while implementing: modal open → bindings disabled
  (optionally `Esc` closes it); `write` mode — confirm Space doesn't collide
  with the canvas flow and the key-only loop works end-to-end; focused
  button + Space = native activation (verify `preventDefault()` covers it);
  rapid double-press of a grade key — keep parity with mouse behavior, no
  new guard unless testing shows a real problem.
- [x] Manual test the key-only loop in each mode (`japanese`, `spanish`,
  `write`, `recognize`): reveal with Space → grade with 1/2/3 → hit the
  already-seen case and continue with 1/2/3 → `f` star turns gold → `m`
  mutes the card → repeat until the session ends and navigates back.
- [x] Manual test: mouse-only flow unchanged (no regressions). Mobile
  spot-check: badges hidden, taps unaffected.
- [x] `npm run build` (safety net).
- [ ] Tests (optional): if the Vitest setup lands first (refactor plan §2.1),
  add a unit test for the hook (jsdom `fireEvent.keyDown`: guards + mapping).
  Manual testing is the gate until then.
- [x] Version bump via the normal procedure (real feature → numeric bump,
  letter resets to `-a`), with a `CHANGELOG.md` entry. (v0.3.4-a,
  11/12/2026)

Part 5 — combined sessions (added during implementation, 11/12/2026):

- [x] Extract `useReviewSessionKeys` + `REVIEW_KEY_HINTS` into
  `keyboardHook.js`: one key map, one decision logic (continue-when-seen,
  `getButtonSet` lookup, toggle guards) and one badge-label set shared by
  every review-like screen; `ReviewView` refactored onto it
  (behavior-preserving, including the answer-without-reveal gating).
- [x] Wire `CombinedSessionView` (words) and `KanjiCombinedSessionView`
  (kanji recognize/write) with the same controls + badges; keys disabled
  when there is no active session (`enabled: Boolean(currentItem)`).
- [x] `npm run build` passes after the wiring; shipped in v0.3.4-a.

**Notes / risks:**
- Numpad with NumLock off sends `"End"`/`"Home"` etc. — expected: keys do
  nothing. Documented, no workaround.
- The reveal is a toggle (`handleClick` flips state): pressing Space again
  after revealing re-hides the answer, same as clicking again today.
- Deferred to refactor Phase 3: if the `ReviewView` split lands before this,
  rebase the keyboard wiring onto wherever `handleClick`/`handleNextTerm`/
  `onIconClick` end up.

Status: DONE (v0.3.4-a, 11/12/2026). Keyboard controls live across all three
session views. Deferred: the optional hook unit test (needs the Vitest setup
from the refactor plan §2.1) and a key-hint badge on WriteKanjiCard's
"Mostrar Kanji" button (the reveal keys already work there).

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

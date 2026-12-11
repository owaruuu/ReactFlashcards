# DONE

Completed items moved out of `TODO.md` (newest first). Kept verbatim — the
checkboxes record the state at completion, and the status line says when.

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

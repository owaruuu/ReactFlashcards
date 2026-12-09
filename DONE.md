# DONE

Completed items moved out of `TODO.md` (newest first). Kept verbatim — the
checkboxes record the state at completion, and the status line says when.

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

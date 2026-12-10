/**
 * Per-lecture userData attribute names for each study direction.
 *
 * The kanji normalization (P-005, 2026-12) made recognize and write study
 * the SAME kanjiList of each kanji set. That broke the recognize attributes:
 * their old names (recognize_session, recognize_terms_data,
 * recognize_terms_levels) were keyed by WORD ids, and word ids collide
 * numerically with kanji ids, so the legacy word progress would attach to
 * the wrong kanji (corrupt levels/mutes, not just stale data). Those three
 * attributes got fresh `recognize_kanji_*` names and start empty.
 *
 * The write attributes keep their legacy `_terms_` names: they were always
 * keyed by kanji ids, so renaming them would orphan existing write progress.
 *
 * Every place that builds an attribute name from a direction string
 * (SessionControls, ReviewView, TermListView, guards, sort comparators,
 * termSelection) must go through getDirectionAttributes instead of
 * `${direction}_...` template literals.
 *
 * Plain .js (not .ts) on purpose: termSelection.js imports this and runs
 * under jest/babel, which cannot parse TS without an extra preset.
 */

/**
 * @typedef {Object} DirectionAttributes
 * @property {string} session `{direction}_session` — the active session
 *   `{terms, options, lastReviewed}`
 * @property {string} termsData mute/highlight map: id -> "muted" | "highlighted"
 * @property {string} termsLevels SRS levels map: id -> { level, nextDate }
 */

/**
 * @param {"japanese" | "spanish" | "recognize" | "write"} direction
 * @returns {DirectionAttributes}
 */
export function getDirectionAttributes(direction) {
    switch (direction) {
        case "recognize":
            return {
                session: "recognize_kanji_session",
                termsData: "recognize_kanji_data",
                termsLevels: "recognize_kanji_levels",
            };
        case "write":
            return {
                session: "write_session",
                termsData: "write_terms_data",
                termsLevels: "write_terms_levels",
            };
        case "spanish":
            return {
                session: "spanish_session",
                termsData: "spanish_terms_data",
                termsLevels: "spanish_terms_levels",
            };
        default:
            return {
                session: "japanese_session",
                termsData: "japanese_terms_data",
                termsLevels: "japanese_terms_levels",
            };
    }
}

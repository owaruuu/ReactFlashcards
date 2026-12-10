import { isAvailable, ONE_HOUR } from "./dateUtils";
import { levelToHours } from "./sessionUtils";
import { shuffleArray } from "./utils";
import { getDirectionAttributes } from "../constants/studyAttributes";

export const MAX_SESSION_SIZE = 30;

//sentinel lecture id for records that do not belong to a real lecture:
//the userData table stores the favorites combined session on the row
//lecture_id = 0
export const COMBINED_LECTURE_ID = 0;

/**
 * The userData row-0 attribute of the kanji combined session for a
 * direction (P-005): recognize and write keep ONE session each, so a
 * recognize session and a write session can both be active at once.
 * @param {"recognize" | "write"} direction
 * @returns e.g. "kanji_recognize_session"
 */
export function kanjiCombinedSessionAttribute(direction) {
    return `kanji_${direction}_session`;
}

/**
 * Urgency order between two levels entries: never-studied first, then
 * lowest level, then oldest next review date.
 *
 * Shared by the term comparator and the session-item comparator so the
 * combined sessions (P-002) and the kanji combined sessions (P-005) can
 * never drift apart.
 * @param {*} a levels entry `{ level, nextDate }` or undefined
 * @param {*} b levels entry `{ level, nextDate }` or undefined
 * @returns
 */
function compareLevelsEntries(a, b) {
    //never-studied entries go first
    if (!a && !b) {
        return 0;
    }

    if (!a) {
        return -1;
    }

    if (!b) {
        return 1;
    }

    if (a.level < b.level) {
        return -1;
    } else if (a.level > b.level) {
        return 1;
    }

    if (new Date(a.nextDate) < new Date(b.nextDate)) {
        return -1;
    } else if (new Date(a.nextDate) > new Date(b.nextDate)) {
        return 1;
    }

    return 0;
}

/**
 * Comparator factory: orders terms by study urgency — never-studied terms
 * first, then lowest level, then oldest next review date (ascending).
 * @param {*} levelsData map termId -> { level, nextDate }
 * @returns
 */
export function byStudyUrgency(levelsData) {
    return (a, b) => compareLevelsEntries(levelsData[a.id], levelsData[b.id]);
}

/**
 * Selects the terms to study for a smart session: excludes muted terms and
 * terms whose next review date has not arrived yet, orders the rest by
 * urgency and takes up to MAX_SESSION_SIZE.
 * @param {*} terms array of term objects (with .id)
 * @param {*} levelsData map termId -> { level, nextDate }
 * @param {*} termsData map termId -> "muted" | "highlighted" | undefined
 * @returns ordered array of up to MAX_SESSION_SIZE term objects
 */
export function selectSmartTerms(terms, levelsData = {}, termsData = {}) {
    const availableTerms = terms.filter((term) => {
        return (
            termsData[term.id] !== "muted" &&
            isAvailable(levelsData[term.id]?.nextDate)
        );
    });

    return availableTerms
        .toSorted(byStudyUrgency(levelsData))
        .slice(0, MAX_SESSION_SIZE);
}

/**
 * True when the term is due in this direction: never studied, or its
 * next review date has already passed.
 */
function isDirectionDue(levelsEntry) {
    return !levelsEntry || isAvailable(levelsEntry.nextDate);
}

/**
 * True when the item can be picked for a smart session in a direction:
 * not muted in that direction and due (never studied, or its next review
 * date has already passed). Shared by the combined sessions (P-002) and
 * the kanji combined sessions (P-005).
 * @param {*} data direction terms_data map (mute/highlight states)
 * @param {*} levels direction terms_levels map (SRS entries)
 * @param {*} id the term or kanji id
 */
function isPickable(data, levels, id) {
    return data[id] !== "muted" && isDirectionDue(levels[id]);
}

/**
 * True when the term was practiced in this direction within the last 24
 * hours, so the same-day exclusion of the combined session still applies.
 *
 * The exact study time is not stored per term, so it is approximated from
 * the stored state: studiedAt ~= nextDate - levelToHours(level - 1). This
 * is exact for the green/middle answer buttons and slightly conservative
 * for the 12h wrong-answer case.
 */
function studiedWithin24h(levelsEntry) {
    if (!levelsEntry || isAvailable(levelsEntry.nextDate)) {
        return false;
    }

    const studiedAt = getStudiedAt(levelsEntry);
    return new Date().getTime() - studiedAt <= 24 * ONE_HOUR;
}

/**
 * Reconstructs (approximately) when the term was last studied in a
 * direction: studiedAt ~= nextDate - levelToHours(level - 1). A direction
 * that was never studied returns -Infinity, so it always counts as the
 * "oldest" when comparing study times.
 */
function getStudiedAt(levelsEntry) {
    if (!levelsEntry) {
        return -Infinity;
    }

    const nextDate = new Date(levelsEntry.nextDate).getTime();
    return nextDate - levelToHours(levelsEntry.level - 1) * ONE_HOUR;
}

/**
 * Counts, across a set of lectures, the terms the combined smart session
 * could pick. Terms are counted once, independent of direction:
 *
 * - total: every term that is not muted in BOTH directions (a term muted
 *   in one direction is still studyable in the other)
 * - available: at least one non-muted direction is due, AND the term was
 *   not practiced in any direction within the last 24 hours (the same-day
 *   exclusion). A word whose other direction has its own longer wait
 *   stays out naturally through its nextDate.
 *
 * @param {*} lectures array of filled lectures (with termList and the
 *   japanese/spanish terms levels and data maps)
 * @returns {total, available}
 */
export function countSmartStudyTerms(lectures) {
    let total = 0;
    let available = 0;

    lectures.forEach((lecture) => {
        const japaneseLevels = lecture.japanese_terms_levels ?? {};
        const spanishLevels = lecture.spanish_terms_levels ?? {};
        const japaneseData = lecture.japanese_terms_data ?? {};
        const spanishData = lecture.spanish_terms_data ?? {};

        lecture.termList.forEach((term) => {
            const japaneseMuted = japaneseData[term.id] === "muted";
            const spanishMuted = spanishData[term.id] === "muted";

            //muted in both directions is out of the smart study
            if (japaneseMuted && spanishMuted) {
                return;
            }

            total += 1;

            const japanesePickable = isPickable(
                japaneseData,
                japaneseLevels,
                term.id,
            );
            const spanishPickable = isPickable(
                spanishData,
                spanishLevels,
                term.id,
            );

            if (!japanesePickable && !spanishPickable) {
                return;
            }

            //due in at least one direction, but held back if it was
            //practiced in any direction within the last 24 hours
            const japaneseHold = studiedWithin24h(japaneseLevels[term.id]);
            const spanishHold = studiedWithin24h(spanishLevels[term.id]);

            if (!japaneseHold && !spanishHold) {
                available += 1;
            }
        });
    });

    return { total, available };
}

/**
 * Builds the item list for a combined-direction session: scans the term
 * pool of every lecture and returns up to MAX_SESSION_SIZE items shaped
 * { termId, lectureId, direction }, shuffled.
 *
 * A term enters the session once, in ONE direction:
 * - the direction must be pickable: not muted in that direction and due
 *   (never studied or nextDate already passed)
 * - the term must not have been practiced in ANY direction within the
 *   last 24 hours (same-day exclusion)
 * - when both directions are pickable, the one studied longest ago wins
 *   (never-studied counts as the oldest; a tie falls to japanese)
 *
 * Items are ordered by urgency before the cap: never-studied first, then
 * lowest level, then oldest next review date.
 *
 * @param {*} lectures array of filled lectures (with termList and the
 *   japanese/spanish terms levels and data maps)
 * @returns array of { termId, lectureId, direction } items
 */
export function selectCombinedSessionItems(lectures) {
    const candidates = collectCandidates(lectures);

    const items = candidates
        .toSorted(byCandidateUrgency)
        .slice(0, MAX_SESSION_SIZE)
        .map(({ termId, lectureId, direction }) => {
            return { termId, lectureId, direction };
        });

    return shuffleArray(items);
}

function collectCandidates(lectures) {
    const candidates = [];

    lectures.forEach((lecture) => {
        const japaneseLevels = lecture.japanese_terms_levels ?? {};
        const spanishLevels = lecture.spanish_terms_levels ?? {};
        const japaneseData = lecture.japanese_terms_data ?? {};
        const spanishData = lecture.spanish_terms_data ?? {};

        lecture.termList?.forEach((term) => {
            const japaneseDue = isPickable(
                japaneseData,
                japaneseLevels,
                term.id,
            );
            const spanishDue = isPickable(spanishData, spanishLevels, term.id);

            if (!japaneseDue && !spanishDue) {
                return;
            }

            //same-day exclusion: practiced in any direction within 24h
            if (
                studiedWithin24h(japaneseLevels[term.id]) ||
                studiedWithin24h(spanishLevels[term.id])
            ) {
                return;
            }

            const direction = chooseDirection(
                japaneseDue,
                spanishDue,
                japaneseLevels[term.id],
                spanishLevels[term.id],
            );

            candidates.push({
                termId: term.id,
                lectureId: lecture.lectureId,
                direction: direction,
                levelsEntry:
                    direction === "japanese"
                        ? japaneseLevels[term.id]
                        : spanishLevels[term.id],
            });
        });
    });

    return candidates;
}

/**
 * Picks the study direction for a term: the only due direction wins;
 * when both are due, the one studied longest ago wins (never-studied
 * counts as the oldest, tie falls to japanese).
 */
function chooseDirection(japaneseDue, spanishDue, japaneseEntry, spanishEntry) {
    if (japaneseDue && !spanishDue) {
        return "japanese";
    }

    if (!japaneseDue && spanishDue) {
        return "spanish";
    }

    return getStudiedAt(japaneseEntry) <= getStudiedAt(spanishEntry)
        ? "japanese"
        : "spanish";
}

/**
 * Urgency order for session items: never-studied first, then lowest
 * level, then oldest next review date. Delegates to the shared entry
 * comparator.
 */
function byCandidateUrgency(a, b) {
    return compareLevelsEntries(a.levelsEntry, b.levelsEntry);
}

// ---------------------------------------------------------------------------
// Kanji combined sessions (P-005): the same idea as the favorites combined
// session above, but across the kanji SETS and for ONE fixed direction
// (recognize or write), whose items are kanji from each set's kanjiList.
// ---------------------------------------------------------------------------

/**
 * Counts, across a set of kanji lectures, the kanji the combined smart
 * session could pick in ONE direction:
 *
 * - total: every kanji that is not muted in that direction
 * - available: those that are also due (never studied, or nextDate
 *   already passed). Unlike the two-direction combined session there is
 *   no extra 24h same-day hold here: in a single direction the wait is
 *   already inside nextDate (a green answer at level 1 holds the kanji
 *   for 24h), so `isDirectionDue` covers it.
 *
 * @param {*} lectures array of filled kanji sets (with kanjiList and the
 *   direction's terms levels and data maps)
 * @param {"recognize" | "write"} direction
 * @returns {total, available}
 */
export function countKanjiSmartTerms(lectures, direction) {
    const attributes = getDirectionAttributes(direction);

    let total = 0;
    let available = 0;

    lectures.forEach((lecture) => {
        const data = lecture[attributes.termsData] ?? {};
        const levels = lecture[attributes.termsLevels] ?? {};

        lecture.kanjiList?.forEach((kanji) => {
            if (data[kanji.id] === "muted") {
                return;
            }

            total += 1;

            if (isDirectionDue(levels[kanji.id])) {
                available += 1;
            }
        });
    });

    return { total, available };
}

/**
 * Builds the item list for a kanji combined-direction session: scans the
 * kanjiList of every kanji set and returns up to MAX_SESSION_SIZE items
 * shaped { kanjiId, lectureId }, shuffled. The direction is fixed for the
 * whole session (it is stored as `kanji_${direction}_session` on row 0),
 * so items carry no direction field.
 *
 * A kanji enters the session at most ONCE, even when the same glyph
 * appears in several sets with different ids:
 * - the entry must be pickable: not muted in the direction and due
 * - candidates are ordered by urgency (never-studied first, then lowest
 *   level, then oldest next review date) and the FIRST candidate of each
 *   glyph wins — i.e. the most urgent entry of that kanji across sets
 *
 * Parity note with the favorites combined session: items are NOT removed
 * from any active per-lecture `${direction}_session` (deferred there in
 * P-002 for the same reason — needs a transactional write on the backend).
 *
 * @param {*} lectures array of filled kanji sets (with kanjiList and the
 *   direction's terms levels and data maps)
 * @param {"recognize" | "write"} direction
 * @returns array of { kanjiId, lectureId } items
 */
export function selectKanjiCombinedItems(lectures, direction) {
    const candidates = collectKanjiCandidates(lectures, direction);

    const items = candidates
        .toSorted(byCandidateUrgency)
        //dedupe by glyph: keep the first (most urgent) candidate of each
        //kanji character across all sets
        .filter(
            (candidate, index, sorted) =>
                sorted.findIndex(
                    (other) => other.glyph === candidate.glyph,
                ) === index,
        )
        .slice(0, MAX_SESSION_SIZE)
        .map(({ kanjiId, lectureId }) => {
            return { kanjiId, lectureId };
        });

    return shuffleArray(items);
}

function collectKanjiCandidates(lectures, direction) {
    const attributes = getDirectionAttributes(direction);
    const candidates = [];

    lectures.forEach((lecture) => {
        const data = lecture[attributes.termsData] ?? {};
        const levels = lecture[attributes.termsLevels] ?? {};

        lecture.kanjiList?.forEach((kanji) => {
            if (!isPickable(data, levels, kanji.id)) {
                return;
            }

            candidates.push({
                kanjiId: kanji.id,
                lectureId: lecture.lectureId,
                glyph: kanji.kanji,
                levelsEntry: levels[kanji.id],
            });
        });
    });

    return candidates;
}

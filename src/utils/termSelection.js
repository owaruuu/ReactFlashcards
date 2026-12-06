import { isAvailable, ONE_HOUR } from "./dateUtils";
import { levelToHours } from "./sessionUtils";

export const MAX_SESSION_SIZE = 30;

/**
 * Comparator factory: orders terms by study urgency — never-studied terms
 * first, then lowest level, then oldest next review date (ascending).
 * @param {*} levelsData map termId -> { level, nextDate }
 * @returns
 */
export function byStudyUrgency(levelsData) {
    function comparator(a, b) {
        //never-studied terms go first
        if (!levelsData[a.id] && !levelsData[b.id]) {
            return 0;
        }

        if (!levelsData[a.id]) {
            return -1;
        }

        if (!levelsData[b.id]) {
            return 1;
        }

        if (levelsData[a.id].level < levelsData[b.id].level) {
            return -1;
        } else if (levelsData[a.id].level > levelsData[b.id].level) {
            return 1;
        }

        if (new Date(levelsData[a.id].nextDate) < new Date(levelsData[b.id].nextDate)) {
            return -1;
        } else if (new Date(levelsData[a.id].nextDate) > new Date(levelsData[b.id].nextDate)) {
            return 1;
        }

        return 0;
    }

    return comparator;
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

    const nextDate = new Date(levelsEntry.nextDate).getTime();
    const studiedAt =
        nextDate - levelToHours(levelsEntry.level - 1) * ONE_HOUR;

    const now = new Date().getTime();
    return now - studiedAt <= 24 * ONE_HOUR;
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

            const japanesePickable =
                !japaneseMuted && isDirectionDue(japaneseLevels[term.id]);
            const spanishPickable =
                !spanishMuted && isDirectionDue(spanishLevels[term.id]);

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

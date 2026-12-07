import { isAvailable, ONE_HOUR } from "./dateUtils";
import { levelToHours } from "./sessionUtils";
import { shuffleArray } from "./utils";

export const MAX_SESSION_SIZE = 30;

//sentinel lecture id for records that do not belong to a real lecture:
//the userData table stores the favorites combined session on the row
//lecture_id = 0
export const COMBINED_LECTURE_ID = 0;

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
            const japaneseMuted = japaneseData[term.id] === "muted";
            const spanishMuted = spanishData[term.id] === "muted";

            const japaneseDue =
                !japaneseMuted && isDirectionDue(japaneseLevels[term.id]);
            const spanishDue =
                !spanishMuted && isDirectionDue(spanishLevels[term.id]);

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
 * level, then oldest next review date.
 */
function byCandidateUrgency(a, b) {
    if (!a.levelsEntry && !b.levelsEntry) {
        return 0;
    }

    if (!a.levelsEntry) {
        return -1;
    }

    if (!b.levelsEntry) {
        return 1;
    }

    if (a.levelsEntry.level < b.levelsEntry.level) {
        return -1;
    } else if (a.levelsEntry.level > b.levelsEntry.level) {
        return 1;
    }

    if (new Date(a.levelsEntry.nextDate) < new Date(b.levelsEntry.nextDate)) {
        return -1;
    } else if (
        new Date(a.levelsEntry.nextDate) > new Date(b.levelsEntry.nextDate)
    ) {
        return 1;
    }

    return 0;
}

/**
 * Filter lectures, with special rules for the 'favoritos' filter
 * @param {*} filters
 * @param {*} lectures
 * @returns
 */
export function filterLectures(filters, lectures) {
    let filteredLectures = [];

    if (filters.includes("favoritos")) {
        filteredLectures = lectures.filter((lecture) => {
            return lecture.bookmarked;
        });
    } else {
        filteredLectures = lectures.filter((lecture) => {
            return filters.includes(lecture.lectureGroup);
        });
    }

    return filteredLectures;
}

// Sort config map
const SORT_BT_STATE = {
    jpnDateASC: byLastReviewed("japanese", 1),
    jpnDateDESC: byLastReviewed("japanese", -1),
    espDateASC: byLastReviewed("spanish", 1),
    espDateDESC: byLastReviewed("spanish", -1),
    recDateASC: byLastReviewed("recognize", 1),
    recDateDESC: byLastReviewed("recognize", -1),
    wrtDateASC: byLastReviewed("write", 1),
    wrtDateDESC: byLastReviewed("write", -1),
};

/**
 * Sort lectures based on the current state of `orderingState`, returns the same array if no ordering is present
 * @param {*} orderingState
 * @param {*} lectures
 * @returns
 */
export function sortLectures(orderingState, lectures) {
    const comparator = SORT_BT_STATE[orderingState];

    return comparator ? lectures.toSorted(comparator) : lectures;
}

/**
 * Returns a comparator function to sort lectures by the last reviewed date of a given language session.
 * @param {*} lang the language session to sort by (e.g., "japanese", "spanish", "recognize", "write")
 * @param {*} dir the direction of sorting: 1 for ascending, -1 for descending
 * @returns
 */
function byLastReviewed(lang, dir = 1) {
    function comparator(a, b) {
        const dateAtime = getLastReviewedTime(a, lang);
        const dateBtime = getLastReviewedTime(b, lang);

        if (dateAtime && dateBtime) {
            if (dateAtime > dateBtime) {
                // console.log("a is less than b by some ordering criterion");
                return 1 * dir;
            } else if (dateAtime < dateBtime) {
                // console.log("a is greater than b by the ordering criterion");
                return -1 * dir;
            }
        } else if (dateAtime && !dateBtime) {
            return 1 * dir;
        } else if (!dateAtime && dateBtime) {
            return -1 * dir;
        }

        return 0;
    }

    return comparator;
}

function getLastReviewedTime(lecture, lang) {
    const lastReviewed = lecture[`${lang}_session`]?.lastReviewed;
    return lastReviewed ? new Date(lastReviewed).getTime() : null;
}

/**
 * Returns a comparator that ranks lectures by how much attention they need:
 * first by the amount of terms available to study right now (descending,
 * both directions combined), then by the oldest last-reviewed date
 * (ascending, never-studied lectures first). Used as the default ordering
 * of the favorites screen.
 * @param {*} amountMap map of lectureId -> { aAmount, bAmount }
 * @returns
 */
export function byAttention(amountMap) {
    function comparator(a, b) {
        const availableA = getAvailableTerms(amountMap, a.lectureId);
        const availableB = getAvailableTerms(amountMap, b.lectureId);

        if (availableA > availableB) return -1;
        if (availableA < availableB) return 1;

        const lastA = getOldestLastReviewed(a);
        const lastB = getOldestLastReviewed(b);

        // never-studied lectures are the most urgent
        if (lastA === null && lastB === null) return 0;
        if (lastA === null) return -1;
        if (lastB === null) return 1;

        if (lastA < lastB) return -1;
        if (lastA > lastB) return 1;

        return 0;
    }

    return comparator;
}

function getAvailableTerms(amountMap, lectureId) {
    const entry = amountMap?.[lectureId];
    if (!entry) return 0;
    return entry.aAmount + entry.bAmount;
}

/**
 * Returns the oldest last-reviewed time between both study directions,
 * or null if the lecture was never studied in either direction.
 */
function getOldestLastReviewed(lecture) {
    const japanese = getLastReviewedTime(lecture, "japanese");
    const spanish = getLastReviewedTime(lecture, "spanish");

    if (japanese === null) return spanish;
    if (spanish === null) return japanese;

    return Math.min(japanese, spanish);
}

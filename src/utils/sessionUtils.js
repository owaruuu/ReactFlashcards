import {
    isAvailable,
    isMoreThanOneDay,
    isSameDay,
    isTomorrow,
    normalizeDate,
    toDDMMYY,
} from "./dateUtils";

// each level corresponds to an amount of hours to wait before the next review.
const levelToMultiplier = {
    1: 24, // 1 day
    2: 24, // 1 day
    3: 48, // 2 days
    4: 72, // 3 days
    5: 120, // 5 days
    6: 168, // 7 days
    7: 240, // 10 days
    8: 360, // 15 days
    9: 480, // 20 days
    10: 648, // 27 days
};

const MIN_LEVEL = 1;
const MAX_LEVEL = 10;

/**
 * Returns the amount of hours to wait before the next review based on the CURRENT level.
 * @param {int} level level before change
 * @returns {int} hours
 */
export function levelToHours(level) {
    // if level is 0 calculate as level 1, used on new terms that have not been reviewed yet.
    if (level <= 0) return levelToMultiplier[1];

    // if level is greater than max level, just in case the level is higher than the max level, return the max level multiplier.
    if (level > MAX_LEVEL) return levelToMultiplier[MAX_LEVEL];

    return levelToMultiplier[level];
}

/**
 *
 * @param {int} level
 * @param {int} change
 * @returns {int} newLevel
 */
export function getNewLevel(level, change) {
    // avoid going negative
    if (level + change < MIN_LEVEL) return MIN_LEVEL;

    // avoid going over max level
    if (level + change > MAX_LEVEL) return MAX_LEVEL;

    return level + change;
}

// P-007 Part A: how many answers are remembered per term (per direction).
const HISTORY_SIZE = 5;

/**
 * P-007 Part A: appends the answered button to the term's answer history
 * (oldest first, capped at the last HISTORY_SIZE answers). Tolerates terms
 * without a history (studied before the feature): they start one here.
 * Buttons are stored RAW (-2 | -1 | 0 | 1) so display rules (green/red and
 * any future middle state) can change without migrating data.
 * @param {int[]|undefined} previousHistory
 * @param {int} button
 * @returns {int[]}
 */
export function appendAnswerHistory(previousHistory, button) {
    const history = Array.isArray(previousHistory) ? previousHistory : [];
    return [...history, button].slice(-HISTORY_SIZE);
}

/**
 * P-007 Part A: a graded answer counts as correct only when it advanced
 * the SRS (button > 0). "Ya casi" (0) and every wrong button count as
 * incorrect — they never move the term forward, which is the "not being
 * memorized" signal the history bar and the failing streak exist to show.
 * @param {int} button
 * @returns {boolean}
 */
export function isCorrectAnswer(button) {
    return button > 0;
}

/**
 * P-007 Part B: how many of the term's LAST recorded answers are
 * incorrect (consecutive, stopping at the first correct one). Drives the
 * hint escalation — a longer failing streak reveals more of the answer.
 * @param {int[]|undefined} history
 * @returns {int}
 */
export function getFailingStreak(history) {
    if (!Array.isArray(history)) {
        return 0;
    }

    let streak = 0;
    for (let index = history.length - 1; index >= 0; index--) {
        if (isCorrectAnswer(history[index])) {
            break;
        }
        streak++;
    }

    return streak;
}

/**
 * P-007 Part B: true when the term's last `streak` recorded answers were
 * ALL incorrect — drives the automatic partial-answer reveal for hard
 * terms.
 * @param {int[]|undefined} history
 * @param {int} streak
 * @returns {boolean}
 */
export function hasFailingStreak(history, streak = 3) {
    return getFailingStreak(history) >= streak;
}

// P-007 Part B: hint escalation — the longer the failing streak, the
// more of the answer the hint reveals: 3 wrong in a row -> 25%,
// 4 -> 50%, 5+ -> 75% (history caps at 5 answers, so 75% is the ceiling).
export const HINT_STEPS = [
    { streak: 3, fraction: 0.25 },
    { streak: 4, fraction: 0.5 },
    { streak: 5, fraction: 0.75 },
];

/**
 * P-007 Part B: the fraction of the answer the hint reveals for a given
 * history — 0 when there is no failing streak.
 * @param {int[]|undefined} history
 * @returns {number} 0 | 0.25 | 0.5 | 0.75
 */
export function getHintFraction(history) {
    const streak = getFailingStreak(history);

    let fraction = 0;
    for (const step of HINT_STEPS) {
        if (streak >= step.streak) {
            fraction = step.fraction;
        }
    }

    return fraction;
}

// P-007 Part B: the character that masks the non-revealed part of the
// answer hint. Black square (U+25A0) — browsers fall back to a system
// font when Noto Serif lacks the glyph; swap the constant here if it ever
// renders badly on some device.
export const HINT_MASK_CHAR = "■";

// P-007 Part B: fraction of the answer shown as a hint at the FIRST
// escalation step (3 fails in a row) — also the default.
const HINT_FRACTION = HINT_STEPS[0].fraction;

/**
 * P-007 Part B: builds the answer hint shown instantly on the question
 * side for hard terms. The WHOLE answer is returned — the hinted part
 * stays readable and the rest is masked; spaces stay visible so the word
 * structure remains a hint by itself.
 * Rules (`fraction` comes from getHintFraction):
 * - multi-word: reveal ceil(fraction × wordCount) words, capped at
 *   wordCount - 1 so at least one word stays masked (the hint must never
 *   BE the answer).
 * - single word: reveal ceil(fraction × length) characters, minimum 1,
 *   capped at length - 1.
 * @param {string} answerText the raw answer string
 * @param {number} fraction 0.25 | 0.5 | 0.75
 * @returns {string} the masked answer ("" for empty input)
 */
export function getAnswerHint(answerText, fraction = HINT_FRACTION) {
    if (typeof answerText !== "string" || answerText.length < 1) {
        return "";
    }
    if (fraction <= 0) {
        return "";
    }

    const firstSpace = answerText.indexOf(" ");
    let revealedLength;
    if (firstSpace > 0) {
        const words = answerText.split(" ");
        const revealedWords = Math.min(
            words.length - 1,
            Math.max(1, Math.ceil(words.length * fraction)),
        );
        //char position where the first masked word starts
        revealedLength = words.slice(0, revealedWords).join(" ").length;
    } else {
        revealedLength = Math.min(
            Math.max(1, Math.ceil(answerText.length * fraction)),
            Math.max(1, answerText.length - 1),
        );
    }

    let hinted = "";
    for (let index = 0; index < answerText.length; index++) {
        const revealed =
            index < revealedLength || answerText[index] === " ";
        hinted += revealed ? answerText[index] : HINT_MASK_CHAR;
    }

    return hinted;
}

/**
 * P-007 Part B: the hint for a card — the masked answer when the term is
 * on a failing streak, undefined otherwise. The escalation comes from the
 * streak length (3 fails -> 25%, 4 -> 50%, 5+ -> 75%). Shared by the
 * TermCard-based wrappers (NormalTermCard, RecognizeKanjiCard) so the
 * eligibility check and the display rule can't drift between them.
 * @param {object|undefined} levelsEntry the term's level entry
 * @param {string} rawAnswer the answer the card is about to hide
 * @returns {string|undefined}
 */
export function getHardTermHint(levelsEntry, rawAnswer) {
    const fraction = getHintFraction(levelsEntry?.history);
    if (fraction <= 0) {
        return undefined;
    }

    return getAnswerHint(rawAnswer, fraction);
}

/**
 * Computes the resulting level, next review date AND answer history for a
 * term after an answer button press (the SRS write shared by ReviewView
 * and the combined sessions):
 * -1/-2 wrong answers wait 12 hours, 0 keeps the level, 1 raises it.
 * P-007: this is now the SINGLE source of SRS math — ReviewView's
 * getNewPoints delegates here instead of mirroring the logic.
 * @param {int} currentLevel level BEFORE the answer (1 when never studied)
 * @param {int} button -1 | -2 | 0 | 1
 * @param {object|undefined} previousEntry the term's previous level entry
 *   ({ level, nextDate, history? }) — only its history is read
 * @returns {level, nextDate, history}
 */
export function getNextLevelInfo(currentLevel = 1, button, previousEntry) {
    const today = new Date();
    let nextDate = new Date(today);

    if (button === -1 || button === -2) {
        //wrong answer: always 12 hours
        nextDate = nextDate.setHours(nextDate.getHours() + 12);
    } else if (button === 0) {
        nextDate = nextDate.setHours(
            nextDate.getHours() + levelToHours(currentLevel - 1),
        );
    } else if (button === 1) {
        nextDate = nextDate.setHours(
            nextDate.getHours() + levelToHours(currentLevel),
        );
    }

    nextDate = normalizeDate(nextDate);
    const newLevel = getNewLevel(currentLevel, button);

    return {
        level: newLevel,
        nextDate: nextDate,
        history: appendAnswerHistory(previousEntry?.history, button),
    };
}

export function getComingTerms(levelsData) {
    let comingTerms = {};
    let comingTermsArray = [];
    let sameDayEight = 0;
    let sameDaySeventeen = 0;

    const now = new Date();

    for (const [key, value] of Object.entries(levelsData)) {
        const nextDate = new Date(value.nextDate);

        if (isAvailable(nextDate)) {
            continue;
        }

        if (isSameDay(now, nextDate)) {
            if (nextDate.getHours() === 8) {
                sameDayEight += 1;
                comingTerms["08:00"] = {
                    amount: (comingTerms["08:00"]?.amount || 0) + 1,
                    date: nextDate,
                };
            } else if (nextDate.getHours() === 17) {
                sameDaySeventeen += 1;
                comingTerms["17:00"] = {
                    amount: (comingTerms["17:00"]?.amount || 0) + 1,
                    date: nextDate,
                };
            }
        }

        if (isTomorrow(now, nextDate)) {
            comingTerms["Mañana"] = {
                amount: (comingTerms["Mañana"]?.amount || 0) + 1,
                date: nextDate,
            };
        }

        if (isMoreThanOneDay(now, nextDate)) {
            const date = toDDMMYY(nextDate);
            comingTerms[date] = {
                amount: (comingTerms[date]?.amount || 0) + 1,
                date: nextDate,
            };
        }
    }

    comingTermsArray = Object.entries(comingTerms)
        .map((entry) => {
            return {
                key: entry[0],
                amount: entry[1]["amount"],
                date: entry[1]["date"],
            };
        })
        .sort((a, b) => a.date - b.date);

    return comingTermsArray;
}

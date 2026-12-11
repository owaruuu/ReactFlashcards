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
 * P-007 Part B: true when the term's last `streak` recorded answers were
 * ALL incorrect — drives the automatic partial-answer reveal for hard
 * terms.
 * @param {int[]|undefined} history
 * @param {int} streak
 * @returns {boolean}
 */
export function hasFailingStreak(history, streak = 3) {
    if (!Array.isArray(history) || history.length < streak) {
        return false;
    }

    return history.slice(-streak).every((button) => !isCorrectAnswer(button));
}

// P-007 Part B: the character that masks the non-revealed part of the
// P-007 Part B: the character that masks the non-revealed part of the
// answer hint. Black square (U+25A0) — browsers fall back to a system
// font when Noto Serif lacks the glyph; swap the constant here if it ever
// renders badly on some device.
export const HINT_MASK_CHAR = "■";

// P-007 Part B: fraction of a single-word answer shown as a hint.
const HINT_FRACTION = 0.25;

/**
 * P-007 Part B: builds the answer hint shown instantly on the question
 * side for hard terms. The WHOLE answer is returned — the hinted part
 * stays readable and the rest is masked; spaces stay visible so the word
 * structure remains a hint by itself.
 * Rule: multi-word answers reveal the first word; single-word answers
 * reveal the first ceil(HINT_FRACTION) characters, minimum 1.
 * @param {string} answerText the raw answer string
 * @returns {string} the masked answer ("" for empty input)
 */
export function getAnswerHint(answerText) {
    if (typeof answerText !== "string" || answerText.length < 1) {
        return "";
    }

    const firstSpace = answerText.indexOf(" ");
    const revealedLength =
        firstSpace > 0
            ? firstSpace
            : Math.max(1, Math.ceil(answerText.length * HINT_FRACTION));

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
 * on a failing streak, undefined otherwise. Shared by the TermCard-based
 * wrappers (NormalTermCard, RecognizeKanjiCard) so the eligibility check
 * and the display rule can't drift between them.
 * @param {object|undefined} levelsEntry the term's level entry
 * @param {string} rawAnswer the answer the card is about to hide
 * @returns {string|undefined}
 */
export function getHardTermHint(levelsEntry, rawAnswer) {
    if (!hasFailingStreak(levelsEntry?.history)) {
        return undefined;
    }

    return getAnswerHint(rawAnswer);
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

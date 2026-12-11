import {
    appendAnswerHistory,
    isCorrectAnswer,
    hasFailingStreak,
    getNextLevelInfo,
    levelToHours,
    getAnswerHint,
    HINT_MASK_CHAR,
    getHardTermHint,
} from "./sessionUtils";

const HOUR_MS = 3600000;
const HISTORY_SIZE = 5;

describe("appendAnswerHistory", () => {
    it("appends the button to an existing history", () => {
        expect(appendAnswerHistory([1, 0], -1)).toEqual([1, 0, -1]);
    });

    it("tolerates terms without history (entries from before the feature)", () => {
        expect(appendAnswerHistory(undefined, 1)).toEqual([1]);
    });

    it("caps the history at the last 5 answers (oldest dropped)", () => {
        let history = [1, -1, 0, 1, 1];
        history = appendAnswerHistory(history, -2);
        expect(history).toEqual([-1, 0, 1, 1, -2]);
        expect(history).toHaveLength(HISTORY_SIZE);
    });
});

describe("isCorrectAnswer", () => {
    it("counts only SRS-advancing answers as correct", () => {
        expect(isCorrectAnswer(1)).toBe(true);
        expect(isCorrectAnswer(0)).toBe(false); // "Ya casi" never advances
        expect(isCorrectAnswer(-1)).toBe(false);
        expect(isCorrectAnswer(-2)).toBe(false);
    });
});

describe("getNextLevelInfo", () => {
    //nextDate is normalized to the 08:00/17:00 slots (normalizeDate), so the
    //date assertions pin the clock (fake timers) and expect the exact
    //snapped slot — deterministic in local time because both the pinned
    //"now" and the expectation use local-time constructors
    afterEach(() => {
        jest.useRealTimers();
    });

    it("wrong answers (-1/-2) wait 12 hours, snapped to the review slots", () => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 0, 1, 10, 30, 0)); //Thu 10:30
        //raw next date = 22:30 same day -> snapped to 17:00 same day
        const info = getNextLevelInfo(3, -1, undefined);

        expect(info.level).toBe(2);
        expect(new Date(info.nextDate).getTime()).toBe(
            new Date(2026, 0, 1, 17, 0, 0).getTime(),
        );
    });

    it("a 'keep level' answer (0) waits levelToHours(level - 1) hours", () => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 0, 1, 10, 30, 0));
        //levelToHours(2) = 24h -> raw = Jan 2 10:30 -> snapped to 08:00
        const info = getNextLevelInfo(3, 0, undefined);

        expect(info.level).toBe(3);
        expect(new Date(info.nextDate).getTime()).toBe(
            new Date(2026, 0, 2, 8, 0, 0).getTime(),
        );
    });

    it("a correct answer (1) waits levelToHours(level) hours and raises the level", () => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 0, 1, 10, 30, 0));
        //levelToHours(3) = 48h -> raw = Jan 3 10:30 -> snapped to 08:00
        const info = getNextLevelInfo(3, 1, undefined);

        expect(info.level).toBe(4);
        expect(new Date(info.nextDate).getTime()).toBe(
            new Date(2026, 0, 3, 8, 0, 0).getTime(),
        );
    });

    it("level never drops below 1 or rises above 10", () => {
        expect(getNextLevelInfo(1, -2, undefined).level).toBe(1);
        expect(getNextLevelInfo(10, 1, undefined).level).toBe(10);
    });

    it("records the answer in the entry's history", () => {
        const previous = { level: 3, nextDate: "x", history: [1, -1] };
        const info = getNextLevelInfo(3, 1, previous);
        expect(info.history).toEqual([1, -1, 1]);
    });

    it("starts a history for terms studied before the feature", () => {
        const info = getNextLevelInfo(3, 0, { level: 3, nextDate: "x" });
        expect(info.history).toEqual([0]);
    });
});

describe("hasFailingStreak", () => {
    it("needs at least `streak` recorded answers", () => {
        expect(hasFailingStreak(undefined)).toBe(false);
        expect(hasFailingStreak([])).toBe(false);
        expect(hasFailingStreak([-1, -1])).toBe(false);
    });

    it("is true when the last 3 answers are all incorrect", () => {
        expect(hasFailingStreak([1, -1, -1, -1])).toBe(true);
        expect(hasFailingStreak([0, 0, 0])).toBe(true);
        expect(hasFailingStreak([-2, 0, -1])).toBe(true);
    });

    it("is false when any of the last 3 answers was correct", () => {
        expect(hasFailingStreak([-1, -1, 1])).toBe(false);
        expect(hasFailingStreak([1, 1, 1])).toBe(false);
    });

    it("looks only at the most recent answers", () => {
        expect(hasFailingStreak([-1, -1, -1, 1, -1])).toBe(false);
        expect(hasFailingStreak([1, 1, 1, -1, -1, -1])).toBe(true);
    });

    it("accepts a custom streak length", () => {
        expect(hasFailingStreak([-1, -1], 2)).toBe(true);
        expect(hasFailingStreak([-1, -1], 3)).toBe(false);
    });
});

describe("getAnswerHint", () => {
    it("masks everything after the first word of a multi-word answer, keeping spaces", () => {
        expect(getAnswerHint("casa grande")).toBe(
            `casa ${HINT_MASK_CHAR.repeat(6)}`,
        );
    });

    it("reveals ceil(25%) of a single-word answer, minimum 1", () => {
        //12 chars -> ceil(3) = 3 revealed
        expect(getAnswerHint("responsables")).toBe(
            "res" + HINT_MASK_CHAR.repeat(9),
        );
        //3 chars -> ceil(0.75) = 1
        expect(getAnswerHint("dos")).toBe("d" + HINT_MASK_CHAR.repeat(2));
        //1 char -> stays fully visible
        expect(getAnswerHint("x")).toBe("x");
    });

    it("masks with the white square constant", () => {
        //4 chars -> ceil(1) = 1 revealed
        expect(getAnswerHint("casa")).toBe("c" + HINT_MASK_CHAR.repeat(3));
        //the mask char is a swappable knob (single non-space character) —
        //don't pin the glyph here
        expect(HINT_MASK_CHAR).toHaveLength(1);
        expect(HINT_MASK_CHAR).not.toMatch(/\s/);
    });

    it("returns empty for empty or non-string input", () => {
        expect(getAnswerHint("")).toBe("");
        expect(getAnswerHint(undefined)).toBe("");
    });

    it("never hides a leading space (word structure survives)", () => {
        //firstSpace === 0 (leading space) -> falls back to the single-word rule
        expect(getAnswerHint(" hola")).toBe(
            " h" + HINT_MASK_CHAR.repeat(3),
        );
    });
});

describe("getHardTermHint", () => {
    it("returns the masked hint only when the failing streak is met", () => {
        expect(getHardTermHint({ history: [1, 1, 1] }, "casa")).toBeUndefined();
        expect(getHardTermHint({ history: [-1, -1, -1] }, "casa")).toBe(
            "c" + HINT_MASK_CHAR.repeat(3),
        );
    });

    it("returns undefined without a level entry (never graded)", () => {
        expect(getHardTermHint(undefined, "casa")).toBeUndefined();
    });
});

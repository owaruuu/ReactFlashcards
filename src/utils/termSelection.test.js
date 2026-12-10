import {
    selectCombinedSessionItems,
    countSmartStudyTerms,
    selectKanjiCombinedItems,
    countKanjiSmartTerms,
} from "./termSelection";
import { levelToHours } from "./sessionUtils";

const HOUR_MS = 3600000;

/**
 * Builds a levels entry with green-button semantics: the term is now at
 * `level` and was studied `studiedHoursAgo` hours ago, so its nextDate is
 * levelToHours(level - 1) hours after the study moment.
 */
function levels(level, studiedHoursAgo) {
    return {
        level: level,
        nextDate: new Date(
            Date.now() + (levelToHours(level - 1) - studiedHoursAgo) * HOUR_MS,
        ).toISOString(),
    };
}

function term(id) {
    return { id: id, term: `termino${id}`, answer: "respuesta" };
}

function makeLecture(lectureId, termList, overrides = {}) {
    return {
        lectureId: lectureId,
        termList: termList,
        japanese_terms_levels: {},
        spanish_terms_levels: {},
        japanese_terms_data: {},
        spanish_terms_data: {},
        ...overrides,
    };
}

function directionsOf(items) {
    return items.map((item) => item.direction);
}

describe("selectCombinedSessionItems", () => {
    it("picks never-studied terms once, in japanese (tie rule)", () => {
        const lectures = [makeLecture("L1", [term(1), term(2)])];

        const items = selectCombinedSessionItems(lectures);

        expect(items).toHaveLength(2);
        expect(items).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    termId: 1,
                    lectureId: "L1",
                    direction: "japanese",
                }),
                expect.objectContaining({
                    termId: 2,
                    lectureId: "L1",
                    direction: "japanese",
                }),
            ]),
        );
    });

    it("excludes a term practiced today in any direction", () => {
        //spanish is fresh (never studied = due), but the term was studied
        //in japanese today: the 24h hold wins
        const lectures = [
            makeLecture("L1", [term(1)], {
                japanese_terms_levels: { 1: levels(3, 0) },
            }),
        ];

        expect(selectCombinedSessionItems(lectures)).toHaveLength(0);
    });

    it("also holds a term practiced today in spanish", () => {
        //japanese is due (studied 30h ago), but spanish was practiced today
        const lectures = [
            makeLecture("L1", [term(1)], {
                japanese_terms_levels: { 1: levels(2, 30) },
                spanish_terms_levels: { 1: levels(3, 0) },
            }),
        ];

        expect(selectCombinedSessionItems(lectures)).toHaveLength(0);
    });

    it("picks the other direction when one window is stale", () => {
        //japanese studied 48h ago at level 4 (72h window, not due, hold
        //expired), spanish never studied
        const lectures = [
            makeLecture("L1", [term(1)], {
                japanese_terms_levels: { 1: levels(4, 48) },
            }),
        ];

        const items = selectCombinedSessionItems(lectures);

        expect(items).toHaveLength(1);
        expect(items[0].direction).toBe("spanish");
    });

    it("when both directions are due, the one studied longest ago wins", () => {
        //both due (nextDate in the past); spanish studied 100h ago,
        //japanese 30h ago
        const lectures = [
            makeLecture("L1", [term(1)], {
                japanese_terms_levels: { 1: levels(2, 30) },
                spanish_terms_levels: { 1: levels(2, 100) },
            }),
        ];

        const items = selectCombinedSessionItems(lectures);

        expect(directionsOf(items)).toEqual(["spanish"]);
    });

    it("falls to japanese on a study-time tie", () => {
        const lectures = [
            makeLecture("L1", [term(1)], {
                japanese_terms_levels: { 1: levels(2, 30) },
                spanish_terms_levels: { 1: levels(2, 30) },
            }),
        ];

        expect(directionsOf(selectCombinedSessionItems(lectures))).toEqual([
            "japanese",
        ]);
    });

    it("uses the open direction when only one is muted", () => {
        const lectures = [
            makeLecture("L1", [term(1)], {
                japanese_terms_data: { 1: "muted" },
            }),
        ];

        expect(directionsOf(selectCombinedSessionItems(lectures))).toEqual([
            "spanish",
        ]);
    });

    it("excludes terms muted in both directions", () => {
        const lectures = [
            makeLecture("L1", [term(1)], {
                japanese_terms_data: { 1: "muted" },
                spanish_terms_data: { 1: "muted" },
            }),
        ];

        expect(selectCombinedSessionItems(lectures)).toHaveLength(0);
    });

    it("caps the session at 30 items", () => {
        const manyTerms = [];
        for (let i = 1; i <= 40; i++) {
            manyTerms.push(term(i));
        }

        const items = selectCombinedSessionItems([
            makeLecture("L1", manyTerms),
        ]);

        expect(items).toHaveLength(30);
        const uniqueTermIds = new Set(items.map((item) => item.termId));
        expect(uniqueTermIds.size).toBe(30);
    });

    it("spans several lectures in one session", () => {
        const lectures = [
            makeLecture("L1", [term(1)]),
            makeLecture("L2", [term(1), term(2)]),
        ];

        const items = selectCombinedSessionItems(lectures);

        expect(items).toHaveLength(3);
        expect(items).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ lectureId: "L1" }),
                expect.objectContaining({ lectureId: "L2" }),
            ]),
        );
    });
});

describe("countSmartStudyTerms", () => {
    it("matches the selector: a term held today is not available", () => {
        const lectures = [
            makeLecture("L1", [term(1), term(2)], {
                japanese_terms_levels: { 1: levels(3, 0) },
            }),
        ];

        const counts = countSmartStudyTerms(lectures);
        const items = selectCombinedSessionItems(lectures);

        expect(counts).toEqual({ total: 2, available: 1 });
        expect(items).toHaveLength(1);
    });
});

//kanji combined sessions (P-005): single fixed direction over the
//kanjiList of each kanji set, deduped by glyph across sets
function kanji(id, glyph) {
    return { id: id, kanji: glyph, meaning: `significado${id}` };
}

function makeKanjiSet(lectureId, kanjiList, overrides = {}) {
    return {
        lectureId: lectureId,
        kanjiList: kanjiList,
        recognize_kanji_levels: {},
        recognize_kanji_data: {},
        write_terms_levels: {},
        write_terms_data: {},
        ...overrides,
    };
}

describe("countKanjiSmartTerms", () => {
    it("counts not-muted as total and due as available, per direction", () => {
        const lectures = [
            makeKanjiSet("S1", [kanji(1, "食"), kanji(2, "飲"), kanji(3, "行")], {
                recognize_kanji_data: { 2: "muted" },
                recognize_kanji_levels: { 3: levels(3, 0) }, //studied today
            }),
        ];

        expect(countKanjiSmartTerms(lectures, "recognize")).toEqual({
            total: 2,
            available: 1,
        });
        //write is a separate stream: nothing muted, nothing studied
        expect(countKanjiSmartTerms(lectures, "write")).toEqual({
            total: 3,
            available: 3,
        });
    });
});

describe("selectKanjiCombinedItems", () => {
    it("picks due kanji as {kanjiId, lectureId} items without direction", () => {
        const lectures = [makeKanjiSet("S1", [kanji(1, "食"), kanji(2, "飲")])];

        const items = selectKanjiCombinedItems(lectures, "recognize");

        expect(items).toHaveLength(2);
        expect(items).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ kanjiId: 1, lectureId: "S1" }),
                expect.objectContaining({ kanjiId: 2, lectureId: "S1" }),
            ]),
        );
    });

    it("excludes muted and not-due kanji in the given direction", () => {
        const lectures = [
            makeKanjiSet(
                "S1",
                [kanji(1, "食"), kanji(2, "飲"), kanji(3, "行")],
                {
                    recognize_kanji_data: { 1: "muted" },
                    recognize_kanji_levels: { 2: levels(3, 0) }, //studied today
                },
            ),
        ];

        const items = selectKanjiCombinedItems(lectures, "recognize");

        expect(items).toEqual([
            expect.objectContaining({ kanjiId: 3, lectureId: "S1" }),
        ]);
        //write direction is untouched by recognize's state
        expect(selectKanjiCombinedItems(lectures, "write")).toHaveLength(3);
    });

    it("dedupes a glyph across sets, keeping the most urgent entry", () => {
        //same glyph in two sets: never-studied (S2) beats level-5 (S1)
        const lectures = [
            makeKanjiSet("S1", [kanji(10, "食")], {
                recognize_kanji_levels: { 10: levels(5, 0) },
            }),
            makeKanjiSet("S2", [kanji(20, "食")]),
        ];

        const items = selectKanjiCombinedItems(lectures, "recognize");

        expect(items).toEqual([
            expect.objectContaining({ kanjiId: 20, lectureId: "S2" }),
        ]);
    });

    it("never-studied kanji beat studied ones when the cap forces a choice", () => {
        //30 studied-and-due kanji + 1 never-studied: the cap (30) drops
        //exactly one candidate, and urgency puts the never-studied first
        const studied = [];
        for (let i = 1; i <= 30; i++) {
            studied.push(kanji(i, `漢${i}`));
        }

        const lectures = [
            makeKanjiSet("S1", studied, {
                recognize_kanji_levels: Object.fromEntries(
                    studied.map((k) => [k.id, levels(10, 500)]),
                ),
            }),
            makeKanjiSet("S2", [kanji(31, "行")]), //never studied
        ];

        const items = selectKanjiCombinedItems(lectures, "recognize");

        expect(items).toHaveLength(30);
        expect(items).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ kanjiId: 31, lectureId: "S2" }),
            ]),
        );
    });

    it("caps the session at 30 kanji", () => {
        const manyKanji = [];
        for (let i = 1; i <= 40; i++) {
            manyKanji.push(kanji(i, `漢${i}`));
        }

        const items = selectKanjiCombinedItems(
            [makeKanjiSet("S1", manyKanji)],
            "write",
        );

        expect(items).toHaveLength(30);
        const uniqueKanjiIds = new Set(items.map((item) => item.kanjiId));
        expect(uniqueKanjiIds.size).toBe(30);
    });
});

import {
    getFailingStreak,
    getHintFraction,
} from "./sessionUtils";

// P-007 debug helpers: inject a fake answer history through the query
// string so the history bar (and, once Part B lands, the hint eligibility)
// can be tested without grading answers first. Dev builds only:
//   /?debugHistory=0,-1,1,0,0
// Buttons: 1 correct, 0 "Ya casi", -1/-2 wrong. Values beyond the last 5
// are trimmed, invalid tokens are dropped.

/**
 * Parses the debug history from a location search string.
 * @param {string} search e.g. "?debugHistory=0,-1,1,0,0"
 * @returns {int[]|undefined} the parsed history, or undefined when absent,
 *   invalid, or in a production build
 */
export function getDebugHistory(search) {
    if (!import.meta.env.DEV) {
        return undefined;
    }

    const raw = new URLSearchParams(search).get("debugHistory");
    if (!raw) {
        return undefined;
    }

    const parsed = raw
        .split(",")
        .map((token) => Number(token.trim()))
        .filter((button) => Number.isFinite(button) && button >= -2 && button <= 1)
        .slice(-5);

    if (parsed.length < 1) {
        return undefined;
    }

    //the confirmation the hint eligibility relies on — now reporting the
    //escalation level (25% / 50% / 75% by streak length)
    const fraction = getHintFraction(parsed);
    console.log(
        `P-007 debug history [${parsed.join(", ")}] -> streak ${getFailingStreak(parsed)}, hint: ${
            fraction > 0 ? `${Math.round(fraction * 100)}%` : "none"
        }`,
    );

    return parsed;
}

/**
 * Clones the levels map with the debug history injected into the given
 * term's entry — the same path real history takes, so everything that
 * reads the levels map (cards now, hint eligibility later) sees it.
 * @param {*} levels the direction levels map (or undefined)
 * @param {*} termId current term id (or undefined)
 * @param {int[]|undefined} debugHistory parsed debug history
 * @returns {*} the levels map (cloned only when injecting)
 */
export function withDebugHistory(levels, termId, debugHistory) {
    if (!debugHistory || !termId) {
        return levels;
    }

    const entry = levels?.[termId] ?? {};
    return { ...levels, [termId]: { ...entry, history: debugHistory } };
}

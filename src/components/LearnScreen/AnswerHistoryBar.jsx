import React from "react";
import { isCorrectAnswer } from "../../utils/sessionUtils";

// P-007 Part A: how many slots the bar always shows (filled or hollow) —
// matches HISTORY_SIZE in sessionUtils.
const SLOTS = 5;

/**
 * P-007 Part A: the last 5 answers to a term (per direction), oldest left
 * → newest right so the trend reads like a sentence. Green = correct
 * (button > 0), yellow = "Ya casi" (0 — still a bad answer for the
 * failing streak), red = incorrect, hollow = no recorded answer (yet).
 *
 * Renders nothing while the term has no history (entries from before the
 * feature, or never-graded terms) — old cards stay clean, and the bar
 * appears naturally as answers accumulate.
 */
const AnswerHistoryBar = ({ history }) => {
    if (!Array.isArray(history) || history.length < 1) {
        return null;
    }

    return (
        <div className="answerHistoryBar">
            {Array.from({ length: SLOTS }, (_, index) => {
                const button = history[index];
                const state =
                    button === undefined
                        ? "empty"
                        : isCorrectAnswer(button)
                          ? "correct"
                          : button === 0
                            ? "neutral"
                            : "wrong";
                return (
                    <span
                        key={index}
                        className={`answerHistory ${state}`}
                    />
                );
            })}
        </div>
    );
};

export default AnswerHistoryBar;

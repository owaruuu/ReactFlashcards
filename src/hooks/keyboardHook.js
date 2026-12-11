import { useEffect } from "react";
// P-006: the grade-button arrays are the single source of truth (Part 2) —
// the shared session-keys hook reads the levels from here so keys and
// rendered buttons can never disagree.
import { getButtonSet } from "../components/ReviewView/AnswerButtons.jsx";

// P-006 Part 1: global keydown bindings for a view (review session studies
// without the mouse). The hook owns the listener + the guards; callers only
// describe the key -> action map.
//
// `bindings` maps `event.key` to a handler. Single-character keys are
// matched lowercased, so letter bindings keep working with CapsLock on and
// digits can't be hit by their shifted symbols ("!" never grades a card).
//
// Dependency story (deliberate choice): the effect re-subscribes whenever
// `bindings` changes identity. A caller that builds the object inline
// re-registers on every render — that is cheap (remove + add one listener)
// and it means handlers are always fresh closures over the caller's state,
// with no ref plumbing and no stale-closure class of bug.
//
// Baked-in guards:
// - `enabled === false` (e.g. options modal open) disables everything.
// - `event.repeat` is ignored: holding a key must not grade a card five
//   times.
// - Keys typed into editable elements (inputs, textareas, selects,
//   contentEditable) are ignored, so forms never trigger study actions.
// - Every handled key calls `preventDefault()`, so browser defaults (Space
//   scrolling the page) don't fire alongside the action.
export function useKeyboardBindings({ enabled = true, bindings = {} }) {
    useEffect(() => {
        if (!enabled) return undefined;

        const handleKeyDown = (event) => {
            if (event.repeat) return;

            const target = event.target;
            if (
                target instanceof Element &&
                (target.tagName === "INPUT" ||
                    target.tagName === "TEXTAREA" ||
                    target.tagName === "SELECT" ||
                    target.isContentEditable)
            ) {
                return;
            }

            const key =
                typeof event.key === "string" && event.key.length === 1
                    ? event.key.toLowerCase()
                    : event.key;
            const handler = bindings[key];
            if (!handler) return;

            event.preventDefault();
            handler(event);
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [enabled, bindings]);
}

// P-006: hint labels for the key badges, shared so the badge text can't
// drift from the bindings above. Grade-button badges (1/2/3) come from the
// render index inside AnswerButtons.jsx.
export const REVIEW_KEY_HINTS = {
    reveal: "Space / 0",
    next: "1 / 2 / 3",
    star: "f",
    mute: "m",
};

// P-006: shared wiring for the review-session keyboard controls — every
// review-like screen (ReviewView, CombinedSessionView,
// KanjiCombinedSessionView) binds the SAME keys with the SAME decision
// logic. Views supply only state flags and their own handlers:
//
// - onReveal: toggle the answer (bound to " " and numpad "0").
// - onAnswer(levelOrNull): the view's answer handler — receives a grade
//   button's level, or null for "continue / skip". The already-seen case
//   (isTermAvailable false) sends null, mirroring the NextButton.
// - canAnswer: gate for grading (validId; the fixButton case stays
//   mouse-only). 1/2/3 answer with or without the answer revealed
//   (behavior decision made while testing, same as the buttons).
// - currentLevel: picks which grade-button set (lower/higher) the keys
//   map to, via the same getButtonSet the buttons render from.
// - onToggleOption("highlighted" | "muted") + canToggle: the f/m keys,
//   gated like the mouse buttons (invalid term, pending mutations).
export function useReviewSessionKeys({
    enabled = true,
    onReveal,
    onAnswer,
    canAnswer,
    isTermAvailable,
    currentLevel,
    onToggleOption,
    canToggle,
}) {
    function handleAnswerKey(buttonIndex) {
        if (!isTermAvailable) {
            onAnswer(null);
            return;
        }

        if (!canAnswer) return;

        onAnswer(getButtonSet(currentLevel)[buttonIndex].level);
    }

    return useKeyboardBindings({
        enabled,
        bindings: {
            " ": onReveal,
            "0": onReveal,
            "1": () => handleAnswerKey(0),
            "2": () => handleAnswerKey(1),
            "3": () => handleAnswerKey(2),
            f: () => {
                if (canToggle) onToggleOption("highlighted");
            },
            m: () => {
                if (canToggle) onToggleOption("muted");
            },
        },
    });
}

import { useEffect } from "react";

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

import React from "react";

/**
 * P-006 Part 3: tiny floating badge showing the keyboard key that triggers
 * the control it sits on (bottom-right corner of the nearest positioned
 * ancestor — every host element keeps `position: relative` in CSS;
 * bottom-right because the answer buttons' top-right corner is already
 * taken by the level helper text).
 *
 * Renders nothing without a `hint`, so shared components (TermCard,
 * TermOptionButton) only show a badge where the parent screen actually
 * binds keys — the Learn screen and the term lists pass nothing.
 *
 * Lives in Misc/ (not ReviewView/) because TermOptionButton imports it and
 * that folder is shared across screens. Styles are in ReviewScreen.scss
 * (global once bundled); touch devices hide the badge via a media query.
 */
const KeyHint = ({ hint }) => {
    if (!hint) return null;
    return <span className="keyHint">{hint}</span>;
};

export default KeyHint;

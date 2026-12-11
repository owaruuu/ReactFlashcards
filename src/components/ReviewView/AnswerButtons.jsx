import React from "react";
import { Spinner } from "react-bootstrap";
import LearnButtonContent from "./LearnButtonContent.jsx";
import AnswerButton from "./AnswerButton.jsx";

// P-006 Part 2: single source of truth for the grade buttons — the rendered
// buttons and the 1/2/3 keyboard bindings (ReviewView) both read from these
// arrays. Index = button position (leftmost = key "1").
export const MID_WAY_POINT = 6;

export const LOWER_BUTTONS = [
    { content: "Aun no", level: -1, type: "red", helper: "-1 nivel" },
    { content: "Ya casi", level: 0, type: "yellow", helper: "mantener nivel" },
    { content: "Lo se", level: 1, type: "green", helper: "+1 nivel" },
];

export const HIGHER_BUTTONS = [
    { content: "Lo olvide", level: -2, type: "darkRed", helper: "-2 nivel" },
    { content: "Ya casi", level: 0, type: "yellow", helper: "mantener nivel" },
    { content: "Memorizado", level: 1, type: "purple", helper: "+1 nivel" },
];

export function getButtonSet(level) {
    return level >= MID_WAY_POINT ? HIGHER_BUTTONS : LOWER_BUTTONS;
}

const AnswerButtons = (props) => {
    const {
        termLevelsData,
        currentTermId,
        termsIds,
        onClick,
        fixSession,
        loading,
        validId,
    } = props;
    const currentTermData = termLevelsData?.[currentTermId]
        ? termLevelsData[currentTermId]
        : { level: 1 };

    return validId ? (
        <div className="containerAnswerButtons">
            {getButtonSet(currentTermData.level).map((button, index) => (
                <AnswerButton
                    key={button.type}
                    loading={loading}
                    onClick={onClick}
                    content={button.content}
                    level={button.level}
                    type={button.type}
                    helper={button.helper}
                    hint={String(index + 1)}
                />
            ))}
        </div>
    ) : (
        <div className="containerFixButton">
            <button
                className="fixButton"
                disabled={loading}
                onClick={fixSession}
            >
                {loading ? <Spinner /> : "Arreglar sesion"}
            </button>
        </div>
    );
};

export default AnswerButtons;

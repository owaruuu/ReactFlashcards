import React from "react";
import TermOptionButtonIcon from "./TermOptionButtonIcon";
import { toggleTermOptionState } from "../../utils/utils";

const TermOptionButton = (props) => {
    function onClick(option) {
        props.onIconClick(
            props.language,
            props.termId,
            toggleTermOptionState(props.state, option),
        );
        //TODO use debounce para actualizar db
    }

    if (props.star) {
        return (
            <button
                disabled={props.disabled}
                onClick={() => onClick("highlighted")}
            >
                <TermOptionButtonIcon star id={props.id} state={props.state} />
            </button>
        );
    }
    return (
        <button disabled={props.disabled} onClick={() => onClick("muted")}>
            <TermOptionButtonIcon id={props.id} state={props.state} />
        </button>
    );
};

export default TermOptionButton;

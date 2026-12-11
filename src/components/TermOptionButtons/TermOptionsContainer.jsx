import React from "react";
import TermOptionButton from "./TermOptionButton";
import { Spinner } from "react-bootstrap";
import "./Styles/TermOptions.scss";

const TermOptionsContainer = (props) => {
    //reviso si viene un validId para evitar bloquear los botones del termList
    const disabled =
        (props.validId !== undefined ? !props.validId : false) || props.loading;

    if (props.queryStatus === "error") {
        return "";
    }

    if (
        (props.globalQuery.status !== "success" &&
            props.queryIsRefetching === true) 
    ) {
        return (
            <div className="termOptions">
                <Spinner size="sm" />
            </div>
        );
    }

    return (
        <div className="termOptions">
            <TermOptionButton
                state={props.state}
                termId={props.termId}
                onIconClick={props.onIconClick}
                language={props.language}
                star
                hint={props.starHint}
                disabled={disabled}
            />
            <TermOptionButton
                state={props.state}
                termId={props.termId}
                onIconClick={props.onIconClick}
                language={props.language}
                hint={props.muteHint}
                disabled={disabled}
            />
        </div>
    );
};

export default TermOptionsContainer;

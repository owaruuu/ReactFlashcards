import React from "react";
import TermCard from "./TermCard";
import { getHardTermHint } from "../../utils/sessionUtils";

const NormalTermCard = (props) => {
    const { termId, termsDict, flipped, levelsInfo } = props;
    // console.log("🚀 ~ NormalTermCard ~ levelsInfo:", levelsInfo);
    // console.log("🚀 ~ NormalTermCard ~ pointsInfo:", pointsInfo);
    // console.log("🚀 ~ NormalTermCard ~ termId:", termId);

    const term =
        termId !== undefined
            ? termsDict[termId].extra
                ? termsDict[termId].term + " - " + termsDict[termId].extra
                : termsDict[termId].term
            : "Cargando...";

    const answer =
        termId !== undefined ? termsDict[termId].answer : "Cargando...";

    const espSentence =
        termId !== undefined ? termsDict[termId].espSentence : "";
    const japSentence =
        termId !== undefined ? termsDict[termId].japSentence : "";

    // P-007 Part B: for flipped (spanish-direction) cards the answer side
    // shows the japanese word rendered as `word - kanji`. For normal
    // lectures the kanji lives in `extra` and is a memory helper, NOT
    // part of the answer — hinting it would give the word away — so the
    // hint is computed from the WORD only (the `term` field, the kana).
    // A term without extra is already just the word.
    const japaneseWord =
        termId !== undefined ? termsDict[termId].term : "";

    const termContent = <span>{flipped ? answer : term}</span>;
    const answerContent = <span>{flipped ? term : answer}</span>;

    // P-007 Part B: hard terms (3 bad answers in a row) show an instant
    // hint on the question side — the answer the card is about to hide,
    // masked by getHardTermHint. The flip decides WHICH string the answer
    // section will show, so the hint targets the same string.
    const answerHint = getHardTermHint(
        levelsInfo?.[termId],
        flipped ? (japaneseWord || term) : answer,
    );

    return (
        <TermCard
            {...props}
            term={termContent}
            answer={answerContent}
            espSentence={espSentence}
            japSentence={japSentence}
            level={levelsInfo?.[termId]}
            old
            answerHint={answerHint}
        />
    );
};

export default NormalTermCard;

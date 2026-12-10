import React, { useEffect, useRef, useState } from "react";
import TermCard from "../TermCard";
import { min } from "lodash";

/**
 * Recognize card for kanji sets (P-005 normalization): the front is the
 * kanji glyph itself, the answer is its meaning. Replaces the word-based
 * RecognizeTermCard on the kanji path — since recognize and write now study
 * the same kanjiList, the shape of the item is { id, kanji, meaning }.
 */
const RecognizeKanjiCard = (props) => {
    const ref = useRef(null);
    const { termId, termsDict, pointsInfo } = props;

    const [width, setWidth] = useState(0);

    useEffect(() => {
        setWidth(ref.current?.offsetWidth);
        const getwidth = () => {
            setWidth(ref.current?.offsetWidth);
        };
        window.addEventListener("resize", getwidth);
        return () => window.removeEventListener("resize", getwidth);
    }, []);

    const term = termId !== undefined ? termsDict[termId].kanji : "Cargando...";
    const answer =
        termId !== undefined ? termsDict[termId].meaning : "Cargando...";

    //single glyph: cap it like the word cards do (140px)
    const fontSize = ref.current ? `${min([width / term.length, 140])}px` : "";

    const termContent = (
        <span style={{ fontSize: fontSize }} ref={ref}>
            {term}
        </span>
    );
    const answerContent = <span>{answer}</span>;

    return (
        <TermCard
            {...props}
            term={termContent}
            answer={answerContent}
            points={pointsInfo?.[termId]}
        />
    );
};

export default RecognizeKanjiCard;

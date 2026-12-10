import React, { useEffect, useState } from "react";
import InteractionBlocker from "../InteractionBlocker";
import { BiSolidHide } from "react-icons/bi";
import { HiStar } from "react-icons/hi2";
import { ImLab } from "react-icons/im";
import { useCreateSessionMutation } from "../../../hooks/userDataQueryHook";
import {
    getLectureQueryString,
    showDifference,
    shuffleArray,
} from "../../../utils/utils";
import { getComingTerms } from "../../../utils/sessionUtils";
import { isAvailable, ONE_HOUR } from "../../../utils/dateUtils";
import { selectSmartTerms } from "../../../utils/termSelection";
import { getDirectionAttributes } from "../../../constants/studyAttributes";
import { useNavigate } from "react-router-dom";
import { ReactSVG } from "react-svg";
import ComingTerms from "../ComingTerms/ComingTerms.jsx";
import PengiTelescopeSvg1 from "../../../svg/pengi transparente for export.svg";
import PengiTelescopeSvg2 from "../../../svg/pengi transparente 2 for export.svg";
import PengiCorriendoSvg from "../../../svg/pengi corriendo transparente 1.svg";

const SessionControls = ({
    language,
    lectureId,
    terms,
    sessionData,
    termsData = {}, //ADD default state
    levelsData = {}, //ADD default state
    lectureQuery, //ADD lecture query to read status
    amountCanLearn,
}) => {
    const navigate = useNavigate();

    const hasSession = sessionData?.terms?.length > 0;
    const lastReviewDate = sessionData ? sessionData.lastReviewed : undefined;
    // const amountLeft = 0;
    const amountReviewed = calculateReviewed();
    const comingTerms = getComingTerms(levelsData);

    const amountInfo = hasSession
        ? sessionData.terms.length > 1
            ? `(${sessionData.terms.length} terminos)`
            : "(1 termino)"
        : "";

    const [starred, setStarred] = useState(() =>
        starredAmount(terms, termsData),
    );

    const [muted, setMuted] = useState(mutedAmount(terms, termsData));

    const [createSessionError, setCreateSessionError] = useState(false);

    const lectureSessionMutation = useCreateSessionMutation(
        getLectureQueryString(lectureId),
    );

    //FUNCTIONS
    function onNewAllSessionClick() {
        const options = {
            showHighlighted: true,
            showNormal: true,
            showMuted: true,
        };
        const newValue = {
            terms: calculateIds(options, terms, termsData),
            options: options,
            lastReviewed: lastReviewDate ? lastReviewDate : undefined,
        };

        onNewSessionCreate(language, newValue);
    }

    //revisa cuantos de los terminos ya han sido estudiados basado en 'nextDate'
    function calculateReviewed() {
        let amount = 0;
        // console.log("🚀 ~ calculateReviewed ~ levelsData:", levelsData);
        for (const [key, value] of Object.entries(levelsData)) {
            //ADD check for muted state
            if (termsData[key] !== "muted") {
                const isTermAvailable = isAvailable(value.nextDate);
                // console.log(
                //     `🚀 ~ calculateReviewed ~ isTermAvailable ${language}:`,
                //     isTermAvailable,
                // );
                if (!isTermAvailable) {
                    amount += 1;
                }
            }
        }

        return amount;
    }

    //calcula si ya han pasado las 12 horas
    function calculateTwelve(date) {
        if (date === undefined) {
            return true;
        }

        const termDate = new Date(date).getTime();
        const today = new Date().getTime();
        const difference = today - termDate;
        if (difference / ONE_HOUR >= 12) {
            return true;
        } else {
            return false;
        }
    }

    //Crea una sesion nueva de estudio inteligentemente
    function onNewStudySession() {
        const options = {
            showHighlighted: true,
            showNormal: true,
            showMuted: false,
        };

        const sessionTerms = selectSmartTerms(terms, levelsData, termsData);
        const termsIds = [];
        sessionTerms.forEach((term) => {
            termsIds.push(term.id);
        });

        const newValue = {
            terms: shuffleArray(termsIds),
            options: options,
            lastReviewed: lastReviewDate ? lastReviewDate : undefined,
        };

        onNewSessionCreate(language, newValue);
    }

    function onAllButMutedSessionClick() {
        const options = {
            showHighlighted: true,
            showNormal: true,
            showMuted: false,
        };
        const newValue = {
            terms: calculateIds(options, terms, termsData),
            options: options,
            lastReviewed: lastReviewDate ? lastReviewDate : undefined,
        };

        onNewSessionCreate(language, newValue);
    }

    function onOnlyStarredClick() {
        const options = {
            showHighlighted: true,
            showNormal: false,
            showMuted: false,
        };
        const newValue = {
            terms: calculateIds(options, terms, termsData),
            options: options,
            lastReviewed: lastReviewDate ? lastReviewDate : undefined,
        };

        onNewSessionCreate(language, newValue);
    }

    async function onNewSessionCreate(language, newValue) {
        try {
            await lectureSessionMutation.mutateAsync({
                lectureId: lectureId,
                //direction-specific attribute name: recognize uses the
                //renamed recognize_kanji_session after P-005
                attributeName: getDirectionAttributes(language).session,
                newValue: newValue,
            });
            changeToReviewScreen();
        } catch (error) {
            console.log("🚀 ~ onNewSessionCreate ~ error:", error);
            setCreateSessionError(true);
        }
    }

    function changeToReviewScreen() {
        window.scrollTo(0, 0);

        navigate(`${language}/study-session`);
    }

    useEffect(() => {
        setStarred(starredAmount(terms, termsData));
        setMuted(mutedAmount(terms, termsData));
    }, [termsData]);

    return (
        <div className="termListButtonContainer ">
            <InteractionBlocker
                error={createSessionError}
                errorMsg={
                    "Hubo un error, lo sentimos, intenta refrescar la pagina."
                }
                // loading={true}
                loading={
                    lectureSessionMutation.status === "pending" ||
                    lectureQuery.isRefetching
                }
                loadingMsg={
                    lectureQuery.isRefetching
                        ? "Obteniendo datos..."
                        : "Creando sesion..."
                }
            />
            <div className="termListButtons">
                <p className="info">
                    Ultima sesion: {timeDifference(lastReviewDate)}
                </p>
                {/* <p className="timeInfo">
                    *terminos se refrescan despues de 12 horas
                </p> */}
                <button
                    className="session-button"
                    disabled={!hasSession}
                    onClick={changeToReviewScreen}
                >
                    <p>Continuar repaso </p>
                    <p>{amountInfo}</p>
                </button>

                <button
                    className="session-button smartStudy"
                    // TODO change this check ?
                    disabled={amountReviewed === terms.length - muted}
                    onClick={onNewStudySession}
                >
                    {language === "japanese" || language === "recognize" ? (
                        <ReactSVG
                            src={PengiTelescopeSvg1}
                            className="smartStudyIcon"
                            renumerateIRIElements
                        />
                    ) : (
                        <ReactSVG
                            src={PengiTelescopeSvg2}
                            className="smartStudyIcon"
                            renumerateIRIElements
                        />
                    )}
                    <p className="smartStudyTitle">
                        Nuevo estudio <ImLab />
                    </p>
                    <p>{`(${amountCanLearn} / ${
                        terms.length - muted
                    } disponibles)`}</p>
                </button>

                <div className="comingTerms">
                    <ComingTerms comingTerms={comingTerms} />
                    <ReactSVG
                        src={PengiCorriendoSvg}
                        className="runningPenguin"
                        renumerateIRIElements
                    />
                </div>

                <div className="explanation">
                    <p>
                        Cada palabra tiene un nivel que va creciendo cuando
                        respondes con el{" "}
                        <span className="greenButton">boton verde</span> . A
                        medida que incrementas el nivel, el tiempo de espera
                        incrementa, desde 24 horas hasta 15 dias. Esto con la
                        finalidad de <span className="italic">'espaciar'</span>{" "}
                        la <span className="italic">'repeticion'</span> 😄 asi
                        los terminos que mas te cuesten se mantendran con
                        intervalos cortos y los que ya sabes iran apareciendo
                        cada vez mas lejos.
                    </p>
                </div>

                <button
                    className="session-button"
                    disabled={starred === 0}
                    onClick={onOnlyStarredClick}
                >
                    <p>
                        Solo <HiStar className="star-checked" />{" "}
                    </p>

                    <p>{`(${starred} terminos)`}</p>
                </button>

                <button
                    className="session-button"
                    onClick={onNewAllSessionClick}
                >
                    <p>Repasar todo</p>
                    <p>{`(${terms.length} terminos)`}</p>
                </button>
            </div>
            <div className="info"></div>
        </div>
    );
};

function starredAmount(array, data) {
    let amount = 0;

    if (data) {
        array.forEach((element) => {
            if (data[element.id]) {
                if (data[element.id] === "highlighted") {
                    amount++;
                }
            }
        });
    }

    return amount;
}

function mutedAmount(array, data) {
    let amount = 0;
    if (data) {
        array.some((element) => {
            if (data[element.id]) {
                if (data[element.id] === "muted") {
                    amount++;
                }
            }
        });
    }
    return amount;
}

function timeDifference(date) {
    if (date) {
        const lastReviewDate = new Date(date);
        const today = new Date();

        const diff = Math.abs(today.getTime() - lastReviewDate.getTime());

        return showDifference({
            chosenDiff: diff,
            lang: null,
        });
    } else {
        return "nunca.";
    }
}

function calculateIds(options, termsArray, data) {
    // console.log("🚀 ~ calculateIds ~ termsArray:", termsArray);
    let sessionTerms = [];
    const { showHighlighted, showNormal, showMuted } = options;

    if (showHighlighted && showNormal && showMuted) {
        termsArray.forEach((term) => {
            sessionTerms.push(term.id);
        });
    } else if (showHighlighted && showNormal) {
        termsArray.forEach((term) => {
            if (data[term.id]) {
                if (data[term.id] === "highlighted") {
                    sessionTerms.push(term.id);
                }
            } else {
                sessionTerms.push(term.id);
            }
        });
    } else if (showHighlighted) {
        termsArray.forEach((term) => {
            if (data[term.id]) {
                if (data[term.id] === "highlighted") {
                    sessionTerms.push(term.id);
                }
            }
        });
    }

    return shuffleArray(sessionTerms);
}

export default SessionControls;

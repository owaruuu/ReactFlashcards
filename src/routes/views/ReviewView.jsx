import React, { useRef } from "react";
import "../../components/Styles/Main.scss";
import "../../components/ReviewScreen/Styles/ReviewScreen.scss";
import { useState, useEffect } from "react";
import ReviewOptionsModal from "../../components/ReviewScreen/ReviewOptionsModal";
import ReviewPanel from "../../components/ReviewScreen/ReviewPanel";
import TermCard from "../../components/LearnScreen/TermCard";
import DisappearingCard from "../../components/LearnScreen/DisappearingCard";
import NextButton from "../../components/ReviewScreen/NextButton";
import {
    useTermOptionsMutation,
    useCreateSessionMutation,
    useSessionPointsMutation,
} from "../../hooks/userDataQueryHook";
import TermOptionsContainer from "../../components/TermOptionButtons/TermOptionsContainer";
import { useParams } from "react-router-dom";
import { getNewLevel, levelToHours } from "../../utils/sessionUtils";
import { getLectureQueryString } from "../../utils/utils";
import { useOutletContext } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import NormalTermCard from "../../components/LearnScreen/NormalTermCard";
import RecognizeKanjiCard from "../../components/LearnScreen/Flashcards/RecognizeKanjiCard";
import WriteKanjiCard from "../../components/LearnScreen/Flashcards/WriteKanjiCard";
import DisappearingElement from "../../components/Misc/DisappearingElement";
import AnswerButtons, {
    getButtonSet,
} from "../../components/ReviewView/AnswerButtons.jsx";
import ErrorFlashCard from "../../components/LearnScreen/Flashcards/ErrorFlashCard.jsx";
import { useKeyboardBindings } from "../../hooks/keyboardHook";
import {
    isAvailable,
    getShortTime,
    normalizeDate,
} from "../../utils/dateUtils";
import { getDirectionAttributes } from "../../constants/studyAttributes";
import { toggleTermOptionState } from "../../utils/utils";

const HOURS_MIN = 12;

const ReviewView = (props) => {
    //lectureQuery viene lista
    const { setTab, allLecturesDataQuery, lectureQuery, lecture } =
        useOutletContext();
    // console.log("🚀 ~ ReviewView ~ lecture:", lecture);
    // console.log("🚀 ~ ReviewView ~ lectureQuery:", lectureQuery);

    const childrenRef = useRef();

    const { lang } = useParams();
    const navigate = useNavigate();

    const isKanjiView = lang === "write" || lang === "recognize" ? true : false;
    const lectureDir = isKanjiView
        ? `/lectures/kanji/${lecture.lectureId}`
        : `/lectures/${lecture.lectureId}`;

    //userData attribute names for this direction (recognize uses the
    //renamed recognize_kanji_* attributes after the kanji normalization)
    const attributes = getDirectionAttributes(lang);

    const [showModal, setShowModal] = useState(false);
    const [showAnswer, setShowAnswer] = useState(false);
    const [disappearingCards, setDisappearingCards] = useState([]);
    const [feedbackMessage, setFeedbackMessage] = useState("");

    //diccionario de terminos para poder acceder a los terminos en o(n)
    //kanji normalization (P-005): recognize studies the kanjiList too
    const [termsDict] = useState(() => {
        const termsDict = {};
        if (lang === "write" || lang === "recognize") {
            lecture.kanjiList.forEach((term) => {
                termsDict[term.id] = term;
            });
        } else {
            lecture.termList.forEach((term) => {
                termsDict[term.id] = term;
            });
        }

        return termsDict;
    });

    //MUTATIONS que ocuparan los botones
    const termOptionsMutation = useTermOptionsMutation(
        getLectureQueryString(lecture.lectureId),
    );

    const lectureCreateSessionMutation = useCreateSessionMutation(
        getLectureQueryString(lecture.lectureId),
    );

    const lectureSessionAndPointsMutation = useSessionPointsMutation(
        getLectureQueryString(lecture.lectureId),
    );

    // P-006 Part 2: the same condition the mouse buttons pass as `loading`
    // (three copies before) — the keyboard guards reuse it so keys and
    // clicks can't disagree about when actions are allowed.
    const mutationsPending =
        lectureCreateSessionMutation.status === "pending" ||
        lectureSessionAndPointsMutation.status === "pending" ||
        termOptionsMutation.status === "pending";

    //helper para cambiar el estado de los tabs
    useEffect(() => {
        setTab(lang);
    }, []);

    //acceder a terminos directamente
    const termsIds = lectureQuery.data.data[attributes.session].terms;
    const termsQueryData = lectureQuery.data.data[attributes.termsLevels];

    const handleOptionsButtonClick = (state) => {
        setShowModal(state);
    };

    const handleClick = () => {
        setShowAnswer((prevState) => !prevState);
    };

    //TODO sacar a archivo
    const removeDisappearingCard = () => {
        const now = new Date().getTime();

        setDisappearingCards((prevCards) => {
            return prevCards.filter((card) => {
                const diff = now - card.props.timeStamp;

                return diff < 299;
            });
        });
    };

    async function fixSession() {
        let dbSessionTermIds = lectureQuery.data.data[attributes.session].terms;
        let validSessionIds = [];

        dbSessionTermIds.forEach((id) => {
            if (termsDict[id]) {
                validSessionIds.push(id);
            }
        });

        const newValue = {
            options: lectureQuery.data.data[attributes.session].options,
            terms: validSessionIds,
            lastReviewed:
                lectureQuery.data.data[attributes.session].lastReviewed,
        };

        try {
            handleResetClick();

            setFeedbackMessage("Modificando sesion...");

            await lectureCreateSessionMutation.mutateAsync(
                {
                    lectureId: lecture.lectureId,
                    attributeName: attributes.session,
                    newValue: newValue,
                },
                {
                    onSuccess: (data, variables, context) => {
                        if (variables.newValue.terms.length < 1) {
                            navigate(lectureDir);
                        }
                    },
                },
            );

            setFeedbackMessage("");
        } catch (error) {
            console.log("🚀 ~ onNewSessionCreate ~ error:", error);
            setFeedbackMessage("Hubo un error, intentalo otra vez.");
        }
    }

    //funcion para los botoes de highlight y mute
    // Va con fecha para modificar asi la fecha de la sesion???
    //no es necesario la fecha porque luego de esto se modifica la sesion
    async function onIconClick(language, termId, newValue) {
        try {
            setFeedbackMessage("Modificando termino...");
            const termAttributes = getDirectionAttributes(language);
            await termOptionsMutation.mutateAsync({
                lectureId: lecture.lectureId,
                attributeName: termAttributes.termsData,
                newValue: {
                    ...lectureQuery.data.data[termAttributes.termsData],
                    [termId]: newValue,
                },
            });
            setFeedbackMessage("");
        } catch (error) {
            console.log("🚀 ~ onIconClick ~ error:", error);
            setFeedbackMessage("Hubo un error, intentalo otra vez.");
        }
    }

    //TODO: cambiar logica para staging
    //necesita calcular el nivel resultante y la hora en la que estara nuevamente disponible
    async function handleNextTerm(button) {
        const termsInfo = termsQueryData ? termsQueryData : {};

        const newLevelsInfo =
            button === null ? termsInfo : getNewPoints(button);
        // const newLevel = calculateNewLevel(points);
        const newValue = removeFirstTerm();

        try {
            handleResetClick();
            setShowAnswer(false);
            // createDissappearingCard();
            if (termsIds.length > 1)
                setFeedbackMessage("Modificando sesion...");
            else {
                setFeedbackMessage("Terminando sesion...");
            }
            lectureSessionAndPointsMutation.mutate(
                {
                    lectureId: lecture.lectureId,
                    attributeName: attributes.session,
                    pointsAttributeName: attributes.termsLevels,
                    newValue: newValue,
                    newPoints: newLevelsInfo,
                    lastReviewed: new Date().toISOString(),
                },
                {
                    onSuccess: (data, variables, context) => {
                        setFeedbackMessage("");

                        if (variables.newValue.terms.length < 1) {
                            navigate(lectureDir);
                        }
                    },
                },
            );
        } catch (error) {
            console.log("🚀 ~ onNewSessionCreate ~ error:", error);
            setFeedbackMessage("Hubo un error, intentalo otra vez.");
        }
    }

    function handleUndoClick() {
        childrenRef.current?.undo();
    }

    function handleResetClick() {
        childrenRef.current?.resetCanvas();
    }

    const nextButton = (
        <div className="containerNextButton">
            <p>
                Este termino estará disponible nuevamente{" "}
                {getShortTime(termsQueryData?.[termsIds[0]]?.nextDate)}
            </p>
            <NextButton
                next={termsIds.length > 1 ? true : false}
                onClick={handleNextTerm}
                loading={mutationsPending}
            />
        </div>
    );

    const currentTermId = termsIds[0];
    const validId =
        termsIds.length > 0 ? (termsDict[currentTermId] ? true : false) : true;

    // const timeElapsedSinceLastAnswer = getHoursSinceAnswer();
    const isTermAvailable = getTermAvailability();

    // P-006 Part 2: keyboard controls for the review session — reveal
    // (Space / numpad 0), grade (1/2/3, leftmost = "1"), continue (1/2/3
    // when the term was already seen), favorite (f), mute (m). The handlers
    // close over this render's values and the bindings object is rebuilt
    // every render, so the hook always sees fresh state.
    useKeyboardBindings({
        enabled: !showModal,
        bindings: {
            " ": handleClick,
            "0": handleClick,
            "1": () => handleAnswerKey(0),
            "2": () => handleAnswerKey(1),
            "3": () => handleAnswerKey(2),
            f: () => handleOptionKey("highlighted"),
            m: () => handleOptionKey("muted"),
        },
    });

    // P-006: 1/2/3 mirror what is on screen. Term already seen -> the same
    // keys act as the NextButton (`null` keeps the current levels). Grade
    // keys only work with the answer revealed, on a valid term — matching
    // when the buttons are actually rendered. The fixButton case
    // (validId === false) stays mouse-only on purpose.
    function handleAnswerKey(buttonIndex) {
        if (!isTermAvailable) {
            handleNextTerm(null);
            return;
        }

        if (!showAnswer || !validId) return;

        const currentTermLevel = termsQueryData?.[currentTermId]?.level ?? 1;
        handleNextTerm(getButtonSet(currentTermLevel)[buttonIndex].level);
    }

    // P-006: f/m replicate the TermOptionButton toggle (same value resets
    // to "") and respect the same guards as the mouse buttons (invalid
    // term, pending mutations).
    function handleOptionKey(option) {
        if (!validId || mutationsPending) return;

        const currentState =
            lectureQuery.data?.data?.[attributes.termsData]?.[currentTermId];
        onIconClick(
            lang,
            currentTermId,
            toggleTermOptionState(currentState, option),
        );
    }

    function getTermAvailability() {
        // const termsQueryData = lectureQuery.data.data[`${lang}_terms_levels`];

        const currentTermLevel = termsQueryData
            ? termsQueryData[currentTermId]
            : null;

        const availableTime = currentTermLevel
            ? new Date(currentTermLevel.nextDate)
            : null;

        const now = new Date();
        // if (availableTime) {
        //     console.log("la fecha actual es: ", now);
        //     console.log("la fecha disponible es: ", availableTime);
        //     const availableTimeDate = new Date(availableTime);

        //     if (now < availableTimeDate) {
        //         console.log("la fecha actual es menor a la fecha disponible");
        //     } else if (now > availableTimeDate) {
        //         console.log("la fecha actual es mayor a la fecha disponible");
        //     } else {
        //         console.log("la fecha actual es igual a la fecha disponible");
        //     }
        // }

        if (availableTime && !isAvailable(availableTime)) {
            return false;
        }

        return true;
    }

    // function getHoursSinceAnswer() {
    //     const pointsData = lectureQuery.data.data[`${lang}_terms_points`];
    //     const currentTermData = pointsData ? pointsData[currentTermId] : null;
    //     const answerTime = currentTermData ? currentTermData.date : null;

    //     if (!answerTime) {
    //         return HOURS_MIN + 1;
    //     }

    //     const today = new Date().getTime();
    //     const answerTimeMili = new Date(answerTime).getTime();
    //     const hoursSinceAnswer = (today - answerTimeMili) / ONE_HOUR;

    //     return Math.trunc(hoursSinceAnswer);
    // }

    const errorFlashcard = <ErrorFlashCard />;

    const normalFlashCard = (
        <NormalTermCard
            termId={currentTermId}
            termsDict={termsDict}
            showAnswer={showAnswer}
            answerFunction={handleClick}
            flipped={lang === "spanish"}
            state={
                lectureQuery.data?.data?.[attributes.termsData]?.[currentTermId]
            }
            levelsInfo={termsQueryData}
        />
    );

    const recognizeFlashCard = (
        <RecognizeKanjiCard
            termId={currentTermId}
            termsDict={termsDict}
            showAnswer={showAnswer}
            answerFunction={handleClick}
            state={
                lectureQuery.data?.data?.[attributes.termsData]?.[currentTermId]
            }
            levelsInfo={termsQueryData}
        />
    );

    const writeFlashCard = (
        <WriteKanjiCard
            termId={currentTermId}
            termsDict={termsDict}
            showAnswer={showAnswer}
            answerFunction={handleClick}
            state={
                lectureQuery.data?.data?.[attributes.termsData]?.[currentTermId]
            }
            handleUndo={handleUndoClick}
            handleReset={handleResetClick}
            ref={childrenRef}
            levelsInfo={termsQueryData}
        />
    );

    function removeFirstTerm() {
        const clonedArray = JSON.parse(JSON.stringify(termsIds));
        clonedArray.shift();

        const newValue = {
            options: lectureQuery.data.data[attributes.session].options,
            terms: clonedArray,
            lastReviewed: new Date(),
        };

        return newValue;
    }

    function getNewPoints(button) {
        // const termsQueryData = lectureQuery.data.data[`${lang}_terms_levels`];
        const termsInfo = termsQueryData ? termsQueryData : {};

        const currentTermLevel = termsInfo[currentTermId]
            ? termsInfo[currentTermId].level
            : 1;

        const today = new Date();
        let nextDate = new Date(today);

        if (button === -1 || button === -2) {
            // if left button is pressed always set next date to 12 hours from now.
            nextDate = nextDate.setHours(nextDate.getHours() + 12);
        } else if (button === 0) {
            // if middle button is pressed set next date to the amount of hours corresponding to the current level - 1
            nextDate = nextDate.setHours(
                nextDate.getHours() + levelToHours(currentTermLevel - 1),
            );
        } else if (button === 1) {
            // if right button is pressed set next date to the amount of hours corresponding to the current level
            nextDate = nextDate.setHours(
                nextDate.getHours() + levelToHours(currentTermLevel),
            );
        }

        const diffHours =
            (new Date(nextDate).getTime() - today.getTime()) / (1000 * 60 * 60);

        nextDate = normalizeDate(nextDate);

        const newLevel = getNewLevel(currentTermLevel, button);

        //TODO: cambiar logica para staging
        //calcular que hacer con el nivel
        //calcular horas basado en...
        const newTermInfo = {
            level: newLevel,
            nextDate: nextDate,
        };

        const newValue = {
            ...termsInfo,
            [currentTermId]: newTermInfo,
        };
        return newValue;
    }

    function createDissappearingCard() {
        const now = new Date().getTime();
        const uniqueKey = `0-${now}`;

        setDisappearingCards([
            <DisappearingElement
                id={uniqueKey}
                timeStamp={now}
                key={uniqueKey}
                killFunc={() => removeDisappearingCard()}
                state={
                    lectureQuery.data?.data?.[attributes.termsData]?.[
                        currentTermId
                    ]
                }
                direction={" disappear-left"}
                element={chooseCard()}
            />,
            // <DisappearingCard
            //     id={uniqueKey}
            //     timeStamp={now}
            //     key={uniqueKey}
            //     // term={term}
            //     // answer={answer}
            //     showAnswer={showAnswer}
            //     killFunc={() => removeDisappearingCard()}
            //     direction={" disappear-left"}
            //     flipped={
            //         lang === "japanese" || lang === "recognize" ? false : true
            //     }
            // />,
            ...disappearingCards,
        ]);
    }

    function chooseCard() {
        return lang === "recognize"
            ? recognizeFlashCard
            : lang === "write"
              ? writeFlashCard
              : normalFlashCard;
    }

    return (
        <div className="ReviewV2Screen">
            <h2 id="title" className="lectureTitle" string={lecture.name}>
                {lecture.name}
            </h2>
            <ReviewOptionsModal
                visible={showModal}
                hideFunc={() => handleOptionsButtonClick(false)}
            />
            <ReviewPanel
                terms={termsIds}
                showFunc={() => handleOptionsButtonClick(true)}
                language={lang}
                isKanjiView={isKanjiView}
            />

            <div className="termCardDiv">
                {!validId
                    ? errorFlashcard
                    : lang === "recognize"
                      ? recognizeFlashCard
                      : lang === "write"
                        ? writeFlashCard
                        : normalFlashCard}
                {disappearingCards}
            </div>
            <div className="controls">
                <TermOptionsContainer
                    globalQuery={allLecturesDataQuery}
                    queryStatus={lectureQuery.status}
                    queryIsRefetching={lectureQuery.isRefetching}
                    hasQueryData={
                        lectureQuery.data?.data?.[attributes.termsData]
                            ? true
                            : false
                    }
                    state={
                        lectureQuery.data?.data?.[attributes.termsData]?.[
                            currentTermId
                        ]
                    } //
                    language={lang}
                    onIconClick={onIconClick}
                    termId={currentTermId}
                    validId={validId}
                    loading={mutationsPending}
                />
                <div className="feedback">
                    <p>{feedbackMessage}</p>
                </div>
                {isTermAvailable ? (
                    <AnswerButtons
                        termLevelsData={
                            lectureQuery.data.data[attributes.termsLevels]
                        }
                        currentTermId={currentTermId}
                        termsIds={termsIds}
                        handleNextTerm={handleNextTerm}
                        onClick={handleNextTerm}
                        fixSession={fixSession}
                        loading={mutationsPending}
                        validId={validId}
                    />
                ) : (
                    nextButton
                )}
            </div>
        </div>
    );
};

export default ReviewView;

import { useContext, useRef, useState } from "react";
import {
    Link,
    useLocation,
    useNavigate,
    useOutletContext,
    useParams,
} from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Spinner from "react-bootstrap/Spinner";
import { AppContext } from "../../context/AppContext";
import AnswerButtons from "../../components/ReviewView/AnswerButtons.jsx";
import ErrorFlashCard from "../../components/LearnScreen/Flashcards/ErrorFlashCard.jsx";
import NextButton from "../../components/ReviewScreen/NextButton";
import TermOptionsContainer from "../../components/TermOptionButtons/TermOptionsContainer";
import OptionsButton from "../../components/OptionsButton";
import BackButton from "../../components/BackButton";
import RecognizeKanjiCard from "../../components/LearnScreen/Flashcards/RecognizeKanjiCard";
import WriteKanjiCard from "../../components/LearnScreen/Flashcards/WriteKanjiCard";
import {
    postLectureData,
    postSessionPointsData,
} from "../../aws/userDataApi";
import { getLectureQueryString, toggleTermOptionState } from "../../utils/utils";
import { getNextLevelInfo } from "../../utils/sessionUtils";
import {
    COMBINED_LECTURE_ID,
    kanjiCombinedSessionAttribute,
} from "../../utils/termSelection";
import { getDirectionAttributes } from "../../constants/studyAttributes";
import { isAvailable, getShortTime } from "../../utils/dateUtils";
import {
    useReviewSessionKeys,
    REVIEW_KEY_HINTS,
} from "../../hooks/keyboardHook";
import {
    getDebugHistory,
    withDebugHistory,
} from "../../utils/debugUtils";
import "../../components/Styles/Main.scss";
import "../../components/ReviewScreen/Styles/ReviewScreen.scss";
import { useLectureQuery } from "../../hooks/userDataQueryHook.js";

const BACK_ROUTE = "/lectures/kanji";

//review screen for the kanji combined sessions (P-005): iterates the items
//{ kanjiId, lectureId } of ONE fixed direction (route lang = recognize |
//write) stored on the userData row 0, and writes each answer to the item's
//own lecture row — levels to the direction's terms_levels, the lecture's
//direction session passed unchanged
const KanjiCombinedSessionView = () => {
    const outCtx = useOutletContext();
    const { kanjiSets } = useContext(AppContext);
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { lang } = useParams();

    // P-007 debug: /?debugHistory=0,-1,1,0,0 injects a fake answer history
    // (dev builds only)
    const debugHistory = getDebugHistory(useLocation().search);

    if (lang !== "recognize" && lang !== "write") {
        throw new Error("Wrong Lang");
    }

    //direction fixed for the whole session
    const direction = lang;
    const attributes = getDirectionAttributes(direction);
    const sessionAttributeName = kanjiCombinedSessionAttribute(direction);

    //the write card owns a canvas that must reset between terms
    const childrenRef = useRef(null);

    const [showAnswer, setShowAnswer] = useState(false);
    const [feedbackMessage, setFeedbackMessage] = useState("");
    const [pending, setPending] = useState(false);

    const lectureQuery = useLectureQuery(COMBINED_LECTURE_ID, true);

    const session = lectureQuery.data?.data?.[sessionAttributeName];
    const items = session?.items ?? [];
    const options = session?.options ?? {
        showHighlighted: true,
        showNormal: true,
        showMuted: false,
    };
    const createdAt = session?.createdAt;

    const currentItem = items[0];

    const allData = outCtx.allLecturesDataQuery?.data ?? [];
    const currentRow =
        allData.find((row) => row.lecture_id === currentItem?.lectureId) ?? {};
    const levels = currentRow[attributes.termsLevels] ?? {};
    const termsData = currentRow[attributes.termsData] ?? {};

    const currentLecture = kanjiSets?.find(
        (lecture) => lecture.lectureId === currentItem?.lectureId,
    );
    const termsDict = {};
    currentLecture?.kanjiList?.forEach((kanji) => {
        termsDict[kanji.id] = kanji;
    });

    const currentTermId = currentItem?.kanjiId;
    const validId = currentItem ? Boolean(termsDict[currentTermId]) : true;
    const isTermAvailable = (() => {
        const currentTermLevel = levels[currentTermId];
        if (currentTermLevel && !isAvailable(currentTermLevel.nextDate)) {
            return false;
        }
        return true;
    })();

    //FUNCTIONS

    function updateGlobalRow(lectureId, attributeName, newValue) {
        const globalData = queryClient.getQueryData(["allDataForUser"]);
        if (!Array.isArray(globalData)) {
            return;
        }

        queryClient.setQueryData(
            ["allDataForUser"],
            globalData.map((row) => {
                return row.lecture_id === lectureId
                    ? { ...row, [attributeName]: newValue }
                    : row;
            }),
        );
    }

    function seedLectureCache(lectureId, row) {
        queryClient.setQueryData([getLectureQueryString(lectureId)], {
            data: row,
        });
    }

    function handleUndoClick() {
        childrenRef.current?.undo();
    }

    function handleResetClick() {
        childrenRef.current?.resetCanvas();
    }

    async function handleNextTerm(button) {
        if (!currentItem) {
            return;
        }

        const currentLevel = levels[currentTermId]?.level ?? 1;
        //P-007: the previous entry is passed so the answer history chains
        //across answers (shared SRS math in sessionUtils)
        const newEntry =
            button === null || button === undefined
                ? levels[currentTermId]
                : getNextLevelInfo(
                      currentLevel,
                      button,
                      levels[currentTermId],
                  );
        const newLevels = { ...levels, [currentTermId]: newEntry };
        const remainingItems = items.slice(1);
        const newSession = {
            items: remainingItems,
            options: options,
            createdAt: createdAt,
        };

        try {
            handleResetClick();
            setShowAnswer(false);
            setFeedbackMessage(
                remainingItems.length > 0
                    ? "Modificando sesion..."
                    : "Terminando sesion...",
            );
            setPending(true);

            //1. write the kanji's result on its own lecture: levels map and
            //the lecture's direction session passed unchanged
            await postSessionPointsData({
                lectureId: currentItem.lectureId,
                attributeName: attributes.session,
                pointsAttributeName: attributes.termsLevels,
                newValue: currentRow[attributes.session] ?? {},
                newPoints: newLevels,
                lastReviewed: new Date().toISOString(),
            });

            //2. remove the item from the combined session on row 0
            await postLectureData({
                lectureId: COMBINED_LECTURE_ID,
                attributeName: sessionAttributeName,
                newValue: newSession,
            });

            //3. keep the caches in sync: global data (drives the panel
            //counters) and the per-lecture query cache (lecture screens)
            updateGlobalRow(
                currentItem.lectureId,
                attributes.termsLevels,
                newLevels,
            );
            updateGlobalRow(
                COMBINED_LECTURE_ID,
                sessionAttributeName,
                newSession,
            );
            seedLectureCache(currentItem.lectureId, {
                ...currentRow,
                [attributes.termsLevels]: newLevels,
            });
            seedLectureCache(COMBINED_LECTURE_ID, {
                ...lectureQuery.data.data,
                [sessionAttributeName]: newSession,
            });

            setFeedbackMessage("");

            if (remainingItems.length < 1) {
                navigate(BACK_ROUTE);
            }
        } catch (error) {
            console.log("🚀 ~ handleNextTerm ~ error:", error);
            setFeedbackMessage("Hubo un error, intentalo otra vez.");
        } finally {
            setPending(false);
        }
    }

    async function onIconClick(language, termId, newValue) {
        try {
            setFeedbackMessage("Modificando termino...");

            const itemAttributes = getDirectionAttributes(language);
            const newTermsData = { ...termsData, [termId]: newValue };

            await postLectureData({
                lectureId: currentItem.lectureId,
                attributeName: itemAttributes.termsData,
                newValue: newTermsData,
            });

            updateGlobalRow(
                currentItem.lectureId,
                itemAttributes.termsData,
                newTermsData,
            );
            seedLectureCache(currentItem.lectureId, {
                ...currentRow,
                [itemAttributes.termsData]: newTermsData,
            });

            setFeedbackMessage("");
        } catch (error) {
            console.log("🚀 ~ onIconClick ~ error:", error);
            setFeedbackMessage("Hubo un error, intentalo otra vez.");
        }
    }

    //P-006: shared review-session keyboard controls — same hook, same key
    //map and decision logic as ReviewView (see keyboardHook.js). The write
    //direction reveals through WriteKanjiCard's "Mostrar Kanji" button: the
    //keys work the same there, its badge is pending the canvas check
    //(P-006 Part 4). Keys stay disabled with no currentItem.
    useReviewSessionKeys({
        enabled: Boolean(currentItem),
        onReveal: () => setShowAnswer((prev) => !prev),
        onAnswer: handleNextTerm,
        canAnswer: validId,
        isTermAvailable,
        currentLevel: levels[currentTermId]?.level ?? 1,
        canToggle: validId && !pending,
        onToggleOption: (option) => {
            onIconClick(
                direction,
                currentTermId,
                toggleTermOptionState(termsData[currentTermId], option),
            );
        },
    });

    //RENDER

    if (lectureQuery.isLoading || (!session && lectureQuery.isFetching)) {
        return (
            <div className="loaderLectureScreen">
                <Spinner animation="border" role="status">
                    <span className="visually-hidden">Loading...</span>
                </Spinner>
                <p style={{ color: "white" }}>Cargando sesion...</p>
            </div>
        );
    }

    if (!lectureQuery.data?.data || items.length === 0) {
        return (
            <div className="lectureScreen">
                <p>No tienes una sesion combinada de kanji activa.</p>
                <Link to={BACK_ROUTE}>Volver a Kanji.</Link>
            </div>
        );
    }

    const nextButton = (
        <div className="containerNextButton">
            <p>
                Este kanji estara disponible nuevamente{" "}
                {getShortTime(levels?.[currentTermId]?.nextDate)}
            </p>
            <NextButton
                next={items.length > 1}
                onClick={() => handleNextTerm(null)}
                loading={pending}
                hint={REVIEW_KEY_HINTS.next}
            />
        </div>
    );

    const termsLeft = items.length - 1;
    const panelInfo =
        termsLeft === 0
            ? "queda este kanji."
            : termsLeft === 1
              ? "queda 1 kanji."
              : `quedan ${termsLeft} kanji.`;

    const recognizeFlashCard = (
        <RecognizeKanjiCard
            termId={currentTermId}
            termsDict={termsDict}
            showAnswer={showAnswer}
            answerFunction={() => setShowAnswer((prev) => !prev)}
            state={termsData[currentTermId]}
            levelsInfo={withDebugHistory(levels, currentTermId, debugHistory)}
            revealHint={REVIEW_KEY_HINTS.reveal}
        />
    );

    const writeFlashCard = (
        <WriteKanjiCard
            termId={currentTermId}
            termsDict={termsDict}
            showAnswer={showAnswer}
            answerFunction={() => setShowAnswer((prev) => !prev)}
            state={termsData[currentTermId]}
            handleUndo={handleUndoClick}
            handleReset={handleResetClick}
            ref={childrenRef}
            levelsInfo={withDebugHistory(levels, currentTermId, debugHistory)}
        />
    );

    return (
        <div className="ReviewV2Screen">
            <h2 id="title" className="lectureTitle">
                {currentLecture?.name ?? "Estudio inteligente kanji"}
            </h2>

            <div className="reviewScreenPanel">
                <div className="panel">
                    <OptionsButton showFunc={() => {}} disabled={true} />
                    <p>{panelInfo}</p>
                    <BackButton
                        className="backButton"
                        dir={BACK_ROUTE}
                        content={"Volver"}
                    />
                </div>
            </div>

            <div className="termCardDiv">
                {!validId ? (
                    <ErrorFlashCard />
                ) : direction === "recognize" ? (
                    recognizeFlashCard
                ) : (
                    writeFlashCard
                )}
            </div>

            <div className="controls">
                <TermOptionsContainer
                    globalQuery={outCtx.allLecturesDataQuery}
                    queryStatus={"success"}
                    queryIsRefetching={false}
                    state={termsData[currentTermId]}
                    language={direction}
                    onIconClick={onIconClick}
                    termId={currentTermId}
                    validId={validId}
                    loading={pending}
                    starHint={REVIEW_KEY_HINTS.star}
                    muteHint={REVIEW_KEY_HINTS.mute}
                />
                <div className="feedback">
                    <p>{feedbackMessage}</p>
                </div>
                {isTermAvailable ? (
                    <AnswerButtons
                        termLevelsData={levels}
                        currentTermId={currentTermId}
                        termsIds={items}
                        onClick={handleNextTerm}
                        fixSession={() => {}}
                        loading={pending}
                        validId={validId}
                    />
                ) : (
                    nextButton
                )}
            </div>
        </div>
    );
};

export default KanjiCombinedSessionView;

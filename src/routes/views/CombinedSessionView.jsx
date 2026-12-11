import { useContext, useState } from "react";
import {
    Link,
    useLocation,
    useNavigate,
    useOutletContext,
} from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Spinner from "react-bootstrap/Spinner";
import { AppContext } from "../../context/AppContext";
import NormalTermCard from "../../components/LearnScreen/NormalTermCard";
import AnswerButtons from "../../components/ReviewView/AnswerButtons.jsx";
import ErrorFlashCard from "../../components/LearnScreen/Flashcards/ErrorFlashCard.jsx";
import NextButton from "../../components/ReviewScreen/NextButton";
import TermOptionsContainer from "../../components/TermOptionButtons/TermOptionsContainer";
import OptionsButton from "../../components/OptionsButton";
import BackButton from "../../components/BackButton";
import {
    postLectureData,
    postSessionPointsData,
} from "../../aws/userDataApi";
import { getLectureQueryString, toggleTermOptionState } from "../../utils/utils";
import { getNextLevelInfo } from "../../utils/sessionUtils";
import { COMBINED_LECTURE_ID } from "../../utils/termSelection";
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

const REVIEW_ROUTE = "/lectures/favorites";

//review screen for combined-direction sessions (P-002 step 4): iterates the
//items { termId, lectureId, direction } stored on the userData row 0 and
//writes each answer ONLY to the direction the item carries
const CombinedSessionView = () => {
    const outCtx = useOutletContext();
    const { lectures } = useContext(AppContext);
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    // P-007 debug: /?debugHistory=0,-1,1,0,0 injects a fake answer history
    // (dev builds only)
    const debugHistory = getDebugHistory(useLocation().search);

    const [showAnswer, setShowAnswer] = useState(false);
    const [feedbackMessage, setFeedbackMessage] = useState("");
    const [pending, setPending] = useState(false);

    const lectureQuery = useLectureQuery(COMBINED_LECTURE_ID, true);

    const session = lectureQuery.data?.data?.combined_session;
    const items = session?.items ?? [];
    const options = session?.options ?? {
        showHighlighted: true,
        showNormal: true,
        showMuted: false,
    };
    const createdAt = session?.createdAt;

    const currentItem = items[0];
    const direction = currentItem?.direction;

    const allData = outCtx.allLecturesDataQuery?.data ?? [];
    const currentRow =
        allData.find((row) => row.lecture_id === currentItem?.lectureId) ?? {};
    const levels = currentRow[`${direction}_terms_levels`] ?? {};
    const termsData = currentRow[`${direction}_terms_data`] ?? {};

    const currentLecture = lectures?.find(
        (lecture) => lecture.lectureId === currentItem?.lectureId,
    );
    const termsDict = {};
    currentLecture?.termList?.forEach((term) => {
        termsDict[term.id] = term;
    });

    const currentTermId = currentItem?.termId;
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
            setShowAnswer(false);
            setFeedbackMessage(
                remainingItems.length > 0
                    ? "Modificando sesion..."
                    : "Terminando sesion...",
            );
            setPending(true);

            //1. write the term's result on its own lecture: levels map and
            //the lecture's direction session passed unchanged (the combined
            //session does not touch it for now, deferred in P-002)
            await postSessionPointsData({
                lectureId: currentItem.lectureId,
                attributeName: `${direction}_session`,
                pointsAttributeName: `${direction}_terms_levels`,
                newValue: currentRow[`${direction}_session`] ?? {},
                newPoints: newLevels,
                lastReviewed: new Date().toISOString(),
            });

            //2. remove the item from the combined session on row 0
            await postLectureData({
                lectureId: COMBINED_LECTURE_ID,
                attributeName: "combined_session",
                newValue: newSession,
            });

            //3. keep the caches in sync: global data (drives the favorites
            //counters) and the per-lecture query cache (lecture screens)
            updateGlobalRow(
                currentItem.lectureId,
                `${direction}_terms_levels`,
                newLevels,
            );
            updateGlobalRow(COMBINED_LECTURE_ID, "combined_session", newSession);
            seedLectureCache(currentItem.lectureId, {
                ...currentRow,
                [`${direction}_terms_levels`]: newLevels,
            });
            seedLectureCache(COMBINED_LECTURE_ID, {
                ...lectureQuery.data.data,
                combined_session: newSession,
            });

            setFeedbackMessage("");

            if (remainingItems.length < 1) {
                navigate(REVIEW_ROUTE);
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

            const newTermsData = { ...termsData, [termId]: newValue };

            await postLectureData({
                lectureId: currentItem.lectureId,
                attributeName: `${language}_terms_data`,
                newValue: newTermsData,
            });

            updateGlobalRow(
                currentItem.lectureId,
                `${language}_terms_data`,
                newTermsData,
            );
            seedLectureCache(currentItem.lectureId, {
                ...currentRow,
                [`${language}_terms_data`]: newTermsData,
            });

            setFeedbackMessage("");
        } catch (error) {
            console.log("🚀 ~ onIconClick ~ error:", error);
            setFeedbackMessage("Hubo un error, intentalo otra vez.");
        }
    }

    //P-006: shared review-session keyboard controls — same hook, same key
    //map and decision logic as ReviewView (see keyboardHook.js). Keys stay
    //disabled on the "no active session" screen (no currentItem).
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
                <p>No tienes una sesion combinada activa.</p>
                <Link to="/lectures/favorites">Volver a Favoritos.</Link>
            </div>
        );
    }

    const nextButton = (
        <div className="containerNextButton">
            <p>
                Este termino estara disponible nuevamente{" "}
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

    //same top control as the review screen: terms left (excluding the one
    //being studied) and back to favorites
    const termsLeft = items.length - 1;
    const panelInfo =
        items.length === 0
            ? "quedan 0 terminos."
            : termsLeft === 1
              ? "queda 1 termino."
              : `quedan ${termsLeft} terminos.`;

    return (
        <div className="ReviewV2Screen">
            <h2 id="title" className="lectureTitle">
                {currentLecture?.name ?? "Estudio combinado"}
            </h2>

            <div className="reviewScreenPanel">
                <div className="panel">
                    <OptionsButton showFunc={() => {}} disabled={true} />
                    <p>{panelInfo}</p>
                    <BackButton
                        className="backButton"
                        dir="/lectures/favorites"
                        content={"Volver"}
                    />
                </div>
            </div>

            <div className="termCardDiv">
                {!validId ? (
                    <ErrorFlashCard />
                ) : (
                    <NormalTermCard
                        termId={currentTermId}
                        termsDict={termsDict}
                        showAnswer={showAnswer}
                        answerFunction={() =>
                            setShowAnswer((prev) => !prev)
                        }
                        flipped={direction === "spanish"}
                        state={termsData[currentTermId]}
                        levelsInfo={withDebugHistory(
                            levels,
                            currentTermId,
                            debugHistory,
                        )}
                        revealHint={REVIEW_KEY_HINTS.reveal}
                    />
                )}
            </div>

            <div className="controls">
                <TermOptionsContainer
                    globalQuery={outCtx.allLecturesDataQuery}
                    queryStatus={"success"}
                    queryIsRefetching={false}
                    // hasQueryData={Object.keys(termsData).length > 0}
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

export default CombinedSessionView;

import "./Styles/LectureList.scss";
import { useContext } from "react";
import { AppContext } from "../../context/AppContext";
import { useOutletContext } from "react-router-dom";
import LectureButtons from "./LectureButtons";
import BackToTopButton from "../Buttons/BackToTopButton";
import FavoritesButton from "../Buttons/FavoritesButton";
import Spinner from "react-bootstrap/Spinner";
import DismissableBanner from "../DismissableBanner/DismissableBanner";
import ReorderButton from "./components/ReorderButton";
import FilterContainer from "./components/FilterContainer";
import KanjiSmartStudySection from "./KanjiSmartStudySection";
import { filterLectures } from "../../utils/lectureButtonsUtils.js";

const LectureListView = ({ isKanjiView = false }) => {
    // console.log("🚀 ~ LectureListView ~ isKanjiView:", isKanjiView);
    // const { isKanjiView } = props;
    const outCtx = useOutletContext();
    // console.log("🚀 ~ LectureListView ~ outCtx:", outCtx);
    const { serverError, loggedIn, lectures, kanjiSets, gotLectures } =
        useContext(AppContext);
    // console.log("🚀 ~ LectureListView ~ kanjiSets:", kanjiSets);
    // console.log("🚀 ~ LectureListView ~ lectures:", lectures);

    let filters = new Set();
    let kanjiFilters = new Set();

    if (isKanjiView) {
        kanjiSets.forEach((lecture) => {
            kanjiFilters.add(lecture.lectureGroup);
        });
    } else {
        lectures.forEach((lecture) => {
            filters.add(lecture.lectureGroup);
        });
    }

    //the kanji smart panel receives the sets matching the current JLPT
    //filters, so its selection respects exactly what the list below shows
    //(same pattern as FavoritesView feeding SmartStudySection)
    const activeKanjiFilters = [];
    for (const [key, value] of Object.entries(outCtx.kanjiFilterState ?? {})) {
        if (value) {
            activeKanjiFilters.push(key);
        }
    }
    const filledKanjiSets = outCtx.filledLectures?.filledKanjiSets ?? [];
    const filteredKanjiSets =
        activeKanjiFilters.length > 0
            ? filterLectures(activeKanjiFilters, filledKanjiSets)
            : filledKanjiSets;

    return (
        <div className="lectureList">
            {!loggedIn && !serverError && (
                <DismissableBanner
                    text={
                        "Inicia sesion o crea una cuenta para guardar tu progreso y acceder a las funcionalidades premium."
                    }
                    bgColor={"#ab071d"}
                    color={"white"}
                    transition={1}
                ></DismissableBanner>
            )}
            <div className="titleContainer">
                <h2 className="lectureListTitle">Lecciones</h2>
                {loggedIn && (
                    <>
                        <div className="ordering">
                            <span>ordernar por: </span>
                            <ReorderButton
                                name={isKanjiView ? "recDate" : "jpnDate"} //Cambiar
                                text={
                                    isKanjiView
                                        ? "fecha sesión reconocer"
                                        : "fecha sesión jpn"
                                }
                                state={
                                    isKanjiView
                                        ? outCtx.recognizeDateButtonState
                                        : outCtx.japaneseDateButtonState
                                }
                                onClick={
                                    isKanjiView
                                        ? outCtx.cycleKanjiState
                                        : outCtx.cycleState
                                }
                                callback={
                                    isKanjiView
                                        ? outCtx.setRecognizeDateButtonState
                                        : outCtx.setJapaneseDateButtonState
                                }
                            />
                            <ReorderButton
                                name={isKanjiView ? "wrtDate" : "espDate"}
                                text={
                                    isKanjiView
                                        ? "fecha sesión escribir"
                                        : "fecha sesión esp"
                                }
                                state={
                                    isKanjiView
                                        ? outCtx.writeDateButtonState
                                        : outCtx.spanishDateButtonState
                                }
                                onClick={
                                    isKanjiView
                                        ? outCtx.cycleKanjiState
                                        : outCtx.cycleState
                                }
                                callback={
                                    isKanjiView
                                        ? outCtx.setWriteDateButtonState
                                        : outCtx.setSpanishDateButtonState
                                }
                            />
                            {/* {!isKanjiView && (
                                <ReorderButton
                                    name={"size"}
                                    text={"tamaño sesión jpn"}
                                    state={outCtx.sizeButtonState}
                                    onClick={outCtx.cycleState}
                                    callback={outCtx.setSizeButtonState}
                                />
                            )} */}
                        </div>
                        <FilterContainer
                            state={
                                isKanjiView
                                    ? outCtx.kanjiFilterState
                                    : outCtx.filterState
                            }
                            onClick={
                                isKanjiView
                                    ? outCtx.handleKanjiFilterClick
                                    : outCtx.handleFilterClick
                            }
                            filters={isKanjiView ? kanjiFilters : filters}
                        />
                    </>
                )}
            </div>

            {isKanjiView && loggedIn && (
                <KanjiSmartStudySection lectures={filteredKanjiSets} />
            )}

            {isKanjiView && !loggedIn ? (
                <div className="noLecturesMessage">
                    Necesitas iniciar sesion para acceder a esta pagina.
                </div>
            ) : (
                <div className="lectureButtons">
                    <LectureButtons
                        allLecturesDataQuery={outCtx.allLecturesDataQuery}
                        progressObject={outCtx.progressObject}
                        orderingState={
                            isKanjiView
                                ? outCtx.kanjiOrderingState
                                : outCtx.orderingState
                        }
                        filterState={
                            isKanjiView
                                ? outCtx.kanjiFilterState
                                : outCtx.filterState
                        }
                        filledLectures={outCtx.filledLectures}
                        amountCanLearn={outCtx.amountCanLearn}
                        dataObject={outCtx.dataObject}
                        isKanjiView={isKanjiView}
                    />

                    <p>
                        {isKanjiView && outCtx.extraKanjiSetMessage}
                        {!isKanjiView && outCtx.extraLessonMessage}
                    </p>
                </div>
            )}

            <div className="backToTopDiv">
                <BackToTopButton />
            </div>

            <FavoritesButton />
        </div>
    );
};

export default LectureListView;

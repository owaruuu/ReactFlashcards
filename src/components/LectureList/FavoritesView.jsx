import "./Styles/LectureList.scss";
import { useContext } from "react";
import { AppContext } from "../../context/AppContext";
import { useOutletContext } from "react-router-dom";
import LectureButtons from "./LectureButtons";
import BackToTopButton from "../Buttons/BackToTopButton";
import FavoritesButton from "../Buttons/FavoritesButton";
import ReorderButton from "./components/ReorderButton";
import FilterContainer from "./components/FilterContainer";
import { FaStarOfLife } from "react-icons/fa6";

import {
    byAttention,
    sortLectures,
} from "../../utils/lectureButtonsUtils.js";

const FavoritesView = () => {
    const outCtx = useOutletContext();
    const { loggedIn, lectures } = useContext(AppContext);

    let filters = new Set();
    lectures.forEach((lecture) => {
        filters.add(lecture.lectureGroup);
    });

    const bookmarkedLectures = (
        outCtx.filledLectures?.filledLectures ?? []
    ).filter((lecture) => lecture.bookmarked);

    // default ordering: the lectures that need the most attention first;
    // an explicit reorder button takes precedence
    const orderedLectures = outCtx.orderingState
        ? sortLectures(outCtx.orderingState, bookmarkedLectures)
        : bookmarkedLectures.toSorted(
              byAttention(outCtx.amountCanLearn?.lectures),
          );

    return (
        <div className="lectureList">
            <div className="titleContainer">
                <h2 className="lectureListTitle"> <FaStarOfLife className="bookmarkIcon" />Favoritos <FaStarOfLife className="bookmarkIcon" /></h2>
                {loggedIn && (
                    <>
                        <div className="ordering">
                            <span>ordernar por: </span>
                            <ReorderButton
                                name="jpnDate"
                                text="fecha sesión jpn"
                                state={outCtx.japaneseDateButtonState}
                                onClick={outCtx.cycleState}
                                callback={outCtx.setJapaneseDateButtonState}
                            />
                            <ReorderButton
                                name="espDate"
                                text="fecha sesión esp"
                                state={outCtx.spanishDateButtonState}
                                onClick={outCtx.cycleState}
                                callback={outCtx.setSpanishDateButtonState}
                            />
                        </div>
                        <FilterContainer
                            state={outCtx.filterState}
                            onClick={outCtx.handleFilterClick}
                            filters={filters}
                        />
                    </>
                )}
            </div>

            <div className="lectureButtons">
                <LectureButtons
                    allLecturesDataQuery={outCtx.allLecturesDataQuery}
                    progressObject={outCtx.progressObject}
                    orderingState={outCtx.orderingState}
                    filterState={outCtx.filterState}
                    lectures={orderedLectures}
                    amountCanLearn={outCtx.amountCanLearn}
                    dataObject={outCtx.dataObject}
                    isKanjiView={false}
                    emptyMessage="No tienes lecciones favoritas todavia. Marca una leccion con la estrella en la lista de lecciones."
                />

                <p>{outCtx.extraLessonMessage}</p>
            </div>

            <div className="backToTopDiv">
                <BackToTopButton />
            </div>

            <FavoritesButton />
        </div>
    );
};

export default FavoritesView;

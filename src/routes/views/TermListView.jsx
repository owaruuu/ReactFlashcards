import React from "react";
import "../../components/LectureScreen/Styles/LectureScreen.scss";
import LectureScreenButtons from "../../components/LectureScreen/LectureScreenButtons";
import UpperDivider from "../../components/LectureScreen/UpperDivider";
import { useContext, useState } from "react";
import { AppContext } from "../../context/AppContext";
import { useOutletContext } from "react-router-dom";
import { getLectureQueryString } from "../../utils/utils";

import {
    useBookmarkLectureMutation,
    useTermOptionsMutation,
} from "../../hooks/userDataQueryHook";
import NormalSessionTabs from "../../components/LectureScreen/TermListView/SessionTabs/NormalSessionTabs";
import KanjiSessionTabs from "../../components/LectureScreen/TermListView/SessionTabs/KanjiSessionTabs";
import NormalTermList from "../../components/LectureScreen/TermListView/SessionTabs/TermLists/NormalTermList";
import SpanishTermList from "../../components/LectureScreen/TermListView/SessionTabs/TermLists/SpanishTermList";
import KanjiTermList from "../../components/LectureScreen/TermListView/SessionTabs/TermLists/KanjiTermList";
import { getDirectionAttributes } from "../../constants/studyAttributes";
import { FaStarOfLife } from "react-icons/fa";

// path: "/lectures/:lectureId",
const TermListView = () => {
    const {
        tab,
        setTab,
        allLecturesDataQuery,
        lectureQuery,
        testQuery,
        lecture,
        hasTest,
        isKanjiView,
        amountCanLearn,
        dataObject,
        progress,
    } = useOutletContext();

    const defaultProgressObject = {
        noView: lecture.termList.length,
        learning: 0,
        midPoint: 0,
        memorized: 0,
    };

    const defaultProgress = {
        japanese: defaultProgressObject,
        spanish: defaultProgressObject,
        recognize: defaultProgressObject,
        write: defaultProgressObject,
    };

    const localProgress = progress?.[lecture.lectureId] ?? defaultProgress;

    // console.log("🚀 ~ TermListView ~ localProgress:", localProgress);
    // console.log("🚀 ~ TermListView ~ progress:", progress);

    // console.log("🚀 ~ TermListView ~ amountCanLearn:", amountCanLearn);
    const { loggedIn } = useContext(AppContext);
    const isBookmarked = lectureQuery.data?.data?.bookmarked;
    // console.log("🚀 ~ TermListView ~ isBookmarked:", isBookmarked);
    // console.log("🚀 ~ TermListView ~ lectureQuery:", lectureQuery);

    //MUTATIONS
    const termOptionsMutation = useTermOptionsMutation(
        getLectureQueryString(lecture.lectureId),
    );

    const bookmarkLectureMutation = useBookmarkLectureMutation(
        lecture.lectureId,
    );

    function onBookmarkClick() {
        bookmarkLectureMutation.mutate({
            lectureId: lecture.lectureId,
            newState: !isBookmarked,
        });
    }

    //funcion para los botones de highlight y mute
    //No va con fecha ya que no cuenta como estudio en si
    function onIconClick(language, termId, newValue) {
        //attribute names are direction-specific: recognize uses the renamed
        //recognize_kanji_* attributes after the kanji normalization (P-005)
        const attributes = getDirectionAttributes(language);
        termOptionsMutation.mutate({
            lectureId: lecture.lectureId,
            attributeName: attributes.termsData,
            newValue: {
                ...lectureQuery.data.data[attributes.termsData],
                [termId]: newValue,
            },
        });
    }

    const japaneseTermList = (
        <NormalTermList
            lecture={lecture}
            globalQuery={allLecturesDataQuery}
            lectureQuery={lectureQuery}
            queryData={lectureQuery.data?.data?.["japanese_terms_data"]}
            sessionData={lectureQuery.data?.data?.["japanese_session"]}
            onIconClick={onIconClick}
            loggedIn={loggedIn}
            isKanjiView={isKanjiView}
        />
    );
    const spanishTermList = (
        <SpanishTermList
            lecture={lecture}
            globalQuery={allLecturesDataQuery}
            lectureQuery={lectureQuery}
            queryData={lectureQuery.data?.data?.["spanish_terms_data"]}
            sessionData={lectureQuery.data?.data?.["spanish_session"]}
            onIconClick={onIconClick}
            loggedIn={loggedIn}
            isKanjiView={isKanjiView}
        />
    );

    const recognizeTermList = (
        <KanjiTermList
            lecture={lecture}
            language="recognize"
            globalQuery={allLecturesDataQuery}
            lectureQuery={lectureQuery}
            queryData={lectureQuery.data?.data?.["recognize_kanji_data"]}
            sessionData={lectureQuery.data?.data?.["recognize_kanji_session"]}
            onIconClick={onIconClick}
            loggedIn={loggedIn}
            isKanjiView={isKanjiView}
        />
    );
    const writeTermList = (
        <KanjiTermList
            lecture={lecture}
            language="write"
            globalQuery={allLecturesDataQuery}
            lectureQuery={lectureQuery}
            queryData={lectureQuery.data?.data?.["write_terms_data"]}
            sessionData={lectureQuery.data?.data?.["write_session"]}
            onIconClick={onIconClick}
            loggedIn={loggedIn}
            isKanjiView={isKanjiView}
        />
    );

    const tabs = makeTabs();

    function makeTabs() {
        if (isKanjiView) {
            return (
                <KanjiSessionTabs
                    tab={tab}
                    setTab={setTab}
                    lecture={lecture}
                    recognizeList={recognizeTermList}
                    writeList={writeTermList}
                    lectureQueryData={lectureQuery.data?.data}
                    lectureQuery={lectureQuery}
                    amountCanLearn={amountCanLearn.kanjiSets}
                    dataObject={dataObject}
                    progress={localProgress}
                />
            );
        } else {
            return (
                <NormalSessionTabs
                    tab={tab}
                    setTab={setTab}
                    lecture={lecture}
                    japaneseList={japaneseTermList}
                    spanishList={spanishTermList}
                    lectureQueryData={lectureQuery.data?.data}
                    lectureQuery={lectureQuery}
                    amountCanLearn={amountCanLearn.lectures}
                    dataObject={dataObject}
                    progress={localProgress}
                />
            );
        }
    }

    // const isBookmarked = true;

    const lectureName = isBookmarked ? (
        <>
            <FaStarOfLife /> {lecture.name} <FaStarOfLife />
        </>
    ) : (
        <>{lecture.name}</>
    );

    return (
        <div className="lectureScreen">
            <div className="lectureScreenHeader">
                <h2 id="title" className="lectureTitle" string={lecture.name}>
                    {lectureName}
                </h2>
                <LectureScreenButtons
                    // progress={progress}
                    testQuery={testQuery}
                    hasTest={hasTest}
                    loggedIn={loggedIn}
                    isKanjiView={isKanjiView}
                    isBookmarked={isBookmarked}
                    onBookmarkClick={onBookmarkClick}
                    bookmarkLectureMutation={bookmarkLectureMutation}
                />
            </div>
            {/* <UpperDivider /> */}
            <div className="termListDiv">
                <h2>{isKanjiView ? "Lista Kanji" : "Lista Palabras"}</h2>
                {/* {logData} */}
                {tabs}
            </div>
        </div>
    );
};

export default TermListView;

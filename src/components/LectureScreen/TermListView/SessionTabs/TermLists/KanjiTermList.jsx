import React from "react";
import WriteItem from "./TermItems/WriteItem";
import TermList from "../../../TermList";
import { reorderTermsList } from "../../../../../utils/utils";

/**
 * The term list of a kanji direction tab. Since the kanji normalization
 * (P-005) both directions (recognize/write) study the same kanjiList, so
 * this single list component serves both tabs; `language` only decides
 * which direction's session/data/levels the term options mutate.
 */
const KanjiTermList = (props) => {
    const {
        lecture,
        language,
        globalQuery,
        lectureQuery,
        queryData,
        onIconClick,
        loggedIn,
    } = props;

    let termList = lecture.kanjiList;
    if (queryData) {
        termList = reorderTermsList(termList, queryData);
    }

    const termItems = termList.map((term) => {
        return (
            <WriteItem
                key={term.id}
                globalQuery={globalQuery}
                queryStatus={lectureQuery.status}
                queryIsRefetching={lectureQuery.isRefetching}
                hasQueryData={queryData ? true : false}
                termData={queryData?.[term.id]}
                term={term}
                language={language}
                onIconClick={onIconClick}
                showControls={loggedIn ? true : false}
                loggedIn={loggedIn}
            ></WriteItem>
        );
    });

    return <TermList termItems={termItems} isWriteList></TermList>;
};

export default KanjiTermList;

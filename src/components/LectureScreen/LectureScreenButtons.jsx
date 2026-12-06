import { Spinner } from "react-bootstrap";
import BackButton from "../BackButton";
import { HiClipboardDocumentList } from "react-icons/hi2";
import { useNavigate, useLocation } from "react-router-dom";

import BookmarkLectureToggle from "./BookmarkLectureToggle";

const LectureScreenButtons = (props) => {
    const navigate = useNavigate();
    const location = useLocation();

    const reviewButton = (
        <button className="reviewButton" onClick={() => navigate("flashcards")}>
            Revisar
        </button>
    );

    const testButton = (
        <button
            className={props.loggedIn ? "learnButton" : "learnButton disabled"}
            disabled={!props.loggedIn}
            onClick={() => navigate("test")}
        >
            <HiClipboardDocumentList className="testIcon" /> <span>Prueba</span>{" "}
            {props.testQuery.isLoading && <Spinner size="sm"></Spinner>}
        </button>
    );

    return (
        <div className="lectureScreenButtons">
            <div className="learningButtons">
                {!props.isKanjiView && reviewButton}
                {props.hasTest && testButton}
            </div>

            {props.loggedIn && (
                <div className="bookmark">
                    <BookmarkLectureToggle
                        isBookmarked={props.isBookmarked}
                        onBookmarkClick={props.onBookmarkClick}
                        isLoading={props.bookmarkLectureMutation.isPending}
                    />
                </div>
            )}

            <BackButton
                className="backButton"
                dir={
                    location.state?.from ??
                    (props.isKanjiView ? "/lectures/kanji" : "/lectures")
                }
                content={"Volver"}
            />
        </div>
    );
};

export default LectureScreenButtons;

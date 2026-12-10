import React, { useEffect, useState } from "react";
import {
    Link,
    useLocation,
    useOutletContext,
    useParams,
} from "react-router-dom";
import ReviewView from "../views/ReviewView";

const HasActiveStudySession = () => {
    const { lectureQuery, lecture } = useOutletContext();
    const { lang } = useParams();
    const location = useLocation();
    const isKanjiView = location.pathname.includes("kanji");
    const [activeStudySession, setActiveStudySession] = useState(0);

    useEffect(() => {
        //recognize uses the renamed recognize_kanji_session after P-005
        const sessionName =
            lang === "recognize" ? "recognize_kanji_session" : `${lang}_session`;
        const termsIds = lectureQuery?.data?.data?.[sessionName]?.terms;
        //verificar que tengo ids en esta sesionasdas

        if (!termsIds) {
            return setActiveStudySession(-1);
        }

        if (termsIds.length === 0) {
            setActiveStudySession(-1);
        } else {
            setActiveStudySession(1);
        }
    }, []);

    if (
        lang !== "japanese" &&
        lang !== "spanish" &&
        lang !== "recognize" &&
        lang !== "write"
    ) {
        throw new Error("Wrong Lang");
    }

    const dir = isKanjiView
        ? `/lectures/kanji/${lecture.lectureId}`
        : `/lectures/${lecture.lectureId}`;

    return activeStudySession === 1 ? (
        <ReviewView />
    ) : activeStudySession === -1 ? (
        <div className="lectureScreen">
            <p>
                No tienes una sesion activa para esta Leccion con este lenguage
            </p>
            <Link to={dir}>Volver a Leccion.</Link>
        </div>
    ) : (
        <div>HasActiveStudySession</div>
    );
};

export default HasActiveStudySession;

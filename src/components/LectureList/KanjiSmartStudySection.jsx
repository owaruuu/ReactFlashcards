import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ReactSVG } from "react-svg";
import { ImLab } from "react-icons/im";
import InteractionBlocker from "../LectureScreen/InteractionBlocker";
import { postLectureData } from "../../aws/userDataApi";
import { useLectureQuery } from "../../hooks/userDataQueryHook";
import { getLectureQueryString } from "../../utils/utils";
import {
    COMBINED_LECTURE_ID,
    countKanjiSmartTerms,
    kanjiCombinedSessionAttribute,
    selectKanjiCombinedItems,
} from "../../utils/termSelection";
import PengiTelescopeSvg1 from "../../svg/pengi transparente for export.svg";

const KANJI_COMBINED_ROUTE_BASE = "/lectures/kanji/combined";

const KANJI_DIRECTIONS = [
    { direction: "recognize", label: "Reconocer" },
    { direction: "write", label: "Escribir" },
];

//smart study panel of the kanji list screen (P-005): two button groups —
//Reconocer (see kanji -> recall meaning) and Escribir (see meaning ->
//write kanji). Creating picks the 30 most-needed kanji across the sets
//matching the current filters (the panel receives them already filtered)
//and stores the session on the userData row 0, one attribute per direction
const KanjiSmartStudySection = ({ lectures }) => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    //availability counters per direction
    const counts = {
        recognize: countKanjiSmartTerms(lectures, "recognize"),
        write: countKanjiSmartTerms(lectures, "write"),
    };

    //active kanji sessions (userData row 0) for the resume buttons
    const rowZeroQuery = useLectureQuery(COMBINED_LECTURE_ID, true);
    const rowZero = rowZeroQuery.data?.data;
    const itemsLeft = (direction) =>
        rowZero?.[kanjiCombinedSessionAttribute(direction)]?.items?.length ??
        0;
    const rowZeroLoading = !rowZero && rowZeroQuery.isFetching;

    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState(false);

    async function onSmartStudyClick(direction) {
        try {
            setCreating(true);

            const items = selectKanjiCombinedItems(lectures, direction);
            if (items.length === 0) {
                return;
            }

            const attributeName = kanjiCombinedSessionAttribute(direction);
            const newSession = {
                items: items,
                options: {
                    showHighlighted: true,
                    showNormal: true,
                    showMuted: false,
                },
                createdAt: new Date().toISOString(),
            };

            await postLectureData({
                lectureId: COMBINED_LECTURE_ID,
                attributeName: attributeName,
                newValue: newSession,
            });

            //seed the row-0 query cache: useLectureQuery has a staleTime,
            //so without this the combined view would read a stale session
            const previousRow = queryClient.getQueryData([
                getLectureQueryString(COMBINED_LECTURE_ID),
            ])?.data;
            queryClient.setQueryData(
                [getLectureQueryString(COMBINED_LECTURE_ID)],
                {
                    data: {
                        ...(previousRow ?? {}),
                        [attributeName]: newSession,
                    },
                },
            );

            window.scrollTo(0, 0);
            navigate(
                `${KANJI_COMBINED_ROUTE_BASE}/${direction}/study-session`,
            );
        } catch (error) {
            console.log("🚀 ~ onSmartStudyClick ~ error:", error);
            setCreateError(true);
        } finally {
            setCreating(false);
        }
    }

    return (
        <div className="smartStudySection">
            <InteractionBlocker
                error={createError}
                errorMsg={
                    "Hubo un error, lo sentimos, intenta refrescar la pagina."
                }
                loading={creating}
                loadingMsg={"Creando sesion..."}
            />
            <ReactSVG
                src={PengiTelescopeSvg1}
                className="smartStudyIcon"
                renumerateIRIElements
            />
            <div className="smartStudyInfo">
                <p className="smartStudyTitle">
                    Estudio inteligente <ImLab />
                </p>
                <p className="smartStudyDescription">
                    {lectures.length > 0
                        ? `Combinara los kanjis mas necesarios de tus ${lectures.length} sets, respetando los filtros actuales.`
                        : "No hay sets de kanji que coincidan con los filtros actuales."}
                </p>
            </div>
            <div className="smartStudyButtons">
                {KANJI_DIRECTIONS.map(({ direction, label }) => {
                    const count = counts[direction];
                    const left = itemsLeft(direction);
                    return (
                        <div
                            className="kanjiSmartStudyGroup"
                            key={direction}
                        >
                            <span className="smartStudyGroupLabel">
                                {label}
                            </span>
                            <button
                                className="resumeSessionButton"
                                disabled={left === 0}
                                title={`Continuar la sesion combinada activa (${label})`}
                                onClick={() =>
                                    navigate(
                                        `${KANJI_COMBINED_ROUTE_BASE}/${direction}/study-session`,
                                    )
                                }
                            >
                                <p>Continuar sesion</p>
                                <p>
                                    {rowZeroLoading
                                        ? "..."
                                        : `(${left} kanji)`}
                                </p>
                            </button>
                            <button
                                className="smartStudyButton"
                                disabled={count.available === 0}
                                title={`Estudio inteligente de kanjis (${label})`}
                                onClick={() => onSmartStudyClick(direction)}
                            >
                                <p>Nuevo estudio</p>
                                <p>{`(${count.available} disponibles)`}</p>
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default KanjiSmartStudySection;

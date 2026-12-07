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
    countSmartStudyTerms,
    selectCombinedSessionItems,
} from "../../utils/termSelection";
import PengiTelescopeSvg1 from "../../svg/pengi transparente for export.svg";

const COMBINED_SESSION_ROUTE = "/lectures/favorites/combined/study-session";

const SmartStudySection = ({ lectures }) => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { total, available } = countSmartStudyTerms(lectures);

    //active combined session (userData row 0) for the resume button
    const combinedSessionQuery = useLectureQuery(COMBINED_LECTURE_ID, true);
    const activeSession = combinedSessionQuery.data?.data?.combined_session;
    const itemsLeft = activeSession?.items?.length ?? 0;
    const sessionLoading =
        !activeSession && combinedSessionQuery.isFetching;

    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState(false);

    async function onSmartStudyClick() {
        try {
            setCreating(true);

            const items = selectCombinedSessionItems(lectures);
            if (items.length === 0) {
                return;
            }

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
                attributeName: "combined_session",
                newValue: newSession,
            });

            //seed the row-0 query cache: useLectureQuery has
            //staleTime Infinity, so without this the combined view would
            //read a stale session after creating a new one
            const previousRow = queryClient.getQueryData([
                getLectureQueryString(COMBINED_LECTURE_ID),
            ])?.data;
            queryClient.setQueryData(
                [getLectureQueryString(COMBINED_LECTURE_ID)],
                {
                    data: {
                        ...(previousRow ?? {}),
                        combined_session: newSession,
                    },
                },
            );

            window.scrollTo(0, 0);
            navigate(COMBINED_SESSION_ROUTE);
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
                        ? `Combinara terminos de tus ${lectures.length} lecciones favoritas, respetando los filtros actuales: ${available} de ${total} terminos disponibles.`
                        : "No hay lecciones favoritas que coincidan con los filtros actuales."}
                </p>
            </div>
            <div className="smartStudyButtons">
                <button
                    className="resumeSessionButton"
                    disabled={itemsLeft === 0}
                    title="Continuar la sesion combinada activa"
                    onClick={() => navigate(COMBINED_SESSION_ROUTE)}
                >
                    <p>Continuar sesion</p>
                    <p>
                        {sessionLoading
                            ? "..."
                            : `(${itemsLeft} terminos)`}
                    </p>
                </button>
                <button
                    className="smartStudyButton"
                    disabled={available === 0}
                    title="Estudio inteligente de tus favoritos"
                    onClick={onSmartStudyClick}
                >
                    <p>Nuevo estudio</p>
                    <p>{`(${available} disponibles)`}</p>
                </button>
            </div>
        </div>
    );
};

export default SmartStudySection;

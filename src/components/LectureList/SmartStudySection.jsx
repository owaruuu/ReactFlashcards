import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ReactSVG } from "react-svg";
import { ImLab } from "react-icons/im";
import InteractionBlocker from "../LectureScreen/InteractionBlocker";
import { postLectureData } from "../../aws/userDataApi";
import {
    COMBINED_LECTURE_ID,
    countSmartStudyTerms,
    selectCombinedSessionItems,
} from "../../utils/termSelection";
import PengiTelescopeSvg1 from "../../svg/pengi transparente for export.svg";

const COMBINED_SESSION_ROUTE = "/lectures/favorites/combined/study-session";

const SmartStudySection = ({ lectures }) => {
    const navigate = useNavigate();

    const { total, available } = countSmartStudyTerms(lectures);

    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState(false);

    async function onSmartStudyClick() {
        try {
            setCreating(true);

            const items = selectCombinedSessionItems(lectures);
            if (items.length === 0) {
                return;
            }

            await postLectureData({
                lectureId: COMBINED_LECTURE_ID,
                attributeName: "combined_session",
                newValue: {
                    items: items,
                    options: {
                        showHighlighted: true,
                        showNormal: true,
                        showMuted: false,
                    },
                    createdAt: new Date().toISOString(),
                },
            });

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
    );
};

export default SmartStudySection;

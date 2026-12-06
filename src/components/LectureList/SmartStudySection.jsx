import { ReactSVG } from "react-svg";
import { ImLab } from "react-icons/im";
import { countSmartStudyTerms } from "../../utils/termSelection";
import PengiTelescopeSvg1 from "../../svg/pengi transparente for export.svg";

const SmartStudySection = ({ lectures }) => {
    const { total, available } = countSmartStudyTerms(lectures);

    return (
        <div className="smartStudySection">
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
            {/* disabled until the combined-session architecture lands
                (P-002); once it does, swap to disabled={available === 0} */}
            <button
                className="smartStudyButton"
                disabled
                title="En construccion: la sesion combinada con todas las lecciones favoritas llega pronto"
            >
                <p>Nuevo estudio</p>
                <p>{`(${available} disponibles)`}</p>
            </button>
        </div>
    );
};

export default SmartStudySection;

import { Link } from "react-router-dom";
import Spinner from "react-bootstrap/Spinner";
import { useLectureQuery } from "../../hooks/userDataQueryHook";
import { COMBINED_LECTURE_ID } from "../../utils/termSelection";

//placeholder for the combined review screen (P-002 step 4): reads the
//active combined session stored on the userData row lecture_id = 0
const CombinedSessionView = () => {
    const lectureQuery = useLectureQuery(COMBINED_LECTURE_ID, true);

    const session = lectureQuery.data?.data?.combined_session;
    const items = session?.items ?? [];

    if (lectureQuery.isLoading) {
        return (
            <div className="loaderLectureScreen">
                <Spinner animation="border" role="status">
                    <span className="visually-hidden">Loading...</span>
                </Spinner>
                <p style={{ color: "white" }}>Cargando sesion...</p>
            </div>
        );
    }

    if (!lectureQuery.data?.data || items.length === 0) {
        return (
            <div className="lectureScreen">
                <p>No tienes una sesion combinada activa.</p>
                <Link to="/lectures/favorites">Volver a Favoritos.</Link>
            </div>
        );
    }

    return (
        <div className="lectureScreen">
            <h2>Sesion combinada activa</h2>
            <p>{`${items.length} terminos en la sesion.`}</p>
            <p>
                La pantalla de repaso combinado es el siguiente paso del plan
                P-002.
            </p>
            <Link to="/lectures/favorites">Volver a Favoritos.</Link>
        </div>
    );
};

export default CombinedSessionView;

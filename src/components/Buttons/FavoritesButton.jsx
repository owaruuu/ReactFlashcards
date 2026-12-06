import { FaArrowLeft, FaStarOfLife } from "react-icons/fa6";
import { useLocation, useNavigate } from "react-router-dom";

const FAVORITES_PATH = "/lectures/favorites";

const FavoritesButton = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const onFavorites = location.pathname === FAVORITES_PATH;
    const title = onFavorites ? "Volver a las lecciones" : "Ir a favoritos";

    return (
        <button
            type="button"
            title={title}
            aria-label={title}
            onClick={() =>
                navigate(onFavorites ? "/lectures" : FAVORITES_PATH)
            }
            style={{
                position: "fixed",
                bottom: "24px",
                right: "24px",
                zIndex: 1000,
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.4)",
                background: "#e06c1f",
                color: "white",
                fontSize: "26px",
            }}
        >
            {onFavorites ? <FaArrowLeft /> : <FaStarOfLife />}
        </button>
    );
};

export default FavoritesButton;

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
            className="floatingFavoritesButton"
            title={title}
            aria-label={title}
            onClick={() =>
                navigate(onFavorites ? "/lectures" : FAVORITES_PATH)
            }
        >
            {onFavorites ? <FaArrowLeft /> : <FaStarOfLife />}
        </button>
    );
};

export default FavoritesButton;

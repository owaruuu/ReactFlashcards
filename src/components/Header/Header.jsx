import "./Styles/Header.scss";
import { useLocation, useNavigate } from "react-router-dom";
import LoginHeader from "./LoginHeader";
import TextButton from "../Buttons/TextButton";
import { useContext } from "react";
import { AppContext } from "../../context/AppContext.jsx";
import { version } from "../../utils/version.js";

// the short version for the header: "0.3.2-a - 09/12/2026 - ..." -> "0.3.2-a"
const VERSION_NUMBER = version.split(" - ")[0];

const Header = () => {
    const { loggedIn, kanjiSets } = useContext(AppContext);
    const navigate = useNavigate();
    const handleClick = () => {
        navigate("/");
    };

    function handleGoBack() {
        navigate("/lectures");
    }

    function handleGoToKanji() {
        navigate("/lectures/kanji");
    }

    const location = useLocation();
    const inKanji = location.pathname.includes("kanji");

    return (
        <header className="header">
            <h1 className="pageTitle" onClick={handleClick}>
                -Renshuu-
                <span className="pageVersion">{VERSION_NUMBER}</span>
            </h1>
            <div className="kanjiButton">
                {loggedIn & (kanjiSets.length > 0) ? (
                    <TextButton
                        small
                        content={
                            inKanji
                                ? "Volver a sets normales"
                                : "Ir a sets Kanji"
                        }
                        onClick={inKanji ? handleGoBack : handleGoToKanji}
                        extra={!inKanji ? "Beta!" : ""}
                    />
                ) : (
                    ""
                )}
            </div>
            <LoginHeader />
        </header>
    );
};

export default Header;

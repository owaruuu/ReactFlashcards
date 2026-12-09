import React from "react";
import ReactDOM from "react-dom/client";

import "./App.scss";
import "./Styles/Homepage.scss";
import "bootstrap/dist/css/bootstrap.min.css";

import "./Fonts.css";
import { AppProvider } from "./context/AppContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getSession, getExtraPerms } from "./aws/aws";
import ErrorPage from "./error-page";

import Root from "./routes/Root";
import LoggedInRoute from "./routes/guards/LoggedInRoute";
import LoggedOutRoute from "./routes/guards/LoggedOutRoute";
import Login from "./routes/Login";
import SignupForm from "./routes/SignupForm";
import Signup from "./routes/Signup";
import ConfirmationCode from "./routes/ConfirmationCode";

import { Navigate } from "react-router-dom";

import { createBrowserRouter, RouterProvider } from "react-router-dom";

//Routes
import LectureRoute from "./routes/LectureRoute";
import LectureListView from "./components/LectureList/LectureListView";
import HasPermissionRoute from "./routes/guards/HasPermsRoute";
import KanjiSetRoute from "./routes/KanjiSetRoute";
import TermListView from "./routes/views/TermListView";
import UserPanelView from "./routes/views/UserPanelView";
import TestRoute from "./routes/TestRoute";
import FlashCardView from "./routes/views/FlashCardView";
import HasActiveStudySession from "./routes/guards/HasActiveStudySession";
import GotPermissionsSuspense from "./routes/suspenses/GotPermissionsSuspense";
import TestView from "./routes/views/TestView";
import LastResultView from "./routes/views/LastResultView";
import HighScoreView from "./routes/views/HighScoreView";
import TryTestView from "./routes/views/TryTestView";
import IsTakingTest from "./routes/guards/IsTakingTest";
import KanjiSetsListView from "./routes/views/KanjiSetsListView";
import KanjisListView from "./routes/views/KanjisListView";
import { version as APP_VERSION } from "./utils/version.js";
import LecturesRoute from "./routes/LecturesRoute.jsx";
import FavoritesView from "./components/LectureList/FavoritesView";
import CombinedSessionView from "./routes/views/CombinedSessionView";

const router = createBrowserRouter([
    {
        path: "/",
        element: <Root />,
        errorElement: <ErrorPage />,
        loader: getSession, //intento obtener credenciales
        // shouldRevalidate: () => false, //preview revalidation pero puedo aun obligarlo con 'revalidator.revalidate()'
        //agregar loader lecciones gratis
        //*useEffect carga mi progreso
        //no renderizo los hijos hasta que el context cambia
        children: [
            {
                index: true,
                element: <Navigate to="/lectures" replace />,
            },
            {
                path: "/lectures",
                // element: <GotPermissionsSuspense />, // return <LecturesRoute perms={{ data: perms.data }} />
                element: <LecturesRoute />,
                // loader: getExtraPerms, //obtiene mis permisos de lecciones extras
                //*useEffect obtiene las lecciones extra
                //*useQuery obtiene data de avanze en las lecciones
                children: [
                    {
                        index: true,
                        element: <LectureListView />,
                        //ya tiene las lecciones gratis
                        //spinner para las extras
                    },
                    {
                        path: "favorites",
                        element: <FavoritesView />,
                    },
                    {
                        path: "favorites/combined/study-session",
                        element: (
                            <LoggedInRoute
                                element={<CombinedSessionView />}
                            />
                        ),
                    },
                    {
                        path: "kanji",
                        element: <LectureListView isKanjiView />,
                        // element: <KanjiSetsListView />,
                    },
                    {
                        path: "kanji/:lectureId",
                        element: (
                            <HasPermissionRoute
                                isKanjiView
                                element={<LectureRoute isKanjiView />}
                            />
                        ),
                        children: [
                            {
                                index: true,
                                element: <TermListView />,
                            },
                            {
                                path: ":lang/study-session",
                                element: (
                                    <LoggedInRoute
                                        element={
                                            <HasActiveStudySession
                                                isKanjiView
                                            />
                                        }
                                    />
                                ),
                            },
                        ],
                    },
                    {
                        path: ":lectureId",
                        element: (
                            <HasPermissionRoute element={<LectureRoute />} />
                        ),
                        //loader a userData
                        //si tiene el permiso espera a cargar la leccion extra
                        //primero obtiene la info de las lecciones y luego espera el query del user data sobre las lecciones
                        children: [
                            {
                                index: true,
                                // path: "/lectures/:lectureId",
                                element: <TermListView />,
                            },
                            {
                                path: ":lang/study-session",
                                element: (
                                    <LoggedInRoute
                                        element={<HasActiveStudySession />} //returns ReviewView
                                    />
                                ),
                            },
                            {
                                path: "flashcards",
                                element: <FlashCardView />,
                            },
                            {
                                path: "test",
                                element: (
                                    <LoggedInRoute element={<TestRoute />} />
                                ),
                                //ruta que contiene logica y estado, muestra pantalla con un outlet, muestra el titulo de la lecture
                                children: [
                                    {
                                        index: true,
                                        // path: "/lectures/:lectureId/test/",
                                        element: <TestView />,
                                        //vista que muestra el main screen de la prueba, con las informacion y botones
                                    },
                                    {
                                        path: "try",
                                        element: (
                                            <IsTakingTest
                                                element={<TryTestView />}
                                            />
                                        ),
                                        //vista que muestra la prueba y sus pantallas
                                    },
                                    {
                                        path: "last-attempt",
                                        element: <LastResultView />,
                                        //vista que muesta el ultimo intento
                                    },
                                    {
                                        path: "high-score",
                                        element: <HighScoreView />,
                                        //vista que muestra el highscore
                                    },
                                ],
                            },
                        ],
                    },
                ],
            },
            {
                path: "/login",
                element: <LoggedOutRoute element={<Login />} />,
            },
            {
                path: "/favorites",
                element: <Navigate to="/lectures/favorites" replace />,
            },
            {
                path: "/register",
                element: <LoggedOutRoute element={<Signup />} />,
                id: "register",
                children: [
                    { index: true, element: <SignupForm /> },
                    {
                        path: "confirmation",
                        element: <ConfirmationCode />,
                    },
                ],
            },
            {
                path: "/profile",
                element: <LoggedInRoute element={<UserPanelView />} />,
            },
        ],
    },
]);

const queryClient = new QueryClient();

console.log(`version - ${APP_VERSION}`);

// ------------------------------------------------------------------
// PWA service worker + auto-update (P-004). Production only: in dev the
// service worker would fight Vite's live reload.
//
// Flow, adapted from the peace tour project:
// 1. Sync checks BEFORE rendering: a version change (first visit or a new
//    deploy) clears caches + unregisters old workers and reloads, so the
//    "Updating…" screen is up before the app paints (no flash).
// 2. Register /sw.js and race reg.update() before rendering: if a new
//    worker is installing while a controller already exists, the app is
//    outdated -> keep showing the overlay and reload instead of painting
//    the stale version.
// 3. After rendering: re-check on visibility/pageshow/focus — reopening
//    the installed app always checks for an update.
// 4. controllerchange (a new worker just took over) -> overlay + reload.
// ------------------------------------------------------------------
const STORED_VERSION_KEY = "renshuu:appVersion";

let isReloading = false;
let overlayShownAt = 0;
const MIN_UPDATING_MS = 1000;

function showUpdatingScreen() {
    if (document.getElementById("app-updating-overlay")) return;
    overlayShownAt = Date.now();
    const overlay = document.createElement("div");
    overlay.id = "app-updating-overlay";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    Object.assign(overlay.style, {
        position: "fixed",
        inset: "0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f5fcff",
        zIndex: "999999",
        touchAction: "none",
    });
    const msg = document.createElement("div");
    msg.textContent = "Actualizando la app…";
    Object.assign(msg.style, {
        padding: "20px 30px",
        width: "100%",
        color: "white",
        fontWeight: 600,
        textAlign: "center",
        backgroundColor: "#005ca7",
        textTransform: "uppercase",
    });
    overlay.appendChild(msg);
    document.body.appendChild(overlay);

    // freeze scrolling while the overlay is up
    const scrollY = window.scrollY;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
}

function scheduleReload() {
    if (isReloading) return;
    isReloading = true;
    showUpdatingScreen();
    // keep the overlay on screen at least MIN_UPDATING_MS so the reload
    // does not look like a random flash
    const elapsed = Date.now() - overlayShownAt;
    const delay = Math.max(150, MIN_UPDATING_MS - elapsed);
    window.setTimeout(() => {
        reloadWhenOnline();
    }, delay);
}

// Reload when there is network; if not, retry every 2s showing a message.
function reloadWhenOnline() {
    const msgEl = () =>
        document.querySelector("#app-updating-overlay div");
    const attempt = async () => {
        try {
            await fetch(window.location.pathname + "?_cb=" + Date.now(), {
                cache: "no-store",
            });
            window.location.reload();
        } catch {
            const m = msgEl();
            if (m) m.textContent = "Sin conexión. Reintentando…";
            window.setTimeout(() => {
                void attempt();
            }, 2000);
        }
    };
    void attempt();
}

async function clearCachesAndUnregister() {
    try {
        if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((key) => caches.delete(key)));
        }
        if ("serviceWorker" in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map((reg) => reg.unregister()));
        }
    } catch {
        // ignore — reload anyway
    }
}

// --- Sync checks BEFORE rendering, so the "Updating…" screen appears
// before the app paints (avoids the flash).
let shouldRender = true;

const storedVersion = localStorage.getItem(STORED_VERSION_KEY);
if (storedVersion !== APP_VERSION) {
    showUpdatingScreen();
    shouldRender = false;
    void (async () => {
        await clearCachesAndUnregister();
        localStorage.setItem(STORED_VERSION_KEY, APP_VERSION);
        scheduleReload();
    })();
}

const params = new URLSearchParams(window.location.search);
if (import.meta.env.DEV && params.has("forceUpdate")) {
    window.history.replaceState({}, "", window.location.pathname);
    showUpdatingScreen();
    shouldRender = false;
    void (async () => {
        await clearCachesAndUnregister();
        localStorage.setItem(STORED_VERSION_KEY, APP_VERSION);
        scheduleReload();
    })();
}

if (params.has("showUpdating")) {
    window.history.replaceState({}, "", window.location.pathname);
    showUpdatingScreen();
    shouldRender = false;
}

// --- In production, check for updates BEFORE rendering, so the overlay
// appears before the app paints (avoids the flash).
let swReg = null;
if (shouldRender && import.meta.env.PROD && "serviceWorker" in navigator) {
    try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
            updateViaCache: "none",
        });
        swReg = reg;
        let updateAvailable = false;
        const handleInstalling = (worker) => {
            worker.addEventListener("statechange", () => {
                if (
                    worker.state === "installed" &&
                    navigator.serviceWorker.controller !== null
                ) {
                    updateAvailable = true;
                    showUpdatingScreen();
                    scheduleReload();
                }
            });
        };
        reg.addEventListener("updatefound", () => {
            if (reg.installing !== null) handleInstalling(reg.installing);
        });
        if (reg.installing !== null) handleInstalling(reg.installing);

        await Promise.race([
            reg.update(),
            new Promise((resolve) => {
                window.setTimeout(resolve, 1200);
            }),
        ]);

        if (updateAvailable) shouldRender = false;
    } catch {
        // ignore — render anyway
    }
}

if (shouldRender) {
    ReactDOM.createRoot(document.getElementById("root")).render(
        <React.StrictMode>
            <QueryClientProvider client={queryClient}>
                <AppProvider>
                    <RouterProvider router={router} />
                </AppProvider>
            </QueryClientProvider>
        </React.StrictMode>,
    );
}

// --- Service worker (production only): post-render checks
// (visibility, focus).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
    const hadController = !!navigator.serviceWorker.controller;

    const setup = (reg) => {
        const checkForUpdate = () => {
            void reg.update();
        };
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden) checkForUpdate();
        });
        window.addEventListener("pageshow", checkForUpdate);
        window.addEventListener("focus", checkForUpdate);

        reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (installing === null) return;
            installing.addEventListener("statechange", () => {
                if (
                    installing.state === "installed" &&
                    navigator.serviceWorker.controller !== null
                ) {
                    showUpdatingScreen();
                    scheduleReload();
                }
            });
        });
    };

    if (swReg !== null) {
        setup(swReg);
    } else {
        window.addEventListener("load", () => {
            void navigator.serviceWorker
                .getRegistration()
                .then((reg) => {
                    if (reg !== undefined) setup(reg);
                });
        });
    }

    if (hadController) {
        let refreshing = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (refreshing || isReloading) return;
            refreshing = true;
            showUpdatingScreen();
            scheduleReload();
        });
    }
}

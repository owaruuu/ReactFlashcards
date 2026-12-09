// PWA helpers shared between main.jsx (startup checks) and the
// /pwa-debug route.
export const STORED_VERSION_KEY = "renshuu:appVersion";

// Clears every cache and unregisters all service workers. Used by the
// version guard on startup and by the debug route's reset button. After
// calling this you usually want to reload the page.
export async function clearCachesAndUnregister() {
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
        // ignore — callers reload afterwards anyway
    }
}

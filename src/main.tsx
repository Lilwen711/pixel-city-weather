import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@fontsource/fusion-pixel-12px-proportional-sc/latin-400.css"
import "@fontsource/fusion-pixel-12px-proportional-sc/extra-400.css"
import "@fontsource/hedvig-letters-sans/latin-400.css"
import App from "./App"
import "./index.css"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

const isTauriDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window
if (
  import.meta.env.PROD &&
  !isTauriDesktop &&
  typeof window !== "undefined" &&
  window.isSecureContext &&
  "serviceWorker" in navigator
) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Ignore SW registration failure on restricted networks
    })
  })
}

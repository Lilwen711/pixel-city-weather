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

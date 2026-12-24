import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { ToneScreen } from "./ToneScreen";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToneScreen />
  </StrictMode>,
);

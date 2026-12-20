import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { GuaranteeScreen } from "./GuaranteeScreen";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <GuaranteeScreen />
  </StrictMode>,
);

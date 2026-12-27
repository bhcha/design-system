import { createRoot } from "react-dom/client";
import Catalog from "./app/design/page";
import ThemePage from "./app/design/theme-page/page";
import TonePage from "./app/design/tone-page/page";
import "./index.css";

const params = new URLSearchParams(location.search);
const view = params.get("view");
const searchParams = Promise.resolve({ theme: params.get("theme") ?? undefined });

createRoot(document.getElementById("root")!).render(
  view === "theme-page" ? <ThemePage /> :
  view === "tone-page" ? <TonePage searchParams={searchParams} /> :
  <Catalog />,
);

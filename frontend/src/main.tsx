import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "./index.css";
import App from "./App";
import {
  applyPrefsToDocument,
  markStaleInvestigations,
  subscribe,
} from "@/lib/store";

applyPrefsToDocument();
markStaleInvestigations();
subscribe(applyPrefsToDocument);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

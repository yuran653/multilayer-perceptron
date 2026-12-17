import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { MotionProvider } from "./shell/motion";
import "./theme/theme.css";

// M1 kept quiz progress in localStorage, shared by everyone on this browser; progress is per user on the server now.
try {
  localStorage.removeItem("progress");
} catch {
  // storage blocked: nothing was stored
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionProvider>
      <App />
    </MotionProvider>
  </StrictMode>,
);

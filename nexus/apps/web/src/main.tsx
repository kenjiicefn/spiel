import { createRoot } from "react-dom/client";
import "./index.css";
import "highlight.js/styles/github-dark.css";
import App from "./App";
import { MotionProvider } from "./design/motion";
import { unlockAudioOnFirstGesture } from "./design/sounds";

unlockAudioOnFirstGesture();

createRoot(document.getElementById("root")!).render(<MotionProvider><App /></MotionProvider>);
